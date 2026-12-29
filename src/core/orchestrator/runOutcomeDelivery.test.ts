import { describe, expect, it, vi } from "vitest";
import { CLAUDE_SEAT_MODEL, claudeFlagship } from "../../../tests/helpers/claudeFlagship";
import { freshDatabase } from "../../../tests/helpers/database";
import { heldTools } from "../../../tests/helpers/fakeSession";
import {
  admissionClock,
  fakeClockEachTest,
  fakeSession,
  setup,
  tick,
  toolsOf,
} from "../../../tests/helpers/firstmateHarness";
import { appCommandLine } from "../../../tests/helpers/scriptedCalls";
import { SEAT_COMMAND_TOOL_NAME } from "../axi/seatCommands";
import type { SessionSpec } from "../session/session";
import { FIRSTMATE_RECIPIENT, InboxStore } from "../storage/inboxStore";
import { ScheduleStore } from "../storage/scheduleStore";
import type { TaskService } from "../tasks/taskService";
import { CREWMATE_ANSWER_RUN, missedRunCardId, RUN_ANSWER_MISSING_REF } from "./runOutcomeDelivery";
import { Scheduler } from "./scheduler";

// Product code chains real git; avoid the utility-QoS clamp in unit runs.
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeClockEachTest();

/**
 * INA-120 (approved plan `card-346eac18-watch-root-cause-plan`, part
 * `run-outcome-delivery`, captain's "Are you 100% this is the root cause fix or
 * just a bandaid or edge case that may not work in a difference case?"):
 * end-to-end automation run outcome guarantee across FirstmateAgent,
 * AskAttribution, AskCapture, Scheduler, CrewSupervisor and ReportIntake.
 */
function setupWithScheduler(
  existingDb?: ReturnType<typeof freshDatabase>,
  options: Parameters<typeof setup>[0] = {},
) {
  const db = existingDb ?? freshDatabase();
  const store = new ScheduleStore(db);
  const inbox = new InboxStore(db);
  let poke = () => {};
  let tasksRef: TaskService | undefined;
  const scheduler = new Scheduler({
    store,
    inbox,
    notify: (wake, origin) => {
      const ref = wake.facts?.kind === "run-answer-missing" ? RUN_ANSWER_MISSING_REF : undefined;
      const id = inbox.enqueueWake(FIRSTMATE_RECIPIENT, wake, origin, ref);
      if (id !== null) poke();
      return id;
    },
    startedBy: (taskId) => tasksRef?.capture.automationStart(taskId),
    broadcastEvent: () => {},
    now: () => Date.now(),
  });
  const harness = setup({
    ...options,
    db,
    scheduler,
  });
  tasksRef = harness.tasks;
  poke = () => harness.agent.pokeInbox();
  return { ...harness, db, store, inbox, scheduler };
}

async function runSeatCommand(
  specs: readonly SessionSpec[],
  call: { name: string; args: Record<string, unknown> },
) {
  const latest = specs.at(-1);
  if (!latest) throw new Error("no opened seat spec");
  const tools = toolsOf([latest]);
  const direct = tools.get(call.name);
  if (direct) return direct.execute(call.name, call.args);
  const command = appCommandLine(call, true);
  if (!command) throw new Error(`no command for ${call.name}`);
  const runner = tools.get(SEAT_COMMAND_TOOL_NAME);
  if (!runner) throw new Error("no seat command tool");
  const result = await runner.execute(call.name, { command });
  if ((result as { isError?: boolean } | undefined)?.isError) {
    const text =
      (result as { content?: { text?: string }[] }).content?.[0]?.text ?? "command failed";
    throw new Error(text);
  }
  return result;
}

describe("automation run outcome delivery", () => {
  it("serves pass_schedule_run only on turns holding an automation run and settles quiet runs with their reason", async () => {
    const { agent, session, specs, store, scheduler } = setupWithScheduler();

    // Ordinary captain message turn on Pi: pass_schedule_run is absent from the served prompt/templates.
    await agent.converse("How is the fleet looking today?");
    expect(session.prompts.at(-1)).not.toContain("pass-schedule-run");
    await runSeatCommand(specs, {
      name: "emit_card",
      args: {
        id: "fleet-status",
        title: "Fleet is quiet",
        body: "<p>Nothing is running right now.</p>",
        answering: true,
      },
    });
    session.emitTurnEnd("Answered on a card.");
    session.resolveNextPrompt();
    await tick();

    // Automation run turn on Pi: pass_schedule_run is served and settles the quiet run with its reason.
    const watch = scheduler.create(
      { kind: "every", minutes: 30 },
      "Check new comments on pull request #1791.",
      true,
      "PR #1791 comments",
    );
    vi.setSystemTime(watch.nextFire + 1);
    scheduler.tick(Date.now());
    await tick();
    expect(session.prompts.at(-1)).toContain("pass-schedule-run");
    expect(specs).toHaveLength(1);

    await runSeatCommand(specs, {
      name: "pass_schedule_run",
      args: { reason: "Only our own CI status comment changed." },
    });
    session.emitTurnEnd("Passed the quiet run.");
    session.resolveNextPrompt();
    await tick();

    expect(scheduler.history(watch.id)[0]).toMatchObject({
      state: "handled",
      found: "Only our own CI status comment changed.",
      cards: [],
    });

    // Subsequent ordinary captain turn drops pass_schedule_run again.
    await agent.converse("Thanks for checking.");
    expect(session.prompts.at(-1)).not.toContain("pass-schedule-run");
    await runSeatCommand(specs, {
      name: "emit_card",
      args: {
        id: "you-are-welcome",
        title: "Any time",
        body: "<p>Standing by for the next ask.</p>",
        answering: true,
      },
    });
    session.emitTurnEnd("Acknowledged.");
    session.resolveNextPrompt();
    await tick();

    // On a Claude seat, toggling between ordinary and automation turns causes zero session re-opens,
    // while dynamic extraTools makes pass_schedule_run callable only during the automation turn.
    const claudeSession = fakeSession(CLAUDE_SEAT_MODEL);
    const claudeSpecs: SessionSpec[] = [];
    const claude = setupWithScheduler(undefined, {
      availableModels: () => [CLAUDE_SEAT_MODEL],
      flagship: claudeFlagship(),
      claudeSeat: async (spec) => {
        claudeSpecs.push(spec);
        return claudeSession;
      },
    });
    claude.settings.setFirstmateModel(CLAUDE_SEAT_MODEL);

    await claude.agent.converse("Any news?");
    expect(claudeSpecs).toHaveLength(1);
    expect(claudeSpecs[0]?.binding.backend).toBe("claude");
    expect(claudeSpecs[0]?.instructions.base).not.toContain("pass-schedule-run");
    expect(claudeSession.prompts.at(-1)).not.toContain("pass-schedule-run");
    await expect(
      runSeatCommand(claudeSpecs, {
        name: "pass_schedule_run",
        args: { reason: "Should be refused outside an automation turn." },
      }),
    ).rejects.toThrow();
    await runSeatCommand(claudeSpecs, {
      name: "emit_card",
      args: {
        id: "claude-quiet",
        title: "No news yet",
        body: "<p>All quiet on Claude seat.</p>",
        answering: true,
      },
    });
    claudeSession.emitTurnEnd("Answered.");
    claudeSession.resolveNextPrompt();
    await tick();

    const claudeWatch = claude.scheduler.create(
      { kind: "every", minutes: 30 },
      "Check new comments on pull request #1791.",
      true,
      "Claude PR watch",
    );
    vi.setSystemTime(claudeWatch.nextFire + 1);
    claude.scheduler.tick(Date.now());
    await tick();
    expect(claudeSpecs).toHaveLength(1);
    expect(claudeSession.prompts.at(-1)).toContain("pass-schedule-run");

    await runSeatCommand(claudeSpecs, {
      name: "pass_schedule_run",
      args: { reason: "Quiet check on Claude seat." },
    });
    claudeSession.emitTurnEnd("Passed quiet check.");
    claudeSession.resolveNextPrompt();
    await tick();

    expect(claude.scheduler.history(claudeWatch.id)[0]).toMatchObject({
      state: "handled",
      found: "Quiet check on Claude seat.",
    });
  });

  it("enforces per-action origin across emit_card, steer_crewmate and pass_schedule_run in multi-run turns (#2424)", async () => {
    const { session, specs, store, scheduler, supervisor } = setupWithScheduler();
    const watchA = scheduler.create(
      { kind: "every", minutes: 30 },
      "Check maintainer comments on repository A.",
      true,
      "Repo A watch",
    );
    const watchB = scheduler.create(
      { kind: "every", minutes: 30 },
      "Check maintainer comments on repository B.",
      true,
      "Repo B watch",
    );
    vi.setSystemTime(Math.max(watchA.nextFire, watchB.nextFire) + 1);
    scheduler.tick(Date.now());
    await tick();

    // Mutations may not guess which held run they answer.
    await expect(
      runSeatCommand(specs, {
        name: "emit_card",
        args: {
          id: "ambiguous-comment",
          title: "Maintainer asked a question",
          body: "<p>Which run does this belong to?</p>",
        },
      }),
    ).rejects.toThrow(/several automation runs/);

    await expect(
      runSeatCommand(specs, {
        name: "pass_schedule_run",
        args: { reason: "Nothing new on B." },
      }),
    ).rejects.toThrow(/several automation runs/);

    await expect(
      runSeatCommand(specs, {
        name: "pass_schedule_run",
        args: { origin: "nonexistent-rule", reason: "Nothing new." },
      }),
    ).rejects.toThrow(/names no automation run this turn has read/);

    await expect(
      runSeatCommand(specs, {
        name: "steer_crewmate",
        args: { task_id: "WEB-58", message: "Bring the review comments on a card." },
      }),
    ).rejects.toThrow(/several automation runs/);

    const runAId = scheduler.history(watchA.id)[0]?.id;
    const runBId = scheduler.history(watchB.id)[0]?.id;
    if (!runAId || !runBId) throw new Error("expected both runs to fire");

    await expect(
      runSeatCommand(specs, {
        name: "pass_schedule_run",
        args: { origin: `${watchB.id}#${runBId}`, reason: "   " },
      }),
    ).rejects.toThrow(/non-empty reason/);

    // Emit card attributed to Run A only, and pass Run B explicitly with its own reason.
    await runSeatCommand(specs, {
      name: "emit_card",
      args: {
        id: "repo-a-comment",
        title: "Maintainer requested four fixes on Repo A",
        body: "<p>The maintainer asked for four fixes before merge.</p>",
        origin: `${watchA.id}#${runAId}`,
      },
    });
    await runSeatCommand(specs, {
      name: "pass_schedule_run",
      args: {
        origin: `${watchB.id}#${runBId}`,
        reason: "Only an automated coverage comment arrived on Repo B.",
      },
    });

    session.emitTurnEnd("Handled both watches.");
    session.resolveNextPrompt();
    await tick();

    expect(supervisor.cards.snapshot().map((card) => card.id)).toContain("card-fm-repo-a-comment");
    expect(store.getRun(runAId)).toMatchObject({
      delivery: "handled",
      cards: ["card-fm-repo-a-comment"],
    });
    expect(store.getRun(runAId)?.found).toBeUndefined();
    expect(store.getRun(runBId)).toMatchObject({
      delivery: "handled",
      cards: [],
      found: "Only an automated coverage comment arrived on Repo B.",
    });
  });

  it("tracks steered tasks without overwriting creation origin, ignores pre-fire cards, refuses crewmate finished once without a post-fire card, and settles when the card goes up", async () => {
    const { agent, session, specs, crewSessions, crewSpecs, tasks, store, scheduler, supervisor } =
      setupWithScheduler();

    // Start an existing crewmate task from a captain's own message, and put up a pre-fire card on it.
    const captainWords = "Fix card selection so copying scrolls through the whole card.";
    await agent.converse(captainWords);
    await runSeatCommand(specs, {
      name: "spawn_crewmate",
      args: {
        title: "Fix card selection scroll copy",
        short_title: "Fix card copy",
        goal: "Scroll card selection while copying so the whole card copies.",
      },
    });
    session.emitTurnEnd("Started the card copy fix.");
    session.resolveNextPrompt();
    await tick();

    await vi.waitFor(() => expect(crewSpecs).toHaveLength(1));
    const activeTask = tasks
      .list()
      .find((entry) => entry.title === "Fix card selection scroll copy");
    if (!activeTask) throw new Error("expected spawned task");
    const crewSession = crewSessions[0];
    const crewSpec = crewSpecs[0];
    if (!crewSession || !crewSpec) throw new Error("expected crewmate session");

    // Pre-fire card offered before the watch fires (`shownAt < firedAt`).
    const crewBound = heldTools(crewSpec);
    await crewBound
      .find((tool) => tool.name === "emit_card")
      ?.run({
        id: "pre-fire-question",
        title: "Earlier question before the watch ran",
        body: "<p>Asked ten minutes before the pull request comment arrived.</p>",
        answering: true,
      });
    await crewBound
      .find((tool) => tool.name === "report")
      ?.run({
        text: "Asked an earlier question before continuing.",
        summary: "Asked an earlier question.",
      });
    crewSession.emit({ type: "turn_end", taskId: activeTask.id });
    crewSession.settle();
    await tick();
    // Settle the first-mate turn that read the crewmate's pre-fire report before firing the watch.
    if (session.isStreaming()) {
      session.emitTurnEnd("Noted earlier crewmate question.");
      session.resolveNextPrompt();
      await tick();
    }
    expect(supervisor.cards.snapshot().map((card) => card.id)).toContain(
      `card-${activeTask.id}-pre-fire-question`,
    );

    // Advance clock and fire the PR comment watch rule.
    vi.advanceTimersByTime(60_000);
    const watch = scheduler.create(
      { kind: "every", minutes: 30 },
      "Bring each maintainer comment on PR #1791 to the captain on a card.",
      true,
      "PR #1791 watch",
    );
    vi.setSystemTime(watch.nextFire + 1);
    scheduler.tick(Date.now());
    await tick();

    const runId = scheduler.history(watch.id)[0]?.id;
    if (!runId) throw new Error("expected watch run");

    // Firstmate steers the existing task and emits zero cards (exact December 29 PR #1791 reproduction).
    await runSeatCommand(specs, {
      name: "steer_crewmate",
      args: {
        task_id: activeTask.id,
        message: "The maintainer commented requesting four fixes; address them and show a card.",
      },
    });
    session.emitTurnEnd("Steered the active crewmate with the maintainer comment.");
    session.resolveNextPrompt();
    await tick();

    // Creation origin still quotes the captain's message, NOT the automation run!
    const originAbout = tasks.capture.originAbout(activeTask.id);
    expect(originAbout && "text" in originAbout ? originAbout.text : undefined).toBe(captainWords);
    expect(tasks.capture.savedOrigin(activeTask.id)).toBeUndefined();

    // Pre-fire card did NOT settle the run; run stays `working` linked to `activeTask.id` while steered turn runs!
    expect(store.getRun(runId)).toMatchObject({
      delivery: "working",
      tasks: [activeTask.id],
    });

    supervisor.pressNote(`card-${activeTask.id}-pre-fire-question`);
    scheduler.sweepOutcomes();
    expect(store.getRun(runId)?.delivery).toBe("working");

    // Crewmate attempts to report `finished` without offering a post-fire card: refused ONCE with CREWMATE_ANSWER_RUN!
    await expect(
      crewBound
        .find((tool) => tool.name === "report")
        ?.run({
          text: "Addressed the maintainer comment locally.",
          finished: true,
        }),
    ).rejects.toThrow(CREWMATE_ANSWER_RUN);

    // Crewmate now offers a new card (`>= firedAt`), reports, and finishes its turn: run settles `handled`!
    vi.advanceTimersByTime(1_000);
    await crewBound
      .find((tool) => tool.name === "emit_card")
      ?.run({
        id: "pr1791-maintainer-fixes",
        title: "Four maintainer fixes ready on PR #1791",
        body: "<p>The maintainer asked for four fixes on PR #1791; all four are ready to push.</p>",
      });
    await crewBound
      .find((tool) => tool.name === "report")
      ?.run({
        text: "Put up the card for the maintainer comment.",
        summary: "Showed the maintainer fixes card.",
      });
    crewSession.emit({
      type: "turn_end",
      taskId: activeTask.id,
    });
    crewSession.settle();
    await admissionClock.advance(1_000);

    expect(store.getRun(runId)).toMatchObject({
      delivery: "handled",
      tasks: [activeTask.id],
      cards: expect.arrayContaining([`card-${activeTask.id}-pr1791-maintainer-fixes`]),
    });
  });

  it("queues one run-answer-missing retry wake and falls back to host notice card-run-missed-<runId> across restarts, withdrawing it if settled later", async () => {
    const first = setupWithScheduler();
    const watch = first.scheduler.create(
      { kind: "every", minutes: 30 },
      "Show each maintainer comment on a card.",
      true,
      "Maintainer comments",
    );
    vi.setSystemTime(watch.nextFire + 1);
    first.scheduler.tick(Date.now());
    await tick();

    const runId = first.scheduler.history(watch.id)[0]?.id;
    if (!runId) throw new Error("expected watch run");

    // Firstmate turn ends with zero cards, zero linked work, and no pass_schedule_run.
    first.session.emitTurnEnd("Looked at the comment.");
    first.session.resolveNextPrompt();
    await tick();

    expect(first.store.getRun(runId)?.delivery).toBe("retrying");
    expect(first.session.prompts.at(-1)).toContain(
      `automation run ${watch.id}#${runId} ("Maintainer comments") ended with no card offered since it fired`,
    );

    // Retry turn ALSO ends with zero cards, zero linked work, and no pass_schedule_run.
    first.session.emitTurnEnd("Still emitted nothing.");
    first.session.resolveNextPrompt();
    await tick();

    const noticeId = missedRunCardId(runId);
    expect(first.store.getRun(runId)).toMatchObject({
      delivery: "unresolved",
      cards: [noticeId],
    });
    const notice = first.supervisor.cards.snapshot().find((card) => card.id === noticeId);
    expect(notice).toBeDefined();
    expect(notice?.body).toContain("Maintainer comments");

    // Reboot over the same database: reconciliation raises no duplicate retry and no duplicate notice.
    const rebooted = setupWithScheduler(first.db);
    rebooted.agent.startDeliveryAtBoot();
    await tick();
    expect(rebooted.store.getRun(runId)?.delivery).toBe("unresolved");
    expect(
      rebooted.inbox
        .allFor(FIRSTMATE_RECIPIENT)
        .filter((row) => row.facts?.kind === "run-answer-missing"),
    ).toHaveLength(0);
    expect(
      rebooted.supervisor.cards.snapshot().filter((card) => card.id === noticeId),
    ).toHaveLength(1);

    // If passRun settles the run afterward, the host withdraws the missed-run notice card and marks it handled.
    rebooted.scheduler.passRun(
      { kind: "automation", ruleId: watch.id, run: runId },
      "Verified it was our own bot comment.",
    );
    expect(rebooted.store.getRun(runId)).toMatchObject({
      delivery: "handled",
      found: "Verified it was our own bot comment.",
      cards: [],
    });
    expect(
      rebooted.supervisor.cards.snapshot().find((card) => card.id === noticeId),
    ).toBeUndefined();
  });

  // The watch cursor moved at fire, so a cleared recovery wake must still end in the
  // notice rather than a silent unresolved run.
  it("raises the missed-run notice when the first mate conversation is cleared while the recovery wake waits", async () => {
    const { agent, session, store, scheduler, supervisor } = setupWithScheduler();
    const watch = scheduler.create(
      { kind: "every", minutes: 30 },
      "Show each maintainer comment on a card.",
      true,
      "Maintainer comments",
    );
    vi.setSystemTime(watch.nextFire + 1);
    scheduler.tick(Date.now());
    await tick();
    const runId = scheduler.history(watch.id)[0]?.id;
    if (!runId) throw new Error("expected watch run");

    session.emitTurnEnd("Looked at the comment.");
    session.resolveNextPrompt();
    await tick();
    expect(store.getRun(runId)?.delivery).toBe("retrying");

    await agent.reset();

    expect(store.getRun(runId)).toMatchObject({
      delivery: "unresolved",
      cards: [missedRunCardId(runId)],
    });
    expect(
      supervisor.cards.snapshot().filter((card) => card.id === missedRunCardId(runId)),
    ).toHaveLength(1);
  });

  it("recovers a one-time run when the app stops after acknowledging its wake but before settling delivery", async () => {
    const first = setupWithScheduler();
    const at = Date.now() + 60_000;
    const rule = first.scheduler.create(
      { kind: "once", at },
      "Bring the certificate renewal reminder on a card.",
      true,
      "Certificate renewal",
    );
    vi.setSystemTime(at + 1);
    first.scheduler.tick(Date.now());
    await tick();
    const [run] = first.scheduler.history(rule.id);
    if (!run || run.inboxId === null) throw new Error("expected scheduled wake");
    first.scheduler.noteRunInboxRead([run.inboxId]);
    first.inbox.ack([run.inboxId]);

    const rebooted = setupWithScheduler(first.db);
    rebooted.agent.startDeliveryAtBoot();
    await tick();
    expect(rebooted.session.prompts.at(-1)).toContain("ended with no card offered");
    rebooted.session.emitTurnEnd("Still no card.");
    rebooted.session.resolveNextPrompt();
    await tick();
    expect(rebooted.scheduler.history(rule.id)).toMatchObject([
      { id: run.id, state: "unresolved", cards: [missedRunCardId(run.id)] },
    ]);
  });

  it("queues run-answer-missing when the last linked crewmate task ends idle with no post-fire card", async () => {
    const { session, specs, crewSessions, crewSpecs, tasks, store, scheduler } =
      setupWithScheduler();
    const watch = scheduler.create(
      { kind: "every", minutes: 30 },
      "Check new review comments on PR #1791 and bring questions to the captain.",
      true,
      "PR #1791 review watch",
    );
    vi.setSystemTime(watch.nextFire + 1);
    scheduler.tick(Date.now());
    await tick();

    const runId = scheduler.history(watch.id)[0]?.id;
    if (!runId) throw new Error("expected watch run");

    await runSeatCommand(specs, {
      name: "spawn_crewmate",
      args: {
        title: "Inspect PR #1791 review thread",
        short_title: "Check PR #1791",
        goal: "Inspect the new comment on PR #1791 and put up a card if it asks something.",
      },
    });
    session.emitTurnEnd("Spawned crewmate for the watch run.");
    session.resolveNextPrompt();
    await tick();

    await vi.waitFor(() => expect(crewSpecs).toHaveLength(1));
    const spawned = tasks.list().find((entry) => entry.title === "Inspect PR #1791 review thread");
    const crewSession = crewSessions[0];
    if (!spawned || !crewSession) throw new Error("expected spawned crewmate session");

    expect(store.getRun(runId)).toMatchObject({
      delivery: "working",
      tasks: [spawned.id],
    });

    // Crewmate turn ends idle with zero cards and zero report (exact December 29 11:50:40 AM failure mode).
    crewSession.emit({ type: "turn_end", taskId: spawned.id });
    crewSession.settle();
    await admissionClock.advance(1_000);

    // Sweep catches the silent linked-task end and queues one run-answer-missing recovery wake.
    expect(store.getRun(runId)?.delivery).toBe("retrying");
    expect(session.prompts.at(-1)).toContain(
      `automation run ${watch.id}#${runId} ("PR #1791 review watch") ended with no card offered since it fired`,
    );

    // Firstmate answers the recovery wake by showing a card to the captain.
    await runSeatCommand(specs, {
      name: "emit_card",
      args: {
        id: "pr1791-review-summary",
        title: "Maintainer asked four questions on PR #1791",
        body: "<p>kunchenguid requested four fixes on PR #1791.</p>",
        origin: `${watch.id}#${runId}`,
      },
    });
    session.emitTurnEnd("Put up the card from the recovery wake.");
    session.resolveNextPrompt();
    await tick();

    expect(store.getRun(runId)).toMatchObject({
      delivery: "handled",
      tasks: [spawned.id],
      cards: ["card-fm-pr1791-review-summary"],
    });
  });
});
