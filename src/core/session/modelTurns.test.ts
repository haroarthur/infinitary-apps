/**
 * INA-150: an isolated task runner asks one tool-free turn on a pinned
 * non-Claude model through the app's own account runtime and reads back text
 * and measured usage, with no credential exported and no hidden retry. The
 * real service runs a real Pi session over Pi's own ChatGPT adapter against a
 * loopback stand-in for the service, whose request log is what was sent.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseOfferingKey } from "@shared/modelSlots";
import type { ModelTurnInput } from "@shared/modelTurn";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type CodexAnswer,
  type CodexStandIn,
  codexStandInRuntime,
  startCodexStandIn,
} from "../../../tests/helpers/codexDialect";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { catalogRefreshesSettled } from "../pi/modelRuntime";
import { createPiSessionFactory } from "../pi/session";
import type { ModelRuntime } from "../pi/types";
import { ModelTurns, type ModelTurnsOptions } from "./modelTurns";

const PROVIDER = "fm-codex-standin";
const MODEL = { provider: PROVIDER, id: "gpt-6.1-sol" };
const ACCOUNT = "acct_7f3a91c2";
const TASK = "4addc102";

const ASKED: ModelTurnInput = {
  id: "arm-a-turn-1",
  model: `${PROVIDER}/${MODEL.id}`,
  instructions: "Answer with one SQL statement and nothing else.",
  prompt: "How many rows does the orders table hold?",
};
const BEDROCK = "amazon-bedrock/openai.gpt-oss-120b-1:0";
const CUSTOM = "fm-custom-0123456789abcdef/house-model";
const ANSWER: CodexAnswer = {
  text: "SELECT COUNT(*) FROM orders;",
  stop: "complete",
  cached: 12,
  reasoning: 3,
};

let root: string;
let service: CodexStandIn;
let runtime: ModelRuntime;
let answer: CodexAnswer;
let used: Parameters<ModelTurnsOptions["recordUsage"]>[0][];
/** What a turn wrote of its account pick. */
let picked: string[];

const pickOf = (accountId?: string) => async () => ({
  ...(accountId ? { accountId } : {}),
  record: () => void picked.push("decision"),
  selected: () => void picked.push("mark"),
});

beforeEach(async () => {
  root = scratchDir("infinitary-model-turns-");
  answer = ANSWER;
  used = [];
  picked = [];
  service = await startCodexStandIn(() => answer);
  runtime = await codexStandInRuntime(service.url, join(root, "store"), PROVIDER, MODEL.id);
});
afterEach(async () => {
  await service.close();
  await catalogRefreshesSettled();
});

/** The service as the app builds it; built again on the same folder, it is the app restarted. */
function turns(over: Partial<ModelTurnsOptions> = {}): ModelTurns {
  return new ModelTurns({
    dirFor: (taskId) => join(root, taskId, "turns"),
    namedModels: () => [MODEL, { provider: "anthropic-claude", id: "claude-opus-5-6" }],
    premiumUnasked: () => false,
    pickAccount: pickOf(ACCOUNT),
    runtimeFor: async () => runtime,
    open: createPiSessionFactory({ agentDir: join(root, "pi") }).open,
    recordUsage: (input) => used.push(input),
    noteCutOff: () => {},
    ...over,
  });
}

/** Every line the task's turns are kept in. */
function kept(): string {
  const dir = join(root, TASK, "turns");
  return readdirSync(dir)
    .map((name) => readFileSync(join(dir, name), "utf8"))
    .join("");
}

/** Resolves once the stand-in holds its first request. */
async function firstRequest(): Promise<void> {
  while (service.requests.length === 0) await new Promise((resolve) => setImmediate(resolve));
}

describe("one turn", () => {
  it("sends the given words alone in one request and answers with the text and the counts the service reported", async () => {
    const turn = await turns().ask(TASK, ASKED);

    expect([service.requests.length, service.sockets]).toEqual([1, 0]);
    const [request] = service.requests;
    const body = JSON.parse(request?.raw ?? "{}");
    expect(body.model).toBe("gpt-6.1-sol");
    expect(body.tools ?? []).toEqual([]);
    expect(body.instructions).toBeUndefined();
    expect(body.input).toEqual([
      { role: "system", content: ASKED.instructions },
      { role: "user", content: [{ type: "input_text", text: ASKED.prompt }] },
    ]);
    expect(turn).toEqual({
      id: "arm-a-turn-1",
      state: "answered",
      model: "fm-codex-standin/gpt-6.1-sol",
      effort: "off",
      text: "SELECT COUNT(*) FROM orders;",
      stop: "end",
      usage: {
        input: (request?.inputTokens ?? 0) - 12,
        cacheRead: 12,
        // The stand-in reports no cache writes: a count left out is never a zero.
        cacheWrite: null,
        output: 7,
        reasoning: 3,
      },
      requests: 1,
      reason: null,
    });
    expect(used.map(({ taskId, accountId, model }) => ({ taskId, accountId, model }))).toEqual([
      { taskId: TASK, accountId: ACCOUNT, model: MODEL },
    ]);
  });

  it("sends no instructions of its own when none are given", async () => {
    const { instructions: _, ...asked } = ASKED;
    await turns().ask(TASK, asked);
    const body = JSON.parse(service.requests[0]?.raw ?? "{}");
    expect(body.instructions).toBeUndefined();
    expect(body.input).toEqual([
      { role: "user", content: [{ type: "input_text", text: ASKED.prompt }] },
    ]);
  });

  it.each<{ when: string; answer: CodexAnswer; ends: object }>([
    {
      when: "a rate limit",
      answer: { refused: { status: 429, message: "The usage limit has been reached" } },
      ends: { state: "failed", reason: "limit", text: null, usage: null },
    },
    {
      when: "a server error",
      answer: { refused: { status: 503, message: "upstream connect error" } },
      ends: { state: "failed", reason: "provider", text: null, usage: null },
    },
    {
      when: "a refused sign-in",
      answer: { refused: { status: 401, message: "Your authentication token has expired" } },
      ends: { state: "failed", reason: "sign-in", text: null, usage: null },
    },
    {
      when: "a cut connection",
      answer: { cut: true },
      ends: { state: "failed", reason: "provider", text: null, usage: null },
    },
    {
      when: "a stop for length",
      answer: { text: "SELECT COUNT(", stop: "length", output: 4 },
      ends: { state: "answered", reason: null, text: "SELECT COUNT(", stop: "length" },
    },
    {
      when: "a call of a tool it was never given",
      answer: { call: { name: "bash", arguments: { command: "ls" } } },
      ends: { state: "failed", reason: "tool-call", text: null },
    },
  ])("ends after one request on $when", async ({ answer: given, ends }) => {
    answer = given;
    const turn = await turns().ask(TASK, ASKED);
    expect(turn).toMatchObject({ ...ends, requests: 1 });
    expect(service.requests).toHaveLength(1);
  });

  it("gives no account, token, folder or provider words away, in its answer or its record", async () => {
    answer = {
      refused: {
        status: 403,
        message: "acct-standin (captain@example.com) has no access to this model",
      },
    };
    const failed = await turns().ask(TASK, ASKED);
    answer = ANSWER;
    const answered = await turns().ask(TASK, { ...ASKED, id: "arm-a-turn-2" });
    const refused = await turns({ pickAccount: pickOf() })
      .ask(TASK, { ...ASKED, id: "arm-a-turn-3" })
      .catch(String);

    expect([failed.state, answered.state]).toEqual(["failed", "answered"]);
    const told = JSON.stringify([failed, answered, refused]) + kept();
    const token: string = JSON.parse(readFileSync(join(root, "store", "models.json"), "utf8"))
      .providers[PROVIDER].apiKey;
    for (const secret of [token, "acct-standin", "captain@example.com", ACCOUNT, root])
      expect(told).not.toContain(secret);
  });
});

describe("one id", () => {
  it("is waited for while it runs, and read back from its record once it ended and after a restart", async () => {
    const app = turns();
    const [first, second] = await Promise.all([app.ask(TASK, ASKED), app.ask(TASK, ASKED)]);
    expect(first.state).toBe("answered");
    expect(second).toEqual(first);
    expect(await app.ask(TASK, ASKED)).toEqual(first);
    expect(await turns().ask(TASK, ASKED)).toEqual(first);
    expect(service.requests).toHaveLength(1);
  });

  it("answers running once the wait is over, and its answer when asked again", async () => {
    let release = () => {};
    const opened = new Promise<void>((resolve) => {
      release = resolve;
    });
    const factory = createPiSessionFactory({ agentDir: join(root, "pi") });
    const app = turns({
      waitMs: 1,
      open: async (spec) => {
        await opened;
        return factory.open(spec);
      },
    });
    expect(await app.ask(TASK, ASKED)).toMatchObject({ state: "running", requests: null });
    release();
    let turn = await app.ask(TASK, ASKED);
    while (turn.state === "running") turn = await app.ask(TASK, ASKED);
    expect(turn).toMatchObject({ state: "answered", text: "SELECT COUNT(*) FROM orders;" });
    expect(service.requests).toHaveLength(1);
  });

  it("reads unknown, and is never sent again, when the app stopped after sending", async () => {
    answer = { silent: true };
    void turns().ask(TASK, ASKED);
    await firstRequest();
    answer = ANSWER;
    for (const _ of [1, 2])
      expect(await turns().ask(TASK, ASKED)).toMatchObject({
        state: "unknown",
        reason: "interrupted",
        text: null,
        requests: null,
      });
    expect(service.requests).toHaveLength(1);
  });

  it.each<[string, Partial<ModelTurnInput>]>([
    ["prompt", { prompt: "How many rows does the customers table hold?" }],
    ["instructions", { instructions: "Answer in words." }],
    ["model", { model: `${PROVIDER}/gpt-6.1-luna` }],
    ["effort", { effort: "low" }],
  ])("is refused with another %s, and nothing is sent", async (_what, over) => {
    await turns().ask(TASK, ASKED);
    await expect(turns().ask(TASK, { ...ASKED, ...over })).rejects.toThrow(
      "The id arm-a-turn-1 already names a turn",
    );
    expect(service.requests).toHaveLength(1);
  });

  it("names another turn in another task", async () => {
    await turns().ask(TASK, ASKED);
    await turns().ask("5b0e7d11", ASKED);
    expect(service.requests).toHaveLength(2);
  });
});

describe("a refusal before anything is sent", () => {
  it.each<[string, Partial<ModelTurnInput>, Partial<ModelTurnsOptions>, string]>([
    [
      "a Claude model",
      { model: "anthropic-claude/claude-opus-5-6" },
      {},
      "runs through its own program",
    ],
    ["a name with no provider", { model: "gpt-6.1-sol" }, {}, "Name the model as provider/model."],
    [
      "a model no account serves",
      { model: "openai-codex/gpt-6.1-sol" },
      {},
      "No connected account serves openai-codex/gpt-6.1-sol.",
    ],
    [
      "a premium model the task has no ask for",
      {},
      { premiumUnasked: () => true },
      "sits at premium",
    ],
    [
      "a connected Bedrock model",
      { model: BEDROCK },
      { namedModels: () => [parseOfferingKey(BEDROCK)] },
      "cannot be held to one counted request",
    ],
    [
      "a Bedrock model with no account connected",
      { model: BEDROCK },
      {},
      "cannot be held to one counted request",
    ],
    [
      "a connected custom connection's model",
      { model: CUSTOM },
      { namedModels: () => [parseOfferingKey(CUSTOM)] },
      "cannot be held to one counted request",
    ],
    ["no account for this task", {}, { pickAccount: pickOf() }, "for this task"],
    [
      "an account that does not open",
      {},
      { runtimeFor: () => Promise.reject(new Error("acct_7f3a91c2 is paused")) },
      "could not be opened",
    ],
    ["an effort the model does not offer", { effort: "high" }, {}, "offers no choice of effort"],
  ])(
    "names %s, picks no account, and the same id may be asked again",
    async (_what, over, options, words) => {
      const asked = { ...ASKED, ...over };
      await expect(turns(options).ask(TASK, asked)).rejects.toThrow(words);
      await expect(turns(options).ask(TASK, asked)).rejects.toThrow("Nothing was sent.");
      expect(service.requests).toEqual([]);
      expect(picked).toEqual([]);
      expect((await turns().ask(TASK, ASKED)).state).toBe("answered");
      expect(picked).toEqual(["decision", "mark"]);
    },
  );
});
