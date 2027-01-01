import { MODEL_TURN_EFFORTS, MODEL_TURN_ID, type ModelTurn, runningTurn } from "@shared/modelTurn";
import { type Static, Type } from "typebox";
import { crewmateTool, stringEnum } from "../session/tools";

/**
 * `model_turn`: one tool-free turn on a named model through the app's own
 * accounts, sent once, for a program a crewmate runs (docs/model-turns.md).
 * It is served as a command, `infinitary-task-axi turn`, whose answer is one
 * line of JSON that program reads.
 */

export const MODEL_TURN_TOOL_NAME = "model_turn";

const DESCRIPTION =
  // i18n-exempt: served to agents in English
  [
    "Send one prompt to one named model through the app's own sign-ins and read its answer as one line of JSON.",
    "Call it from a program that needs a model's answer, such as an evaluation, and never look for a provider's key or sign-in for it.",
    "It sends one request with no tools and no retry, holds only the instructions and prompt you give, and never answers from another model.",
    "state is answered, failed (reason says why), running (no answer yet: run the same call again) or unknown (the app stopped after sending; it is never sent again).",
    "The same id always reads back the same turn, so a new attempt needs a new id. A count in usage the provider left out is null.",
  ].join(" ");

const PARAMETERS = Type.Object({
  id: Type.String({
    pattern: MODEL_TURN_ID,
    examples: ["arm-a-turn-1"],
    // i18n-exempt: served to agents in English
    description:
      "The turn's own id, in lowercase letters, digits and dashes, at most 64: asked again with the same words it never sends twice.",
  }),
  model: Type.String({
    minLength: 1,
    examples: ["openai-codex/gpt-6.2-sol"],
    // i18n-exempt: served to agents in English
    description:
      "The one model that may answer, as provider/model, such as openai-codex/gpt-6.2-sol. Claude, Antigravity and a custom connection's models are refused.",
  }),
  prompt: Type.String({
    minLength: 1,
    // i18n-exempt: served to agents in English
    description: "The whole prompt: the model sees nothing of your conversation or files.",
  }),
  instructions: Type.Optional(
    Type.String({
      minLength: 1,
      // i18n-exempt: served to agents in English
      description: "The system instructions; none are sent when left out.",
    }),
  ),
  effort: Type.Optional(
    stringEnum(MODEL_TURN_EFFORTS, {
      // i18n-exempt: served to agents in English
      description:
        "The reasoning effort, refused when the model does not offer it. Left out, medium or the nearest below it; the answer names the one used.",
    }),
  ),
});

/** Resolves with the turn's `running` answer once the caller's time is up. */
function outOfTime(
  params: Static<typeof PARAMETERS>,
  signal: AbortSignal | undefined,
): Promise<ModelTurn> {
  return new Promise((resolve) => {
    const running = () => resolve(runningTurn(params));
    if (signal?.aborted) running();
    signal?.addEventListener("abort", running, { once: true });
  });
}

export const MODEL_TURN_TOOL = crewmateTool({
  name: MODEL_TURN_TOOL_NAME,
  // i18n-exempt: a tool label served to agents
  label: "Ask a model once",
  description: DESCRIPTION,
  parameters: PARAMETERS,
  bind: ({ onModelTurn }) =>
    onModelTurn &&
    // The home is never told of the signal: the turn runs on, and its id reads it back.
    (async (params: Static<typeof PARAMETERS>, signal) => ({
      text: JSON.stringify(await Promise.race([onModelTurn(params), outOfTime(params, signal)])),
    })),
});
