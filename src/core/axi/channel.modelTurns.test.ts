import type { ModelTurn } from "@shared/modelTurn";
import { decode } from "@toon-format/toon";
import { describe, expect, it } from "vitest";
import { channelFixture, shell } from "../../../tests/helpers/axiChannelFixture";
import { bundleAxiProcess } from "../../../tests/helpers/axiProcessBundle";
import { crewmateToolDelegate } from "../../../tests/helpers/crewmateToolDelegate";
import { deferred } from "../../../tests/helpers/deferred";
import { CREWMATE_TOOLS } from "../pi/crewmateTaskTools";
import { isBridgedAppTool } from "./appToolRegistry";
import { SHELL_CAP_ENV, SHELL_STARTED_ENV } from "./channel";

const { openChannel } = channelFixture(bundleAxiProcess);

// Intent: INA-150's goal, that an isolated task runner can use a model turn: its program reads each
// call's JSON, so a turn longer than its shell's limit never answers, or is answered by, another command.
describe("a model turn that outlasts its shell's limit", () => {
  const ASKED = [
    "turn",
    "--id",
    "arm-a-turn-1",
    "--model",
    "openai-codex/gpt-6.2-sol",
    "--prompt",
    "How many rows does the orders table hold?",
  ];
  const TURN: ModelTurn = {
    id: "arm-a-turn-1",
    state: "answered",
    model: "openai-codex/gpt-6.2-sol",
    effort: "medium",
    text: "SELECT COUNT(*) FROM orders;",
    stop: "end",
    usage: { input: 42, cacheRead: 0, cacheWrite: null, output: 9, reasoning: 0 },
    requests: 1,
    reason: null,
  };
  const short = () => ({ [SHELL_CAP_ENV]: "900", [SHELL_STARTED_ENV]: String(Date.now()) });

  /** A task's shell whose model answers once `turn` resolves, beside a report that ends once `report` does. */
  async function taskShell() {
    const channel = await openChannel();
    const turn = deferred<ModelTurn>();
    const report = deferred<string>();
    const held = {
      ...crewmateToolDelegate(),
      onModelTurn: () => turn.promise,
      onReport: () => report.promise,
    };
    const tools = CREWMATE_TOOLS.flatMap((tool) =>
      isBridgedAppTool(tool.name) ? (tool.bind(held) ?? []) : [],
    );
    const granted = channel.grantAppTools("task-a", tools);
    const run = (argv: string[], env: Record<string, string> = {}) =>
      shell(granted, argv, env, "infinitary-task-axi");
    return { run, turn, report };
  }

  it("answers running in JSON, leaves the next command its own answer, and gives its own when asked again", async () => {
    const { run, turn } = await taskShell();
    const first = await run(ASKED, short());
    expect(first.exitCode).toBe(0);
    expect(JSON.parse(first.stdout)).toEqual({
      ...TURN,
      state: "running",
      effort: null,
      text: null,
      stop: null,
      usage: null,
      requests: null,
    });
    turn.resolve(TURN);
    const between = await run(["progress", "--text", "Arm A is under way"]);
    expect(between.stdout).toContain("noted");
    expect(between.stdout).not.toContain("earlier");
    const again = await run(ASKED);
    expect(JSON.parse(again.stdout)).toEqual(TURN);
  });

  it("leaves an earlier command's late answer to the next command that is not a turn", async () => {
    const { run, turn, report } = await taskShell();
    const slow = await run(["report", "--text", "Arm A ended"], short());
    expect(decode(slow.stdout)).toMatchObject({ running: "report" });
    turn.resolve(TURN);
    expect(JSON.parse((await run(ASKED)).stdout)).toEqual(TURN);
    report.resolve("reported");
    expect(JSON.parse((await run(ASKED)).stdout)).toEqual(TURN);
    const look = await run([]);
    expect(look.stdout).toContain("earlier:");
    expect(look.stdout).toContain("reported");
  });
});
