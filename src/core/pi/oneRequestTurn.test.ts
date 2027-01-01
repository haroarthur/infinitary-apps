/**
 * INA-150 asks one turn with no hidden retry. Each of Pi's adapters owns its
 * own way of sending again, so every protocol a turn may use runs its real
 * adapter here against a loopback service that fails as an overloaded one
 * does, which each of them would otherwise ask again.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { LOCAL_MACHINE_ID } from "../session/session";
import { catalogRefreshesSettled, createModelRuntime } from "./modelRuntime";
import { holdsToOneRequest, type OneRequestOutcome, runOneRequest } from "./oneRequestTurn";
import { createPiSessionFactory } from "./session";

const MODEL = { provider: "fm-standin", id: "standin-large" };

let server: Server;
let asked: string[];
/** The service takes a request and never answers it. */
let silent: boolean;
beforeEach(async () => {
  asked = [];
  silent = false;
  server = createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      // The catalog's own reads are not the turn's.
      if (req.method === "POST") asked.push(req.url ?? "");
      if (silent) return;
      res.writeHead(503, { "content-type": "application/json", "retry-after": "0" });
      res.end(JSON.stringify({ error: { message: "The model is overloaded.", code: 503 } }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
});
afterEach(async () => {
  await catalogRefreshesSettled();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
});

/** One turn on a model served over `api` by the stand-in. */
async function turnOver(api: string, timeoutMs?: number): Promise<OneRequestOutcome> {
  const root = scratchDir("infinitary-one-request-");
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const store = join(root, "store");
  mkdirSync(store);
  writeFileSync(
    join(store, "models.json"),
    JSON.stringify({
      providers: {
        [MODEL.provider]: {
          name: "Stand-in",
          baseUrl: url,
          api,
          apiKey: "made-up-key",
          models: [
            {
              id: MODEL.id,
              name: MODEL.id,
              input: ["text"],
              reasoning: false,
              contextWindow: 200_000,
              maxTokens: 8_000,
              cost: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 },
            },
          ],
        },
      },
    }),
  );
  const runtime = await createModelRuntime({
    authPath: join(store, "auth.json"),
    modelsPath: join(store, "models.json"),
    catalogBaseUrl: url,
  });
  return runOneRequest(
    {
      open: createPiSessionFactory({ agentDir: join(root, "pi") }).open,
      runtime,
      machine: LOCAL_MACHINE_ID,
      owner: "4addc102",
      model: MODEL,
      cwd: root,
    },
    { prompt: "How many rows does the orders table hold?", level: "off" },
    timeoutMs,
  );
}

describe("a turn's one request", () => {
  it.each([
    "openai-completions",
    "openai-responses",
    "azure-openai-responses",
    "anthropic-messages",
    "mistral-conversations",
    "google-generative-ai",
    "google-vertex",
    "pi-messages",
  ])("is sent once over %s when the service is overloaded", async (api) => {
    expect(holdsToOneRequest({ ...MODEL, api })).toBe(true);
    const end = await turnOver(api);
    expect(asked).toHaveLength(1);
    expect(end).toMatchObject({ reason: "provider", requests: 1, text: null, usage: null });
  });

  it("ends at its time when the service never answers", async () => {
    silent = true;
    expect(await turnOver("openai-responses", 500)).toMatchObject({
      reason: "timeout",
      text: null,
      usage: null,
    });
  });

  it("is refused to a model whose requests it cannot count", () => {
    expect(holdsToOneRequest({ ...MODEL, api: "bedrock-converse-stream" })).toBe(false);
    expect(
      holdsToOneRequest({ provider: "fm-custom-0123456789abcdef", api: "openai-completions" }),
    ).toBe(false);
    expect(holdsToOneRequest({ ...MODEL, api: "a-protocol-added-later" })).toBe(false);
    for (const provider of ["amazon-bedrock", "fm-custom-0123456789abcdef"])
      expect(holdsToOneRequest({ provider })).toBe(false);
  });
});
