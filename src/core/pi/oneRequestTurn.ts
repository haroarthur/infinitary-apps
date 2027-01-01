import type { AssistantMessage } from "@earendil-works/pi-ai";
import { type CutOff, isAuthFailureMessage } from "@shared/authFailure";
import { isCustomApiProvider } from "@shared/customApi";
import type { FmUsage } from "@shared/events";
import type { ModelTurn, ModelTurnFailure, ModelTurnUsage } from "@shared/modelTurn";
import { BEDROCK_PROVIDER_ID } from "@shared/providers";
import type { ThinkingLevel } from "../session/session";
import {
  type HostedToolSession,
  hostedToolSpec,
  runHostedTool,
  streamingThrough,
} from "./hostedToolSession";
import type { ModelRuntime } from "./types";
import { readsCounts, reportedCountsOf, type UsageCount } from "./usagePresence";

/**
 * One prompt answered by one request to the provider, with no tools and no
 * retry (docs/model-turns.md). Pi sends again in four places: its session's
 * retry, each adapter's own, the ChatGPT adapter's move from its WebSocket to
 * plain HTTP, and the agent loop after a tool call. Each is turned off, and
 * the request goes out through a `fetch` that refuses a second, so one Pi
 * adds later is stopped at the wire.
 */

/** One turn's wall clock: the longest a model at its highest effort is given to answer. */
export const ONE_REQUEST_TIMEOUT_MS = 10 * 60_000;

/**
 * Whether a model's requests go through the `fetch` Pi is handed and their
 * raw token counts are read, which the count of one and the measured usage
 * rest on. Bedrock's adapter sends through the AWS client, and a custom
 * connection through its own pinned transport. The `api` is known only once
 * an account's runtime is open, so a model named without one is judged by
 * its provider alone.
 */
export function holdsToOneRequest(model: { provider: string; api?: string }): boolean {
  if (model.provider === BEDROCK_PROVIDER_ID || isCustomApiProvider(model.provider)) return false;
  return (
    model.api === undefined || (readsCounts(model.api) && model.api !== "bedrock-converse-stream")
  );
}

export type OneRequestPrompt = {
  prompt: string;
  instructions?: string;
  level: ThinkingLevel | "off";
};

export type OneRequestOutcome = Pick<
  ModelTurn,
  "text" | "stop" | "usage" | "requests" | "reason"
> & {
  /** What the usage ledger keeps of the request. */
  burned?: FmUsage;
  /** A request no accounting reader had a record for (`observed` on turn_end). */
  observed?: FmUsage;
  /** A typed cut-off the provider gave the account. */
  cutOff?: CutOff;
};

class OneRequest {
  requests: 0 | 1 = 0;
  status: number | undefined;
  reply: AssistantMessage | undefined;
  readonly replies: Promise<unknown>[] = [];

  /** `runtime`, its one request holding the prompt and instructions alone. */
  runtime(runtime: ModelRuntime, asked: OneRequestPrompt): ModelRuntime {
    return streamingThrough(runtime, (model, _context, options) => {
      // The agent loop asks again after a tool call; its first reply is the turn.
      if (this.replies.length > 0) throw new Error("This turn's one request was already sent.");
      const source = runtime.streamSimple(
        model,
        {
          // Pi's own context adds a working folder to the instructions.
          ...(asked.instructions ? { systemPrompt: asked.instructions } : {}),
          messages: [{ role: "user", content: asked.prompt, timestamp: Date.now() }],
        },
        {
          ...options,
          maxRetries: 0,
          transport: "sse",
          fetch: this.sendOnce(options?.fetch ?? fetch),
        },
      );
      this.replies.push(
        source.result().then(
          (message) => {
            this.reply = message;
          },
          () => {},
        ),
      );
      return source;
    });
  }

  private sendOnce(send: typeof fetch): typeof fetch {
    return async (input, init) => {
      if (this.requests > 0) throw new Error("This turn's one request was already sent.");
      this.requests = 1;
      const response = await send(input, init);
      this.status = response.status;
      return response;
    };
  }
}

/** The counts the provider reported for this reply, or null when it reported none. */
function measuredUsage(reply: AssistantMessage | undefined): ModelTurnUsage | null {
  const present = reportedCountsOf(reply)?.present;
  if (!reply || !present?.size) return null;
  const count = (key: Exclude<UsageCount, "totalTokens">) =>
    present.has(key) ? (reply.usage[key] ?? null) : null;
  return {
    input: count("input"),
    cacheRead: count("cacheRead"),
    cacheWrite: count("cacheWrite"),
    output: count("output"),
    reasoning: count("reasoning"),
  };
}

/** Asks the one request and waits for its end; never throws. */
export async function runOneRequest(
  input: HostedToolSession,
  asked: OneRequestPrompt,
  timeoutMs = ONE_REQUEST_TIMEOUT_MS,
): Promise<OneRequestOutcome> {
  const one = new OneRequest();
  const spec = hostedToolSpec(input, one.runtime(input.runtime, asked), asked.instructions ?? "");
  let burned: FmUsage | undefined;
  let observed: FmUsage | undefined;
  let cutOff: CutOff | undefined;
  let tooLong = false;
  const end = await runHostedTool(
    {
      ...spec,
      thinking: { level: asked.level },
      bounds: { request: { maxModelTurns: 1, retries: 0 } },
    },
    input.open,
    one,
    { text: asked.prompt },
    timeoutMs,
    undefined,
    (event) => {
      if (event.type === "turn_end") {
        burned ??= event.usage;
        observed ??= event.observed;
      }
      if (event.type === "turn_failed") {
        cutOff ??= event.cutOff;
        tooLong ||= event.contextOverflow === true;
      }
    },
  );
  const reply = one.reply;
  const told = {
    usage: measuredUsage(reply),
    requests: one.requests,
    ...(burned ? { burned } : {}),
    ...(observed ? { observed } : {}),
    ...(cutOff ? { cutOff } : {}),
  };
  const failed = (reason: ModelTurnFailure): OneRequestOutcome => ({
    ...told,
    text: null,
    stop: null,
    reason,
  });
  if ("stopped" in end) return failed("timeout");
  if (reply?.stopReason === "toolUse") return failed("tool-call");
  if (reply?.stopReason === "stop" || reply?.stopReason === "length") {
    return {
      ...told,
      text: reply.content.map((part) => (part.type === "text" ? part.text : "")).join(""),
      stop: reply.stopReason === "stop" ? "end" : "length",
      reason: null,
    };
  }
  if (tooLong) return failed("too-long");
  if (one.status === 429 || cutOff?.class === "no_headroom") return failed("limit");
  const words = "error" in end ? end.error : "";
  if (one.status === 401 || one.status === 403 || cutOff || isAuthFailureMessage(words))
    return failed("sign-in");
  return failed("provider");
}
