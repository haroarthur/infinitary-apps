import { eventsWords } from "@shared/automation";
import { type Card, FIRSTMATE_CARD_META } from "@shared/cards";
import { HEARTBEAT_RULE_ID } from "@shared/heartbeat";
import { cardWordsMark, englishOf, said, saidMark } from "@shared/i18n/said";
import type { DecisionRecord } from "@shared/provenance";
import { appTool } from "../axi/appToolWords";
import { seatCommandLines } from "../axi/seatCommands";
import { createPassScheduleRunTool } from "../pi/passScheduleRunTool";
import { FIRSTMATE_RECIPIENT, type InboxRow, type InboxStore } from "../storage/inboxStore";
import type { RecordedRun, ScheduleRecord, ScheduleStore } from "../storage/scheduleStore";
import { type AutomationOrigin, runSelector } from "../tasks/taskOrigin";
import { TaskService } from "../tasks/taskService";
import { excerptOf, noticeAskId } from "./answerDelivery";
import { MISSED_RUN_CARD_PREFIX } from "./cardIds";
import { escapeCardText } from "./cardText";
import { turnOriginOf } from "./turnOrigins";
import type { TypedWake } from "./wakes";

export const RUN_ANSWER_MISSING_REF = "run-answer-missing";
export { MISSED_RUN_CARD_PREFIX };

const scheduleCommand = seatCommandLines([
  createPassScheduleRunTool(() => {
    throw new Error("Command template only");
  }),
]).join("\n");

export function turnScheduleCommandContext(context: string, holdsRun: boolean): string {
  return holdsRun ? `${context}\n[fm-op] ${scheduleCommand}` : context;
}

export function runAnswerRepairOnce(runId: number): string {
  return `run-answer-repair:${runId}`;
}

export function missedRunCardId(runId: number): string {
  return `${MISSED_RUN_CARD_PREFIX}${runId}`;
}

export function missedRunIdOf(cardId: string): number | undefined {
  if (!cardId.startsWith(MISSED_RUN_CARD_PREFIX)) return undefined;
  const parsed = Number(cardId.slice(MISSED_RUN_CARD_PREFIX.length));
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
}

// i18n-exempt: served to a crewmate's report tool as a one-time refusal, never shown to a person
export const CREWMATE_ANSWER_RUN = `Report refused once: your task is the last active work for an automation run and no card of yours has been offered since the run fired. Show the card for the captain with ${appTool("emit_card")} - or revise your open card under the same id - then ${appTool("report")}. If nothing needs a card or the first mate should settle the run, ${appTool("report")} finished again saying why, and the first mate handles the run.`;

export const RUN_NOTICE_SAID = {
  title: said("cardRunNoticeTitle"),
  openAutomation: said("cardRunNoticeOpenAutomation"),
  leaveIt: said("cardAskNoticeLeaveIt"),
};

/**
 * The host notice raised when an automation run's recovery wake also ended
 * with neither a card, active linked work, nor `pass_schedule_run`.
 */
export function missedRunNoticeCard(
  run: RecordedRun,
  rule: ScheduleRecord | undefined,
): Pick<Card, "id" | "title" | "meta" | "body" | "actions"> {
  const ruleLabel = rule?.name?.trim() || rule?.id || run.scheduleId;
  const carried = (run.events ?? []).filter((item) => !item.screened);
  const summary = carried.length > 0 ? carried.map((item) => item.summary).join(" · ") : run.prompt;
  const label = saidMark(
    said("cardRunNoticeQuoteLabel", { rule: ruleLabel, time: { time: run.firedAt } }),
    "span",
    'class="inf-quote-k"',
  );
  return {
    id: missedRunCardId(run.id),
    title: englishOf(RUN_NOTICE_SAID.title),
    meta: FIRSTMATE_CARD_META,
    body: [
      `<blockquote class="inf-lit">${label}<p>${escapeCardText(excerptOf(summary))}</p></blockquote>`,
      saidMark(said("cardRunNoticeBody"), "p"),
      cardWordsMark([
        RUN_NOTICE_SAID.title,
        RUN_NOTICE_SAID.openAutomation,
        RUN_NOTICE_SAID.leaveIt,
      ]),
    ].join(""),
    actions: [
      {
        id: "open-automation",
        label: englishOf(RUN_NOTICE_SAID.openAutomation),
        variant: "primary",
        default: true,
        effect: {
          kind: "open",
          target: "settings",
          section: "automation",
          item: run.scheduleId,
        },
      },
      { id: "leave-it", label: englishOf(RUN_NOTICE_SAID.leaveIt), declines: true },
    ],
  };
}

export function runAnswerMissingWake(
  run: RecordedRun,
  rule: ScheduleRecord | undefined,
): TypedWake {
  const carried = (run.events ?? []).filter((item) => !item.screened);
  return {
    facts: {
      kind: "run-answer-missing",
      run: run.id,
      rule: {
        id: run.scheduleId,
        ...(rule?.name ? { name: rule.name } : {}),
      },
      ...(rule?.captainRequested === true ? { captainRequested: true } : {}),
      prompt: run.prompt,
      ...(carried.length > 0
        ? {
            events: {
              count: carried.length,
              summary: excerptOf(eventsWords(carried)),
            },
          }
        : {}),
    },
    once: runAnswerRepairOnce(run.id),
  };
}

function isHeartbeatRule(rule: ScheduleRecord | undefined): boolean {
  return rule?.id === HEARTBEAT_RULE_ID && Boolean(rule.runbook?.key);
}

export type RunOutcomeCards = {
  values(): Iterable<Card>;
  cardsOfferedSince(
    scope: { cardId: string } | { taskId: string },
    since: number,
  ): readonly string[];
};

export type RunOutcomeHost = {
  tasks: TaskService;
  cards: RunOutcomeCards;
  inbox: Pick<InboxStore, "allFor" | "pending" | "get">;
  /** Whether a crewmate turn, background job, or start attempt is currently running on `taskId`. */
  isTaskRunning(taskId: string): boolean;
  raiseNotice(card: Pick<Card, "id" | "title" | "meta" | "body" | "actions">): void;
  withdrawNotice?(cardId: string, reason: string): void;
  /** Replay and offline eval mode: record decisions without queuing recovery wakes or notices. */
  observe?: boolean;
};

export type RunOutcomeDeps = {
  store: ScheduleStore;
  now: () => number;
  inbox?: {
    get(id: number): Pick<InboxRow, "deliveredAt" | "attempts" | "failures" | "cuts"> | undefined;
  };
  notify: (wake: TypedWake, origin: "scheduled") => unknown;
  startedBy?: (taskId: string) => { ruleId: string; run?: number; at: number } | undefined;
  handled?: (integration: string, events: string[], at: number) => void;
  retire: () => void;
};

/**
 * Whether a drained batch of inbox rows serves a tracked automation run (a
 * `scheduled` wake with its rule or run, a `run-answer-missing` retry, or a
 * notice/report leading back to an automation run): only those turns serve
 * `pass_schedule_run`, so ordinary turns pay zero tokens for it.
 */
export function rowsHoldScheduleRun(
  hasScheduler: boolean,
  tasks: TaskService,
  rows: readonly InboxRow[],
): boolean {
  if (!hasScheduler || rows.length === 0) return false;
  return rows.some((row) => {
    const facts = row.facts;
    if (facts?.kind === "scheduled" && (facts.run !== undefined || facts.rule !== undefined)) {
      return true;
    }
    if (facts?.kind === "run-answer-missing") return true;
    if (
      facts?.kind === "report" &&
      !facts.captainWords &&
      tasks.get(facts.task.id) !== undefined &&
      tasks.capture.automationRun(facts.task.id) !== undefined
    ) {
      return true;
    }
    const origin = turnOriginOf(
      row,
      (id) => tasks.get(id)?.key || undefined,
      (id) => (tasks.get(id) ? tasks.capture.automationLead(id) : undefined),
    );
    return origin?.origin.kind === "automation";
  });
}

/** Connects `FirstmateAgent`'s stores and card stack to `Scheduler` run outcome tracking. */
export function bindFirstmateRunOutcomes(options: {
  tasks: TaskService;
  inbox: InboxStore;
  answerDelivery?: "enforce" | "observe";
  supervisor: {
    askEnding: { bindRunStep(step: (taskId: string) => boolean): void };
    cards: RunOutcomeCards & {
      hostCards: {
        raiseHostCard(card: Pick<Card, "id" | "title" | "meta" | "body" | "actions">): void;
        withdrawHostCard(cardId: string, reason: string): void;
      };
    };
  };
  scheduler?: {
    bindOutcomes?(host: RunOutcomeHost): void;
    crewmateRunStep?(taskId: string): boolean;
  };
}): void {
  const scheduler = options.scheduler;
  if (typeof scheduler?.bindOutcomes !== "function") return;
  options.supervisor.askEnding.bindRunStep((id) => scheduler.crewmateRunStep?.(id) ?? false);
  scheduler.bindOutcomes({
    tasks: options.tasks,
    cards: options.supervisor.cards,
    inbox: options.inbox,
    isTaskRunning: (id) =>
      options.tasks.get(id)?.activity === "running" ||
      Boolean(options.tasks.starts.startAttemptOf(id)),
    raiseNotice: (card) => options.supervisor.cards.hostCards.raiseHostCard(card),
    withdrawNotice: (id, why) => options.supervisor.cards.hostCards.withdrawHostCard(id, why),
    observe: options.answerDelivery === "observe",
  });
}

/**
 * End-to-end outcome tracking for `schedule_runs` across first-mate turns,
 * spawned/started/steered crewmate tasks, restarts, one `run-answer-missing`
 * retry wake, and the `card-run-missed-<runId>` host fallback notice.
 */
export class RunOutcomeDelivery {
  private host: RunOutcomeHost | undefined;

  constructor(private readonly deps: RunOutcomeDeps) {}

  bind(host: RunOutcomeHost): void {
    this.host = host;
  }

  private resolveRun(target: AutomationOrigin): RecordedRun | undefined {
    if (target.run !== undefined) {
      const exact = this.deps.store.getRun(target.run);
      return exact?.scheduleId === target.ruleId ? exact : undefined;
    }
    const open = [
      ...this.deps.store.waiting(target.ruleId),
      ...this.deps.store.openRuns(target.ruleId),
    ];
    return open.at(-1);
  }

  noteRunTask(target: AutomationOrigin, taskId: string): void {
    const run = this.resolveRun(target);
    if (!run) return;
    this.deps.store.addRunTask(run.id, taskId);
  }

  noteRunCard(target: AutomationOrigin, cardId: string): void {
    const run = this.resolveRun(target);
    if (!run || cardId === missedRunCardId(run.id) || noticeAskId(cardId)) return;
    this.deps.store.addRunCard(run.id, cardId);
  }

  passRun(target: AutomationOrigin, reason: string): string {
    const run = this.resolveRun(target);
    if (!run) {
      // i18n-exempt: a refusal served to the first mate, never shown to a person
      throw new Error(`Automation run ${runSelector(target)} was not found in history.`);
    }
    const at = this.deps.now();
    if (
      run.delivery !== "waiting" &&
      run.delivery !== "working" &&
      run.delivery !== "retrying" &&
      run.delivery !== "unresolved"
    ) {
      // i18n-exempt: tool receipt served to the first mate
      throw new Error(`Automation run ${run.id} is already settled. Read its history instead.`);
    }
    const tasks = this.linkedTasksOf(run);
    if ([...tasks].some((taskId) => this.isTaskWorking(taskId, at))) {
      // i18n-exempt: refusal served to the first mate, never shown to a person
      throw new Error(
        `Automation run ${run.id} still has active linked work. Let it finish or offer a card.`,
      );
    }
    this.host?.withdrawNotice?.(missedRunCardId(run.id), "passed");
    this.deps.store.settle(run.id, {
      delivery: "handled",
      at,
      tasks: [...tasks],
      cards: this.offeredCardsOf(run, tasks),
      found: reason,
    });
    this.notifyIntegrationHandled(run, at);
    this.deps.retire();
    // i18n-exempt: tool receipt served to the first mate
    return `Automation run ${runSelector({ ...target, run: run.id })} marked handled: ${reason}`;
  }

  noteInboxRead(ids: readonly number[]): void {
    // Before inbox deletion, distinguish a consumed wake from a withdrawn one at boot.
    for (const id of ids) {
      const run = this.deps.store.runByInbox(id);
      if (run?.delivery !== "waiting" || isHeartbeatRule(this.deps.store.get(run.scheduleId)))
        continue;
      this.deps.store.markWorking(run.id, run.tasks);
    }
  }

  noteDecision(
    record: DecisionRecord,
    said?: string,
    options: { attributed?: boolean } = {},
  ): void {
    if (record.disposition.inbox !== "acked" || !record.served) return;
    const segments = [
      ...record.served.prompt.segments,
      ...record.served.steers.flatMap((steer) => steer.segments),
    ];
    const about = new Set(segments.flatMap((segment) => (segment.ref ? [segment.ref] : [])));
    const inboxIds = new Set(segments.flatMap((segment) => segment.inboxId ?? []));
    const runs = [...inboxIds].flatMap((inboxId) => {
      const run = this.deps.store.runByInbox(inboxId);
      return run &&
        (run.delivery === "waiting" || run.delivery === "working" || run.delivery === "retrying")
        ? [run]
        : [];
    });
    const touched = record.disposition.tasks.filter((task) => !about.has(task));
    const tasksOf = (run: RecordedRun): string[] =>
      touched.filter((task) => {
        const started = this.deps.startedBy?.(task);
        if (started?.run !== undefined)
          return started.ruleId === run.scheduleId && started.run === run.id;
        if (runs.length < 2 && !options.attributed) return true;
        return started?.ruleId === run.scheduleId && started.at >= record.startedAt;
      });
    const heartbeatFound = said?.trim();
    const evaluated = new Set<number>();
    for (const stale of runs) {
      const run = this.deps.store.getRun(stale.id);
      if (
        !run ||
        (run.delivery !== "waiting" && run.delivery !== "working" && run.delivery !== "retrying")
      ) {
        continue;
      }
      evaluated.add(run.id);
      const rule = this.deps.store.get(run.scheduleId);
      const turnTasks = options.attributed ? [] : tasksOf(run);
      const fallbackCards =
        !options.attributed && runs.length === 1 && run.cards.length === 0
          ? record.disposition.cards
          : [];
      for (const cardId of fallbackCards) this.deps.store.addRunCard(run.id, cardId);
      for (const taskId of turnTasks) this.deps.store.addRunTask(run.id, taskId);
      const fresh = this.deps.store.getRun(run.id) ?? run;
      if (isHeartbeatRule(rule)) {
        this.settleHandled(
          fresh,
          record.endedAt,
          [...new Set([...fresh.tasks, ...turnTasks])],
          fresh.cards,
          heartbeatFound,
        );
        continue;
      }
      this.evaluateRun(fresh, rule, record.endedAt, { turnJustEnded: true });
    }
    this.sweep(record.endedAt, evaluated);
    this.deps.retire();
  }

  /**
   * Refuses a crewmate's `finished` report once when `taskId` is the last
   * active linked task of an unsettled automation run with no card offered
   * since the run fired.
   */
  crewmateRunStep(taskId: string): boolean {
    const host = this.host;
    if (!host || host.observe) return false;
    const now = this.deps.now();
    for (const run of this.deps.store.openRuns()) {
      const rule = this.deps.store.get(run.scheduleId);
      if (isHeartbeatRule(rule)) continue;
      const linked = this.linkedTasksOf(run);
      if (!linked.has(taskId)) continue;
      if (this.offeredCardsOf(run, linked).length > 0) continue;
      if (host.tasks.capture.hasCrewmateRunAsked(taskId, run.id)) continue;
      const otherActive = [...linked].some(
        (otherId) => otherId !== taskId && this.isTaskWorking(otherId, now),
      );
      if (otherActive) continue;
      host.tasks.capture.markCrewmateRunAsked(taskId, run.id);
      return true;
    }
    return false;
  }

  recordOfferedCards(): void {
    const host = this.host;
    if (!host || host.observe) return;
    const now = this.deps.now();
    const runs = [...this.deps.store.openRuns()];
    for (const card of host.cards.values()) {
      const id = missedRunIdOf(card.id);
      const run = id === undefined ? undefined : this.deps.store.getRun(id);
      if (run?.delivery === "unresolved") runs.push(run);
    }
    for (const run of runs) {
      if (isHeartbeatRule(this.deps.store.get(run.scheduleId))) continue;
      const linked = this.linkedTasksOf(run);
      const offered = this.offeredCardsOf(run, linked);
      if (offered.length === 0) continue;
      host.withdrawNotice?.(missedRunCardId(run.id), "answered");
      this.settleHandled(run, now, [...linked], offered);
    }
  }

  sweep(now = this.deps.now(), skip?: ReadonlySet<number>): void {
    this.recordOfferedCards();
    for (const stale of this.deps.store.openRuns()) {
      if (skip?.has(stale.id)) continue;
      const run = this.deps.store.getRun(stale.id);
      if (!run || (run.delivery !== "working" && run.delivery !== "retrying")) continue;
      const rule = this.deps.store.get(run.scheduleId);
      if (isHeartbeatRule(rule)) continue;
      this.evaluateRun(run, rule, now, { turnJustEnded: false });
    }
    this.deps.retire();
  }

  reconcile(now = this.deps.now()): void {
    this.sweep(now);
  }

  /** Firstmate conversation purge: retries on the lane were wiped without notice. */
  lanePurged(now = this.deps.now()): void {
    for (const run of this.deps.store.openRuns()) {
      if (run.delivery !== "retrying") continue;
      const linked = this.linkedTasksOf(run);
      if ([...linked].some((taskId) => this.isTaskWorking(taskId, now))) {
        this.deps.store.markWorking(run.id, [...linked]);
        continue;
      }
      this.deps.store.settle(run.id, {
        delivery: "unresolved",
        at: now,
        tasks: [...linked],
        cards: run.cards,
      });
    }
  }

  private evaluateRun(
    run: RecordedRun,
    rule: ScheduleRecord | undefined,
    now: number,
    context: { turnJustEnded: boolean },
  ): void {
    const linked = this.linkedTasksOf(run);
    const offered = this.offeredCardsOf(run, linked);
    if (offered.length > 0) {
      this.host?.withdrawNotice?.(missedRunCardId(run.id), "answered");
      this.settleHandled(run, now, [...linked], offered);
      return;
    }
    const host = this.host;
    if (!host) {
      if (linked.size > 0) {
        this.deps.store.markWorking(run.id, [...linked]);
        return;
      }
      if (run.delivery === "retrying") {
        this.deps.store.settle(run.id, {
          delivery: "unresolved",
          at: now,
          tasks: [],
          cards: run.cards,
        });
        return;
      }
      const queued = this.deps.notify(runAnswerMissingWake(run, rule), "scheduled");
      const inboxId = typeof queued === "number" ? queued : null;
      this.deps.store.markRetrying(run.id, inboxId, []);
      return;
    }
    if (host.observe) return;
    if ([...linked].some((taskId) => this.isTaskWorking(taskId, now))) {
      if (run.delivery !== "retrying") {
        this.deps.store.markWorking(run.id, [...linked]);
      } else if (!this.hasPendingRetryWake(run)) {
        // Retry turn started/steered linked work: follow that work again, remembering retry was spent via inbox once.
        this.deps.store.markWorking(run.id, [...linked]);
      }
      return;
    }
    if (!context.turnJustEnded && this.hasPendingOriginalWake(run)) return;
    if (run.delivery === "retrying") {
      if (this.hasPendingRetryWake(run)) return;
      this.raiseAndSettleUnresolved(run, rule, linked, now);
      return;
    }
    const existingRetry = this.findRetryRow(run.id);
    if (existingRetry) {
      this.deps.store.markRetrying(run.id, existingRetry.id, [...linked]);
      return;
    }
    const queued = this.deps.notify(runAnswerMissingWake(run, rule), "scheduled");
    const inboxId = typeof queued === "number" ? queued : null;
    if (inboxId !== null) {
      this.deps.store.markRetrying(run.id, inboxId, [...linked]);
      return;
    }
    // `once` already consumed the one retry for this run earlier, and neither card nor running work remains.
    const stillPending = this.findRetryRow(run.id);
    if (stillPending) {
      this.deps.store.markRetrying(run.id, stillPending.id, [...linked]);
      return;
    }
    this.raiseAndSettleUnresolved(run, rule, linked, now);
  }

  private raiseAndSettleUnresolved(
    run: RecordedRun,
    rule: ScheduleRecord | undefined,
    linked: ReadonlySet<string>,
    now: number,
  ): void {
    const notice = missedRunNoticeCard(run, rule);
    this.host?.raiseNotice(notice);
    this.deps.store.settle(run.id, {
      delivery: "unresolved",
      at: now,
      tasks: [...linked],
      cards: [...new Set([...run.cards, notice.id])],
    });
  }

  private settleHandled(
    run: RecordedRun,
    at: number,
    tasks: readonly string[],
    cards: readonly string[],
    found?: string,
  ): void {
    this.deps.store.settle(run.id, {
      delivery: "handled",
      at,
      tasks,
      cards: cards.filter((id) => id !== missedRunCardId(run.id)),
      ...(found ? { found } : {}),
    });
    this.notifyIntegrationHandled(run, at);
  }

  private notifyIntegrationHandled(run: RecordedRun, at: number): void {
    const spec = this.deps.store.get(run.scheduleId)?.spec;
    const carried = (run.events ?? []).filter((event) => !event.screened);
    if (spec?.kind === "event" && carried.length > 0) {
      this.deps.handled?.(
        spec.integration,
        carried.map((event) => event.id),
        at,
      );
    }
  }

  private linkedTasksOf(run: RecordedRun): Set<string> {
    const host = this.host;
    if (!host) return new Set(run.tasks);
    const { tasks } = host;
    const found = new Set<string>([
      ...run.tasks,
      ...tasks.capture
        .tasksOfRun(run.scheduleId, run.id)
        .filter((id) => tasks.get(id)?.kind === "work"),
    ]);
    const queue = [...found];
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current || !tasks.get(current)) continue;
      for (const child of tasks.graph.children(current)) {
        if (
          !found.has(child.id) &&
          (child.createdAt >= run.firedAt || Boolean(child.shape?.program_part))
        ) {
          found.add(child.id);
          queue.push(child.id);
        }
      }
      for (const link of tasks.graph.linksFrom(current)) {
        if (!found.has(link.toId) && link.type === "replaced-by") {
          found.add(link.toId);
          queue.push(link.toId);
        }
      }
      for (const next of tasks.graph.continuations(current)) {
        if (!found.has(next.id) && next.at >= run.firedAt) {
          found.add(next.id);
          queue.push(next.id);
        }
      }
    }
    return found;
  }

  private offeredCardsOf(run: RecordedRun, linkedTasks: ReadonlySet<string>): string[] {
    const counts = (id: string) => missedRunIdOf(id) === undefined && !noticeAskId(id);
    const directIds = run.cards.filter(counts);
    const cards = this.host?.cards;
    if (!cards) return directIds;
    return [
      ...new Set(
        [
          ...directIds.flatMap((cardId) => cards.cardsOfferedSince({ cardId }, run.firedAt)),
          ...[...linkedTasks].flatMap((taskId) => cards.cardsOfferedSince({ taskId }, run.firedAt)),
        ].filter(counts),
      ),
    ];
  }

  private isTaskWorking(taskId: string, now: number): boolean {
    const host = this.host;
    if (!host) return false;
    if (this.hasFirstmateWakeForTask(taskId)) return true;
    const record = host.tasks.get(taskId);
    if (!record || TaskService.isClosed(record) || record.backlogSince != null) return false;
    if (host.isTaskRunning(taskId)) return true;
    if (host.inbox.pending(taskId, now, { limit: 1 }).length > 0) return true;
    if (record.status === "open" && record.startPolicy === "when-ready") {
      return !host.tasks.starts.crewStopOf(record);
    }
    return false;
  }

  private hasFirstmateWakeForTask(taskId: string): boolean {
    const host = this.host;
    if (!host) return false;
    return host.inbox.allFor(FIRSTMATE_RECIPIENT).some((row) => {
      if (row.ref === taskId) return true;
      const facts = row.facts;
      if (!facts) return false;
      if ("task" in facts && facts.task && typeof facts.task === "object" && "id" in facts.task) {
        return facts.task.id === taskId;
      }
      if (facts.kind === "requested-response") {
        return facts.taskId === taskId || facts.contributorTask === taskId;
      }
      return false;
    });
  }

  private hasPendingOriginalWake(run: RecordedRun): boolean {
    if (run.inboxId === null) return false;
    const row = this.host?.inbox.get(run.inboxId) ?? this.deps.inbox?.get(run.inboxId);
    return row !== undefined;
  }

  private findRetryRow(runId: number): InboxRow | undefined {
    return this.host?.inbox
      .allFor(FIRSTMATE_RECIPIENT)
      .find((row) => row.facts?.kind === "run-answer-missing" && row.facts.run === runId);
  }

  private hasPendingRetryWake(run: RecordedRun): boolean {
    if (this.findRetryRow(run.id)) return true;
    if (run.inboxId === null) return false;
    const row = this.host?.inbox.get(run.inboxId) ?? this.deps.inbox?.get(run.inboxId);
    return row !== undefined;
  }
}
