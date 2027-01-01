import { MOCK_MODEL_ID, MOCK_PROVIDER_ID } from "../mockModels";
import type { Scenario } from "../mockProvider";
import { requestToolNames } from "../providerRequest";
import { starterFor } from "../starters";

/**
 * A crewmate whose shell asks one bounded model turn (docs/model-turns.md): a commission whose
 * title carries this phrase runs the turn, the same turn again, and a turn on each model that is
 * refused, in one line of its own shell, and ends once their answers come back. The turn's own
 * request, the only one with no tools, is answered as its model.
 */
export const MODEL_TURN_MARKER = "by asking a model once";
export const MODEL_TURN_INSTRUCTIONS = "Answer with one SQL statement and nothing else.";
export const MODEL_TURN_PROMPT = "How many rows does the orders table hold?";
export const MODEL_TURN_TEXT = "SELECT COUNT(*) FROM orders;";
/** The model asked, on the ChatGPT sign-in the journey seeds. */
export const ASKED_MODEL = {
  provider: "openai-codex",
  id: starterFor("openai-codex", "high"),
};
/** That sign-in's model at premium, which the task has no ask for. */
export const PREMIUM_MODEL = `openai-codex/${starterFor("openai-codex", "premium")}`;
/** The launched app's own model, which has no account behind it. */
export const UNSERVED_MODEL = `${MOCK_PROVIDER_ID}/${MOCK_MODEL_ID}`;

const turn = (id: string, model: string) =>
  `infinitary-task-axi turn --id ${id} --model ${model} --instructions '${MODEL_TURN_INSTRUCTIONS}' --prompt '${MODEL_TURN_PROMPT}'`;

const LINES = [
  turn("arm-a-turn-1", `${ASKED_MODEL.provider}/${ASKED_MODEL.id}`),
  turn("arm-a-turn-1", `${ASKED_MODEL.provider}/${ASKED_MODEL.id}`),
  turn("arm-a-turn-2", PREMIUM_MODEL),
  turn("arm-a-turn-3", UNSERVED_MODEL),
];

export const modelTurn: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream, hasToolResults }) => {
    if (isFirstmate || !wantsStream) return undefined;
    if (body.includes(MODEL_TURN_PROMPT) && requestToolNames(body).length === 0)
      return { text: MODEL_TURN_TEXT };
    if (!body.includes(MODEL_TURN_MARKER)) return undefined;
    if (hasToolResults) return { text: "done" };
    return { calls: [{ name: "bash", args: { command: LINES.join("; ") } }] };
  };
