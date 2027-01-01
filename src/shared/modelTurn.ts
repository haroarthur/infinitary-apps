import { z } from "zod";

/**
 * One bounded model turn a crewmate asks through the app's own accounts
 * (`infinitary-task-axi turn`, docs/model-turns.md): what it gives, and the
 * one JSON answer it reads.
 */

/** The turn's own id, which names its kept record's file. */
export const MODEL_TURN_ID = "^[a-z0-9][a-z0-9-]{0,63}$";

export const MODEL_TURN_EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;

export const modelTurnInputSchema = z.object({
  id: z.string().regex(new RegExp(MODEL_TURN_ID)),
  /** The one model that may answer, as provider/model. */
  model: z.string().min(1),
  prompt: z.string().min(1),
  instructions: z.string().min(1).optional(),
  effort: z.enum(MODEL_TURN_EFFORTS).optional(),
});
export type ModelTurnInput = z.infer<typeof modelTurnInputSchema>;

/** Why a turn gave no answer, in the app's own words: the provider's prose can name the account. */
export const MODEL_TURN_FAILURES = [
  "limit",
  "sign-in",
  "too-long",
  "tool-call",
  "timeout",
  "interrupted",
  "provider",
] as const;
export type ModelTurnFailure = (typeof MODEL_TURN_FAILURES)[number];

const count = z.number().int().nonnegative().nullable();

/** Tokens the provider reported for the request; a count it left out is null, never zero. */
export const modelTurnUsageSchema = z.object({
  /** Prompt tokens read fresh, without the cached ones. */
  input: count,
  cacheRead: count,
  cacheWrite: count,
  /** Every token written, `reasoning` among them. */
  output: count,
  reasoning: count,
});
export type ModelTurnUsage = z.infer<typeof modelTurnUsageSchema>;

export const modelTurnSchema = z.object({
  id: z.string(),
  /**
   * `running`: no answer yet, and the same id asked again waits for it.
   * `unknown`: the app stopped after the request may have gone out, so
   * whether the model answered is lost; it is never sent again.
   */
  state: z.enum(["running", "answered", "failed", "unknown"]),
  model: z.string(),
  /** The effort the request was sent at; null while that is not settled. */
  effort: z.string().nullable(),
  text: z.string().nullable(),
  stop: z.enum(["end", "length"]).nullable(),
  usage: modelTurnUsageSchema.nullable(),
  /** How many requests went to the provider: never more than one. */
  requests: z.number().int().min(0).max(1).nullable(),
  reason: z.enum(MODEL_TURN_FAILURES).nullable(),
});
export type ModelTurn = z.infer<typeof modelTurnSchema>;

/** The answer to a turn that has none yet. */
export function runningTurn(input: Pick<ModelTurnInput, "id" | "model" | "effort">): ModelTurn {
  return {
    id: input.id,
    state: "running",
    model: input.model,
    effort: input.effort ?? null,
    text: null,
    stop: null,
    usage: null,
    requests: null,
    reason: null,
  };
}
