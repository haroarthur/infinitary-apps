import { createHash } from "node:crypto";
import { join } from "node:path";
import type { CutOff } from "@shared/authFailure";
import type { FmUsage } from "@shared/events";
import { offeringKey, parseOfferingKey } from "@shared/modelSlots";
import {
  MODEL_TURN_EFFORTS,
  type ModelTurn,
  type ModelTurnInput,
  modelTurnSchema,
  runningTurn,
} from "@shared/modelTurn";
import { backendForProvider } from "@shared/providers";
import { z } from "zod";
import { holdsToOneRequest, runOneRequest } from "../pi/oneRequestTurn";
import { piReasoningCapabilities } from "../pi/reasoning";
import type { ModelRuntime } from "../pi/types";
import { AppendLog } from "../storage/appendLog";
import { LOCAL_MACHINE_ID, openingReasoning, type SessionFactory } from "./session";

/**
 * A crewmate's bounded model turns (docs/model-turns.md): one prompt to one
 * named model on an account this home already holds, sent once. Each turn is
 * kept by the id its task gave it, its `running` line written before the
 * request goes out, so an id asked again is answered from that record and is
 * never sent twice, whatever stopped in between.
 */

/**
 * How long one ask waits before it answers `running`. It is under the minute
 * a command process is given (`PROCESS_BOUND_MS`) and the five a crewmate's
 * request may go quiet for (`REQUEST_QUIET_MS`); the turn itself runs on.
 */
export const MODEL_TURN_WAIT_MS = 45_000;

type ModelRef = { provider: string; id: string };

export type ModelTurnsOptions = {
  /** The folder a task's turns are kept in (`crewmateTurnsDir`). */
  dirFor(taskId: string): string;
  /** Every signed-in model a name may bind, in use or not. */
  namedModels(): readonly ModelRef[];
  /** Whether the model sits at premium and the task has no ask for it. */
  premiumUnasked(taskId: string, model: ModelRef): boolean;
  /** The account a crewmate on the model would get, its writes kept apart (`AccountSelector.pickForSpawn`). */
  pickAccount(
    taskId: string,
    model: ModelRef,
  ): Promise<{ accountId?: string; record(): void; selected(): void }>;
  runtimeFor(accountId: string): Promise<ModelRuntime>;
  open: SessionFactory["open"];
  recordUsage(input: {
    taskId: string;
    accountId: string;
    model: ModelRef;
    usage: FmUsage;
    observed?: true;
  }): void;
  noteCutOff(accountId: string, cutOff: CutOff): void;
  waitMs?: number;
};

const keptSchema = z.object({ digest: z.string(), turn: modelTurnSchema });
type Kept = z.infer<typeof keptSchema>;

/** What makes two asks of one id the same turn. */
function digestOf({ model, effort, instructions, prompt }: ModelTurnInput): string {
  return createHash("sha256")
    .update(JSON.stringify([model, effort ?? null, instructions ?? null, prompt]))
    .digest("hex");
}

function refuse(words: string): never {
  // i18n-exempt: served to a crewmate in English
  throw new Error(`${words} Nothing was sent.`);
}

export class ModelTurns {
  /** The turns under way in this run of the app, by task and id. */
  private readonly running = new Map<string, { digest: string; turn: Promise<ModelTurn> }>();

  constructor(private readonly options: ModelTurnsOptions) {}

  /** The turn's answer, or `running` once the wait is over; it throws when the turn is refused. */
  async ask(taskId: string, input: ModelTurnInput): Promise<ModelTurn> {
    const key = `${taskId}/${input.id}`;
    const digest = digestOf(input);
    let held = this.running.get(key);
    if (!held) {
      held = { digest, turn: this.settle(taskId, input, digest) };
      this.running.set(key, held);
      const forget = () => this.running.delete(key);
      held.turn.then(forget, forget);
    }
    if (held.digest !== digest) this.refuseOther(input.id);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<ModelTurn>((resolve) => {
      timer = setTimeout(
        () => resolve(runningTurn(input)),
        this.options.waitMs ?? MODEL_TURN_WAIT_MS,
      );
    });
    try {
      return await Promise.race([held.turn, waited]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async settle(taskId: string, input: ModelTurnInput, digest: string): Promise<ModelTurn> {
    const log = new AppendLog(join(this.options.dirFor(taskId), `${input.id}.jsonl`));
    const kept = log.read((line) => keptSchema.safeParse(line).data).at(-1);
    if (kept) return this.fromRecord(kept, input.id, digest);
    const { accountId, model, runtime, level } = await this.bind(taskId, input);
    const sent: ModelTurn = { ...runningTurn(input), effort: level };
    await log.appendAway([{ digest, turn: sent } satisfies Kept]);
    const { burned, observed, cutOff, ...answer } = await runOneRequest(
      {
        open: this.options.open,
        runtime,
        accountId,
        machine: LOCAL_MACHINE_ID,
        owner: taskId,
        model,
        cwd: this.options.dirFor(taskId),
      },
      {
        prompt: input.prompt,
        ...(input.instructions ? { instructions: input.instructions } : {}),
        level,
      },
    );
    const by = { taskId, accountId, model };
    if (burned) this.options.recordUsage({ ...by, usage: burned });
    if (observed) this.options.recordUsage({ ...by, usage: observed, observed: true });
    if (cutOff) this.options.noteCutOff(accountId, cutOff);
    const turn: ModelTurn = { ...sent, ...answer, state: answer.reason ? "failed" : "answered" };
    // An answer the disk would not keep still reaches whoever waits for it; asked again, its id reads `unknown`.
    await log.appendAway([{ digest, turn } satisfies Kept]).catch(() => {});
    return turn;
  }

  /** A kept turn with no work under way here was cut off by the app's own stop. */
  private fromRecord(kept: Kept, id: string, digest: string): ModelTurn {
    if (kept.digest !== digest) this.refuseOther(id);
    return kept.turn.state === "running"
      ? { ...kept.turn, state: "unknown", reason: "interrupted" }
      : kept.turn;
  }

  private refuseOther(id: string): never {
    // i18n-exempt: served to a crewmate in English
    return refuse(
      `The id ${id} already names a turn with another model, effort, prompt or instructions: give this one its own id.`,
    );
  }

  private refuseUncounted(name: string): never {
    // i18n-exempt: served to a crewmate in English
    return refuse(`${name} is reached in a way that cannot be held to one counted request.`);
  }

  /** The account, its runtime and the model, or a refusal; no other model ever stands in. */
  private async bind(taskId: string, input: ModelTurnInput) {
    const model = parseOfferingKey(input.model);
    const name = offeringKey(model);
    // i18n-exempt: served to a crewmate in English
    if (!model.provider) refuse("Name the model as provider/model.");
    if (backendForProvider(model.provider) !== "pi")
      // i18n-exempt: served to a crewmate in English
      refuse(`${name} runs through its own program, which cannot be held to one request.`);
    if (!holdsToOneRequest(model)) this.refuseUncounted(name);
    const known = this.options
      .namedModels()
      .some((each) => each.provider === model.provider && each.id === model.id);
    // i18n-exempt: served to a crewmate in English
    if (!known) refuse(`No connected account serves ${name}.`);
    if (this.options.premiumUnasked(taskId, model))
      // i18n-exempt: served to a crewmate in English
      refuse(
        `${name} sits at premium, and this task has no premium ask: ask the first mate for one, or name another model.`,
      );
    const { accountId, record, selected } = await this.options.pickAccount(taskId, model);
    // i18n-exempt: served to a crewmate in English
    if (!accountId) return refuse(`No connected account serves ${name} for this task.`);
    const runtime = await this.options.runtimeFor(accountId).catch(() => undefined);
    const served = runtime?.getModel(model.provider, model.id);
    if (!runtime || !served)
      // i18n-exempt: served to a crewmate in English
      return refuse(`The account that serves ${name} could not be opened.`);
    if (!holdsToOneRequest(served)) this.refuseUncounted(name);
    const offered = piReasoningCapabilities(served)?.levels ?? [];
    if (input.effort && !offered.includes(input.effort))
      // i18n-exempt: served to a crewmate in English
      refuse(
        offered.length > 0
          ? `${name} offers the efforts ${offered.join(", ")}.`
          : `${name} offers no choice of effort.`,
      );
    const level =
      input.effort ??
      openingReasoning(MODEL_TURN_EFFORTS, offered, "medium", false)?.level ??
      ("off" as const);
    // After the last refusal, so a turn that never ran leaves no account decision and no selection mark.
    record();
    selected();
    return { accountId, model, runtime, level };
  }
}
