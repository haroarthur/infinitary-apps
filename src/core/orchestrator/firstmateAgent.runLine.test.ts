import { UNMANAGED } from "@shared/managedPolicy";
import { describe, expect, it, vi } from "vitest";
import {
  drained,
  fakeClockEachTest,
  setup,
  tick,
  toolsOf,
} from "../../../tests/helpers/firstmateHarness";
import { openInMemoryDatabase } from "../storage/db";
import { FIRSTMATE_RECIPIENT, InboxStore } from "../storage/inboxStore";
import { ScheduleStore } from "../storage/scheduleStore";
import { seedTask } from "../tasks/seedTask";
import type { TaskService } from "../tasks/taskService";
import { CAPTAIN_TURN_REF } from "./firstmateAgent";
import { filedCardTask, notedRun, runWorkWords } from "./runFound";
import { Scheduler } from "./scheduler";
import { captainTurn } from "./wakes";

// This file is not about the utility-QoS clamp, so what the product spawns
// runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeClockEachTest();

/**
 * Issue #2424's review of the per-run Found line: a closed card keeps its
 * title, a card filed on its task is named once, a card that names no run
 * is refused, an app change's card stays on the named run, and a later
 * update of an older task keeps that run. Driven through the real tools
 * and a real scheduler, not by noting a card by hand.
 */
describe("a run's found line through the real tools", () => {
  const wired = (linkCards = true) => {
    const db = openInMemoryDatabase();
    const inbox = new InboxStore(db);
    const store = new ScheduleStore(db);
    let tasks: TaskService | undefined;
    let cards:
      | {
          get(id: string): { title?: string; taskId?: string } | undefined;
          stored(id: string): { title?: string; taskId?: string } | undefined;
        }
      | undefined;
    const scheduler = new Scheduler({
      store,
      notify: (wake, origin) => inbox.enqueue(FIRSTMATE_RECIPIENT, wake, undefined, origin),
      inbox,
      broadcastEvent: () => {},
      startedBy: (id) => notedRun(id) ?? tasks?.capture.automationStart(id),
      workWords: (kind, id) =>
        cards && tasks ? runWorkWords(kind, id, cards, (taskId) => tasks?.get(taskId)) : undefined,
      cardTask: (id) =>
        linkCards && cards && tasks
          ? filedCardTask(id, cards, (cardId) => tasks?.capture.taskForCard(cardId)?.id)
          : undefined,
    });
    const harness = setup({ db, scheduler });
    tasks = harness.tasks;
    cards = harness.supervisor.cards;
    return { ...harness, scheduler, inbox };
  };

  const due = (scheduler: Scheduler, prompt: string, name: string) => {
    const rule = scheduler.create({ kind: "every", minutes: 60 }, prompt, true, name);
    return rule;
  };

  it("refuses a card that names no run when the turn read several", async () => {
    const { agent, session, specs, scheduler } = wired();
    const audit = due(scheduler, "Audit my sessions.", "Nightly session audit");
    const velocity = due(scheduler, "Audit development velocity.", "Nightly velocity");
    scheduler.tick(Math.max(audit.nextFire, velocity.nextFire) + 1);
    agent.pokeInbox();
    await tick();
    await expect(
      toolsOf(specs).get("emit_card")?.execute("unnamed", {
        title: "Start the session audit",
        body: "<p>Start the session audit.</p>",
      }),
    ).rejects.toThrow(/name the one this work answers with origin/);
    session.emitTurnEnd("Nothing shown.");
    session.resolveNextPrompt();
    await tick();
  });

  it("names a card filed on its own task once", async () => {
    const { agent, session, specs, scheduler } = wired();
    const rule = due(scheduler, "Audit my sessions.", "Nightly session audit");
    scheduler.tick(rule.nextFire + 1);
    agent.pokeInbox();
    await tick();
    await toolsOf(specs).get("emit_card")?.execute("audit", {
      title: "Start the session audit",
      body: "<p>Start the session audit.</p>",
    });
    session.emitTurnEnd("");
    session.resolveNextPrompt();
    await tick();
    const found = scheduler.history(rule.id)[0]?.found ?? "";
    expect(found).toContain("Start the session audit");
    expect(found.split("Start the session audit")).toHaveLength(2);
  });

  it("names a card the person closed before the turn ended by its title, not its id", async () => {
    const { agent, session, specs, scheduler, supervisor } = wired();
    const rule = due(scheduler, "Audit my sessions.", "Nightly session audit");
    scheduler.tick(rule.nextFire + 1);
    agent.pokeInbox();
    await tick();
    await toolsOf(specs).get("emit_card")?.execute("audit", {
      title: "Start the session audit",
      body: "<p>Start the session audit.</p>",
    });
    const cardId = supervisor.cards
      .snapshot()
      .find((card) => card.title === "Start the session audit")?.id;
    expect(cardId).toBeTruthy();
    supervisor.cards.close(cardId ?? "", { kind: "firstmate" });
    expect(supervisor.cards.get(cardId ?? "")).toBeUndefined();
    expect(runWorkWords("card", cardId ?? "", supervisor.cards, () => undefined)).toBe(
      "Start the session audit",
    );
    session.emitTurnEnd("");
    session.resolveNextPrompt();
    await tick();
    const run = scheduler.history(rule.id)[0];
    expect(run?.found).toContain("Start the session audit");
    expect(run?.found).not.toContain(cardId);
    expect(run?.cards).toContain(cardId);
  });

  it("keeps the card an app change shows on the run it named", async () => {
    // The filed task is not used to find the card, so only the run the tool noted keeps it.
    const { agent, session, specs, scheduler, supervisor } = wired(false);
    const audit = due(scheduler, "Audit my sessions.", "Nightly session audit");
    const velocity = due(scheduler, "Audit development velocity.", "Nightly velocity");
    scheduler.tick(Math.max(audit.nextFire, velocity.nextFire) + 1);
    const auditRun = scheduler.history(audit.id)[0];
    agent.bindAppDispatch(async (channel) => {
      if (channel === "inf:policy:get") return UNMANAGED as never;
      return (channel === "inf:devices:list" ? [] : true) as never;
    });
    agent.pokeInbox();
    await tick();
    const offered = await toolsOf(specs)
      .get("app_change")
      ?.execute("invite", {
        action: "device-invite",
        value: { name: "MacBook Air" },
        evidence: "the captain asked",
        origin: `${audit.id}#${auditRun?.id}`,
      });
    const cardId = supervisor.cards
      .snapshot()
      .find((card) => card.title === "Connect your MacBook Air")?.id;
    expect(cardId).toBeTruthy();
    expect(offered?.content.map((part) => part.text ?? "").join("")).toContain(
      `offered on ${cardId}`,
    );
    session.emitTurnEnd("Offered the link.");
    session.resolveNextPrompt();
    await tick();
    expect(scheduler.history(audit.id)[0]?.cards).toContain(cardId);
    expect(scheduler.history(velocity.id)[0]?.cards ?? []).not.toContain(cardId);
  });

  it("keeps an older task on the run a later update named beside a message", async () => {
    const db = openInMemoryDatabase();
    const inbox = new InboxStore(db);
    const store = new ScheduleStore(db);
    let tasks: TaskService | undefined;
    let cards:
      | {
          get(id: string): { title?: string; taskId?: string } | undefined;
          stored(id: string): { title?: string; taskId?: string } | undefined;
        }
      | undefined;
    const scheduler = new Scheduler({
      store,
      notify: (wake, origin) => inbox.enqueue(FIRSTMATE_RECIPIENT, wake, undefined, origin),
      inbox,
      broadcastEvent: () => {},
      startedBy: (id) => notedRun(id) ?? tasks?.capture.automationStart(id),
      workWords: (kind, id) =>
        cards && tasks ? runWorkWords(kind, id, cards, (taskId) => tasks?.get(taskId)) : undefined,
      cardTask: (id) =>
        cards && tasks
          ? filedCardTask(id, cards, (cardId) => tasks?.capture.taskForCard(cardId)?.id)
          : undefined,
    });
    const rule = due(scheduler, "Audit my sessions.", "Nightly session audit");
    let runId = 0;
    const { agent, session, specs, supervisor } = setup({
      db,
      scheduler,
      beforeBoot: ({ tasks: seeded }) => {
        tasks = seeded;
        seedTask(seeded, { id: "older", title: "Audit last day's sessions", status: "idle" });
        seeded.capture.saveOrigin("older", {
          kind: "chose",
          cardId: "card-old",
          card: "Earlier",
          choice: "Go",
        });
        scheduler.tick(rule.nextFire + 1);
        runId = scheduler.history(rule.id)[0]?.id ?? 0;
        inbox.enqueue(
          FIRSTMATE_RECIPIENT,
          captainTurn("what about the review?", false),
          CAPTAIN_TURN_REF,
          "captain",
        );
      },
    });
    cards = supervisor.cards;
    agent.pokeInbox();
    await drained(session, 1);
    expect(session.prompts[0]).toContain("[user]\nwhat about the review?");
    await toolsOf(specs)
      .get("update_task")
      ?.execute("retitle", {
        task: "older",
        title: "Audit the sessions again",
        origin: `${rule.id}#${runId}`,
      });
    session.emitTurnEnd("The review is already in work.");
    session.resolveNextPrompt();
    await tick();
    const settled = scheduler.history(rule.id)[0];
    expect(settled?.tasks).toContain("older");
    expect(settled?.found).toContain("Audit the sessions again");
    expect(settled?.found).not.toContain("The review is already in work.");
  });
});
