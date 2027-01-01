import { expect, test } from "@playwright/test";
import { modelTurnSchema } from "@shared/modelTurn";
import { madeUpToken } from "../helpers/codexDialect";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountAuth, seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { type LaunchedApp, launchApp } from "./launch";
import { MOCK_MODEL_ID, MOCK_PROVIDER_ID, mockModelsJson } from "./mockModels";
import { MOCK_USAGE, SPAWN_PROMPT_MARKER } from "./mockProvider";
import {
  isTaskRequest,
  providerMessages,
  requestToolNames,
  servedInstructions,
} from "./providerRequest";
import { seedQuotaFixture } from "./quotaFixtures";
import {
  ASKED_MODEL,
  MODEL_TURN_INSTRUCTIONS,
  MODEL_TURN_MARKER,
  MODEL_TURN_PROMPT,
  MODEL_TURN_TEXT,
  modelTurn,
  PREMIUM_MODEL,
  UNSERVED_MODEL,
} from "./scenarios/modelTurn";

/**
 * INA-150: a program in a crewmate's shell asks one tool-free turn on a pinned model through the
 * app's own account runtime. The command crosses Pi's own shell, the task command channel and the
 * home's ChatGPT sign-in to the stand-in provider, whose request log is what was sent, and its JSON
 * comes back to the shell.
 */

const TITLE = `count the orders ${MODEL_TURN_MARKER}`;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

const ACCOUNT = "acct_model_turn";

/** One ChatGPT sign-in, already connected, and its allowance, so nothing asks the provider for it. */
function seedChatGpt(userDataDir: string): string {
  const providerId = ASKED_MODEL.provider;
  seedAccountStore(userDataDir, providerId, ACCOUNT);
  seedAccountAuth(userDataDir, providerId, ACCOUNT, {
    [providerId]: {
      type: "oauth",
      access: madeUpToken(),
      refresh: "stand-in-refresh",
      expires: Date.now() + 30 * 24 * 3600 * 1000,
    },
  });
  seedAccountRegistry(userDataDir, [
    {
      id: ACCOUNT,
      providerId,
      kind: "subscription_oauth",
      label: "Personal",
      enabled: true,
      createdAt: Date.parse("2026-08-01T00:00:00Z"),
    },
  ]);
  return seedQuotaFixture(scratchDir("infinitary-model-turn-quota-"), {
    generatedAt: new Date().toISOString(),
    providers: [
      {
        provider: "codex",
        label: "Codex",
        accountId: ACCOUNT,
        accountLabel: "Personal",
        status: "ok",
        stale: false,
        windows: [{ id: "weekly", label: "weekly", percentRemaining: 62 }],
      },
    ],
  });
}

/** The launched app's own model beside ChatGPT's, both answered by the stand-in. */
function modelsJson(port: number): string {
  const config = JSON.parse(mockModelsJson(port));
  config.providers[ASKED_MODEL.provider] = { baseUrl: `http://127.0.0.1:${port}/v1` };
  return JSON.stringify(config);
}

test("a crewmate's shell asks a named model once and reads its answer as JSON", async () => {
  const userDataDir = scratchDir("infinitary-model-turn-");
  launched = await launchApp({
    userDataDir,
    withMockProvider: true,
    scenarios: [modelTurn],
    modelsJson,
    env: { INFINITARY_QUOTA_FIXTURE_DIR: seedChatGpt(userDataDir) },
  });
  const { page, mockProvider } = launched;
  await page.evaluate((model) => window.infinitary.settings.setFirstmateModel(model), {
    provider: MOCK_PROVIDER_ID,
    id: MOCK_MODEL_ID,
  });
  const input = page.getByRole("textbox", { name: "Task prompt" });
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.click();
  await input.fill(`${SPAWN_PROMPT_MARKER} ${TITLE}`);
  await input.press("Enter");

  const bodies = () => mockProvider?.requestBodies() ?? [];
  const shellAnswer = () =>
    bodies()
      .filter((body) => isTaskRequest(body, TITLE))
      .flatMap(providerMessages)
      .find((message) => message.role === "tool")?.text ?? "";
  await expect.poll(shellAnswer, { timeout: 60_000 }).not.toBe("");

  const answer = shellAnswer();
  const turns = answer
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => modelTurnSchema.parse(JSON.parse(line)));
  expect(turns, answer).toHaveLength(2);
  const [first, again] = turns;
  expect(first).toMatchObject({
    id: "arm-a-turn-1",
    state: "answered",
    model: `${ASKED_MODEL.provider}/${ASKED_MODEL.id}`,
    text: MODEL_TURN_TEXT,
    stop: "end",
    requests: 1,
    reason: null,
  });
  expect(first?.usage).toMatchObject({
    input: MOCK_USAGE.prompt_tokens,
    output: MOCK_USAGE.completion_tokens,
  });
  expect(again).toEqual(first);
  expect(answer).toContain(`${PREMIUM_MODEL} sits at premium, and this task has no premium ask`);
  expect(answer).toContain(
    `No connected account serves ${UNSERVED_MODEL} for this task. Nothing was sent.`,
  );

  const sent = bodies().filter(
    (body) => body.includes(MODEL_TURN_PROMPT) && !isTaskRequest(body, TITLE),
  );
  expect(sent).toHaveLength(1);
  const [request] = sent;
  if (!request) throw new Error("the turn sent nothing");
  expect(JSON.parse(request).model).toBe(ASKED_MODEL.id);
  expect(servedInstructions(request).trim()).toBe(MODEL_TURN_INSTRUCTIONS);
  expect(requestToolNames(request)).toEqual([]);
  expect(providerMessages(request)).toEqual([{ role: "user", text: MODEL_TURN_PROMPT }]);
});
