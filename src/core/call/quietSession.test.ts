import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RESTYLE_ANSWER_CUE,
  RESTYLE_REPEAT_CUE,
  RESTYLE_SILENT_CUE,
} from "../prompts/liveVoiceCall";
import { type OpenVoice, openQuietVoice, type QuietTimes, type VoiceLimits } from "./quietSession";
import type { SpeechDetector } from "./speechDetector";
import type { Carry, VoiceEvents, VoiceSession } from "./voiceSession";

/**
 * The captain's ask (INF-14717, option B, for every voice): "when the user is
 * not talking at all, we pause the stream to avoid cost". A call's session
 * closes after a quiet stretch and reopens on speech or a result, carrying the
 * conversation, and moves to a new session before its provider's limit.
 *
 * The detector here hears speech in the pieces a test marks as speech, so
 * these tests read the layer's order of events; whether real speech is heard
 * is `speechDetector.test.ts`'s.
 */

const TIMES: QuietTimes = { quietMs: 5_000, moveLookMs: 3_000, moveByMs: 1_000, takeMs: 2_000 };
/** The layer reads its clock five times a second. */
const TICK = 200;

/** A piece of 100 ms of 16 kHz speech or room sound, carrying its number. */
function piece(n: number, speech: boolean): Buffer {
  const pcm = Buffer.alloc(3_200);
  pcm.writeInt16LE(n, 0);
  pcm.writeInt16LE(speech ? 1 : 0, 2);
  return pcm;
}

const detector: SpeechDetector = { hears: async (pcm) => pcm.readInt16LE(2) === 1 };

class FakeSession implements VoiceSession {
  readonly got: string[] = [];
  closed = false;
  late = false;
  openedAt = 0;
  closedAt = 0;
  constructor(
    readonly carry: Carry | undefined,
    readonly events: VoiceEvents,
  ) {}
  private take(what: string) {
    if (this.closed) this.late = true;
    this.got.push(what);
  }
  sendAudio(pcm: Buffer) {
    this.take(`audio ${pcm.readInt16LE(0)}`);
  }
  setCard(note: string | undefined) {
    this.take(`card ${note}`);
  }
  sendResult(id: string, result: string, speak: boolean) {
    this.take(`result ${id} ${result} ${speak}`);
  }
  sendText(text: string) {
    this.take(`text ${text}`);
  }
  tellEarlier(request: string, result: string, speak: boolean) {
    this.take(`earlier "${request}" ${result} ${speak}`);
  }
  close() {
    this.closed = true;
    this.closedAt = Date.now();
  }
}

type Harness = {
  session: VoiceSession;
  sessions: FakeSession[];
  /** Opens still waiting on the provider; `settle` lets the first through. */
  waiting: { settle(ok: boolean): void }[];
  heard: string[];
  /** Timestamps when the layer cut the voice's playback. */
  cuts: number[];
  /** Each speaking edge the layer sent, on as true. */
  spoke: boolean[];
  /** The person's words the call was told, each with its item and whether still being written out. */
  words: [string, string | undefined, "hearing" | "heard"][];
};

async function harness(
  options: {
    limits?: VoiceLimits;
    times?: QuietTimes;
    manual?: boolean;
    refuse?: (carry: Carry | undefined) => boolean;
    detector?: SpeechDetector;
  } = {},
): Promise<Harness> {
  const sessions: FakeSession[] = [];
  const waiting: Harness["waiting"] = [];
  const heard: string[] = [];
  const cuts: number[] = [];
  const spoke: boolean[] = [];
  const words: Harness["words"] = [];
  let first = true;
  const open: OpenVoice = (carry, events) =>
    new Promise((resolve, reject) => {
      const made = new FakeSession(carry, events);
      const settle = (ok: boolean) => {
        if (!ok || options.refuse?.(carry)) {
          reject(new Error("refused"));
          return;
        }
        made.openedAt = Date.now();
        sessions.push(made);
        resolve(made);
      };
      if (first || !options.manual) settle(true);
      else waiting.push({ settle });
      first = false;
    });
  const events: VoiceEvents = {
    audio: () => {},
    cut: () => cuts.push(Date.now()),
    heard: (text, item) => words.push([text, item, "heard"]),
    hearing: (text, item) => words.push([text, item, "hearing"]),
    said: () => {},
    work: () => {},
    usage: () => {},
    closed: (how) => heard.push(`closed ${how}`),
    speaking: (on) => spoke.push(on),
  };
  const session = await openQuietVoice({
    open,
    limits: options.limits ?? {},
    detector: options.detector ?? detector,
    events,
    times: options.times ?? TIMES,
  });
  return { session, sessions, waiting, heard, cuts, spoke, words };
}

const audioOf = (session: FakeSession | undefined) =>
  (session?.got ?? [])
    .filter((what) => what.startsWith("audio"))
    .map((what) => Number(what.slice(6)));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("a quiet call", () => {
  it("closes its session once nobody has spoken for the quiet stretch, and sends nothing while closed", async () => {
    const { session, sessions } = await harness();
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(TIMES.quietMs - TICK);
    expect(sessions[0]?.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(2 * TICK);
    expect(sessions[0]?.closed).toBe(true);
    for (let n = 2; n <= 4; n++) session.sendAudio(piece(n, false));
    await vi.advanceTimersByTimeAsync(TICK);
    expect(sessions).toHaveLength(1);
    expect(audioOf(sessions[0])).toEqual([1]);
    expect(sessions[0]?.late).toBe(false);
  });

  it("tells each run of speech once as it starts and once as it stops, also while its session is closed", async () => {
    // A call's turn opens at the captain's first sound (INF-15922, rule 2),
    // which a closed session's provider has not heard yet.
    const { session, sessions, spoke } = await harness();
    session.sendAudio(piece(1, true));
    session.sendAudio(piece(2, true));
    session.sendAudio(piece(3, false));
    session.sendAudio(piece(4, false));
    await vi.advanceTimersByTimeAsync(0);
    expect(spoke).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    expect(sessions[0]?.closed).toBe(true);
    session.sendAudio(piece(5, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(spoke).toEqual([true, false, true]);
    session.close();
  });

  it("tells speech for a piece its detector fails on", async () => {
    const { session, spoke } = await harness({
      detector: { hears: async () => Promise.reject(new Error("model failed")) },
    });
    session.sendAudio(piece(1, false));
    await vi.advanceTimersByTimeAsync(0);
    expect(spoke).toEqual([true]);
    session.close();
  });

  it("stays open while the voice speaks", async () => {
    const { session, sessions } = await harness();
    // Two seconds of the voice's 24 kHz speech, which plays on after it arrives.
    sessions[0]?.events.audio(Buffer.alloc(2 * 48_000));
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    expect(sessions[0]?.closed).toBe(false);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sessions[0]?.closed).toBe(true);
    session.close();
  });

  it("reopens on speech with the last half second first, then everything said while it opens, in order", async () => {
    const { session, sessions, waiting } = await harness({ manual: true });
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    for (let n = 1; n <= 10; n++) session.sendAudio(piece(n, false));
    session.sendAudio(piece(11, true));
    await vi.advanceTimersByTimeAsync(0);
    session.sendAudio(piece(12, true));
    session.sendAudio(piece(13, false));
    expect(waiting).toHaveLength(1);
    waiting[0]?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    session.sendAudio(piece(14, true));
    // Five pieces are half a second: the four before the first word, and the word's own.
    expect(audioOf(sessions[1])).toEqual([7, 8, 9, 10, 11, 12, 13, 14]);
  });

  it("opens the next session from what was said, the card in front and the provider's handle", async () => {
    const { session, sessions } = await harness({ limits: { resumeMs: 5_000 } });
    const first = sessions[0];
    first?.events.resumable?.("conv-1");
    first?.events.heard("What is on the board?");
    first?.events.said("Two cards ");
    first?.events.said("wait on you.");
    session.setCard('Title: "Release notes".');
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.setCard('Title: "Merge the fix".');
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.carry).toEqual({
      resume: "conv-1",
      card: 'Title: "Merge the fix".',
      said: [
        { role: "USER", text: "What is on the board?" },
        { role: "ASSISTANT", text: "Two cards wait on you." },
      ],
    });
  });

  it("keeps the person's turn before the voice's reply when the provider writes it out mid-reply", async () => {
    // A live GPT-Realtime call's order: the provider takes the turn, the voice
    // starts its reply, the person's transcript comes, the reply goes on; a
    // later turn the provider writes out nothing for is told as nothing.
    const { session, sessions } = await harness();
    const first = sessions[0];
    first?.events.taken?.("item_Ew8PWLM7fM7WirZqLEnFp");
    first?.events.said("On");
    first?.events.heard(
      "Please check whether the latest build on main passed.",
      "item_Ew8PWLM7fM7WirZqLEnFp",
    );
    first?.events.said(" it, I’ll check the latest build.");
    first?.events.taken?.("item_Ew8PZbdjj7ieBMxpBQtEr");
    first?.events.said("Still there?");
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.carry?.said).toEqual([
      { role: "USER", text: "Please check whether the latest build on main passed." },
      { role: "ASSISTANT", text: "On it, I’ll check the latest build." },
      { role: "ASSISTANT", text: "Still there?" },
    ]);
  });

  it("passes on the words the provider is still writing out, and tells the next session only the completed words", async () => {
    // Part call-interim-words of INF-15922's approved plan: interim words
    // reach the call's turns; what a new session is told stays what was said.
    const { session, sessions, words } = await harness();
    const first = sessions[0];
    first?.events.hearing?.("What is on", "item-1");
    first?.events.heard("What is on the board?", "item-1");
    first?.events.said("Two cards.");
    first?.events.hearing?.("Mm", "item-2");
    first?.events.heard("", "item-2");
    first?.events.said("Anything else?");
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(words).toEqual([
      ["What is on", "item-1", "hearing"],
      ["What is on the board?", "item-1", "heard"],
      ["Mm", "item-2", "hearing"],
      ["", "item-2", "heard"],
    ]);
    expect(sessions[1]?.carry?.said).toEqual([
      { role: "USER", text: "What is on the board?" },
      { role: "ASSISTANT", text: "Two cards. Anything else?" },
    ]);
  });

  it("tells the conversation again once the provider's handle has expired", async () => {
    const { session, sessions } = await harness({ limits: { resumeMs: 5_000 } });
    sessions[0]?.events.resumable?.("conv-1");
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK + 5_000);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.carry?.resume).toBeUndefined();
  });

  it("tells the conversation again when the provider refuses its handle", async () => {
    const { session, sessions } = await harness({
      limits: { resumeMs: 5_000 },
      refuse: (carry) => carry?.resume !== undefined,
    });
    sessions[0]?.events.resumable?.("conv-1");
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.resume).toBeUndefined();
    expect(audioOf(sessions[1])).toEqual([1]);
  });

  it("reopens for a result that comes while closed, and tells it in words to the session that did not ask", async () => {
    const { session, sessions } = await harness();
    sessions[0]?.events.work({ id: "call-1", request: "start the fix" });
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    expect(sessions[0]?.closed).toBe(true);
    session.sendResult("call-1", "I started the fix.", true);
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.got).toEqual(['earlier "start the fix" I started the fix. true']);
    sessions[1]?.events.work({ id: "call-2", request: "show it" });
    session.sendResult("call-2", "It is on screen.", true);
    expect(sessions[1]?.got.at(-1)).toBe("result call-2 It is on screen. true");
  });

  it("ends the call when the provider closes the session, and not when the call closed it", async () => {
    const quiet = await harness();
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    quiet.sessions[0]?.events.closed("provider-closed");
    expect(quiet.heard).toEqual([]);
    const dropped = await harness();
    dropped.sessions[0]?.events.closed("provider-closed");
    expect(dropped.heard).toEqual(["closed provider-closed"]);
  });

  it("ends the call when a session cannot reopen", async () => {
    const { session, waiting, heard } = await harness({ manual: true });
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    waiting[0]?.settle(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toEqual(["closed failed"]);
  });
});

describe("a session near its provider's limit", () => {
  const limits = { sessionMs: 10_000 };
  /** Keeps the person speaking every 100 ms for `ms`. */
  async function talk(session: VoiceSession, from: number, ms: number): Promise<number> {
    let n = from;
    for (let at = 0; at < ms; at += 100) {
      session.sendAudio(piece(n++, true));
      await vi.advanceTimersByTimeAsync(100);
    }
    return n;
  }

  it("moves to a new session in a quiet moment only once the voice answered the turn its provider took", async () => {
    // A turn ends here only when the provider takes it or the voice answers.
    const times = { ...TIMES, takeMs: 60_000 };
    const { session, sessions } = await harness({ limits, times });
    const n = await talk(session, 1, 6_000);
    await vi.advanceTimersByTimeAsync(600);
    sessions[0]?.events.taken?.();
    // From 7 s the look window is open, and a moment has passed.
    await vi.advanceTimersByTimeAsync(800);
    expect(sessions).toHaveLength(1);
    // 100 ms of the voice's 24 kHz answer, then a moment of quiet before 9 s.
    sessions[0]?.events.audio(Buffer.alloc(4_800));
    await vi.advanceTimersByTimeAsync(1_200 + TICK);
    expect(sessions[0]?.closed).toBe(true);
    expect(sessions).toHaveLength(2);
    session.sendAudio(piece(n, true));
    expect(audioOf(sessions[1])).toEqual([n]);
  });

  // The live proof on Grok Voice lost a turn this way: xAI keeps a turn only
  // once it hears the turn end, and the old session closed before that.
  it("moves whatever is being said once the limit is close, and the new session gets the whole turn", async () => {
    const { session, sessions } = await harness({ limits });
    const n = await talk(session, 1, 9_400);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
  });

  it("ends the words a session it leaves was still writing out: a turn it took keeps them, one it sends on goes", async () => {
    // INF-16755's review: the next session writes the resent turn out again
    // under its own item, so the old copy is withdrawn rather than drawn twice.
    const { session, sessions, words } = await harness({ limits });
    let n = await talk(session, 1, 5_000);
    sessions[0]?.events.taken?.("item-taken");
    sessions[0]?.events.hearing?.("Open the", "item-taken");
    n = await talk(session, n, 1_000);
    sessions[0]?.events.hearing?.("Show me the", "item-sent");
    await talk(session, n, 3_400);
    expect(sessions).toHaveLength(2);
    expect(words).toEqual([
      ["Open the", "item-taken", "hearing"],
      ["Show me the", "item-sent", "hearing"],
      ["Open the", "item-taken", "heard"],
      ["", "item-sent", "heard"],
    ]);
    expect(sessions[1]?.carry?.said).toEqual([{ role: "USER", text: "Open the" }]);
  });

  it("counts a turn as taken once nobody has spoken for the take stretch, for a provider that never says", async () => {
    const { session, sessions } = await harness({ limits });
    // From 7 s the look window is open; the turn counts as taken at 8 s.
    await talk(session, 1, 6_000);
    await vi.advanceTimersByTimeAsync(1_400);
    expect(sessions).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(800);
    expect(sessions[0]?.closed).toBe(true);
    expect(audioOf(sessions[1])).toEqual([]);
  });

  it("sends a new session none of a turn the voice already answered", async () => {
    const { session, sessions } = await harness({ limits });
    let n = await talk(session, 1, 8_000);
    await vi.advanceTimersByTimeAsync(600);
    sessions[0]?.events.audio(Buffer.alloc(4_800));
    const answered = n;
    n = await talk(session, n, 800);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])).toEqual(
      Array.from({ length: n - answered }, (_, i) => answered + i),
    );
  });

  it("moves at once when the provider says it will end the session", async () => {
    const { sessions } = await harness();
    sessions[0]?.events.ending?.();
    await vi.advanceTimersByTimeAsync(TICK);
    expect(sessions[0]?.closed).toBe(true);
    expect(sessions).toHaveLength(2);
  });
});

/**
 * A change in how the call sounds moves the call at once, resends an untaken
 * turn, and gives again what the old session owed.
 */
describe("a change in how the call sounds", () => {
  async function talk(session: VoiceSession, from: number, ms: number): Promise<number> {
    let n = from;
    for (let at = 0; at < ms; at += 100) {
      session.sendAudio(piece(n++, true));
      await vi.advanceTimersByTimeAsync(100);
    }
    return n;
  }

  it("moves an open session immediately in silence, carrying the conversation and speaking a short phrase", async () => {
    const { session, sessions } = await harness();
    sessions[0]?.events.heard("Hello");
    sessions[0]?.events.said("Hi there.");
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[0]?.closed).toBe(true);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.said).toEqual([
      { role: "USER", text: "Hello" },
      { role: "ASSISTANT", text: "Hi there." },
    ]);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
    expect(sessions[1]?.got).toContain(`text ${RESTYLE_SILENT_CUE}`);
    // One change moves the call once.
    await vi.advanceTimersByTimeAsync(2_000);
    expect(sessions).toHaveLength(2);
  });

  it("cuts the old voice, moves immediately while speaking, and asks the new session to repeat the answer", async () => {
    const { session, sessions, cuts } = await harness({ limits: { resumeMs: 60_000 } });
    sessions[0]?.events.resumable?.("conv-1");
    sessions[0]?.events.heard("What does a lighthouse do?");
    sessions[0]?.events.said("A lighthouse sends out a bright beam");
    // 8 seconds of 24 kHz audio still playing.
    sessions[0]?.events.audio(Buffer.alloc(8 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(cuts).toHaveLength(1);
    expect(sessions[0]?.closed).toBe(true);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.resume).toBeUndefined();
    expect(sessions[1]?.carry?.said).toEqual([
      { role: "USER", text: "What does a lighthouse do?" },
      { role: "ASSISTANT", text: "A lighthouse sends out a bright beam" },
    ]);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_REPEAT_CUE);
    expect(sessions[1]?.got).toContain(`text ${RESTYLE_REPEAT_CUE}`);
  });

  it("repeats a cut reply after a realtime taken turn without resending the question audio", async () => {
    const { session, sessions, cuts } = await harness();
    await talk(session, 1, 500);
    sessions[0]?.events.taken?.("item-rt");
    // Voice starts answering before the late transcript arrives.
    sessions[0]?.events.audio(Buffer.alloc(4 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(cuts).toHaveLength(1);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])).toEqual([]);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_REPEAT_CUE);
  });

  it("uses the short phrase when cutting a spoken acknowledgement after work is already under way", async () => {
    const { session, sessions, cuts } = await harness();
    sessions[0]?.events.work({ id: "call-1", request: "check status" });
    sessions[0]?.events.audio(Buffer.alloc(2 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(cuts).toHaveLength(1);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
  });

  it("keeps both a spoken result and an owed question or cut reply when a result arrives mid-turn", async () => {
    // Result arrives while a taken question is still unanswered, then voice changes on first audio.
    const q = await harness({ times: { ...TIMES, takeMs: 60_000 } });
    q.sessions[0]?.events.work({ id: "w1", request: "check build" });
    await talk(q.session, 1, 500);
    q.sessions[0]?.events.taken?.("item-q");
    q.sessions[0]?.events.heard("What is next?", "item-q");
    q.session.sendResult("w1", "Build is green.", true);
    q.session.restyle?.();
    q.sessions[0]?.events.audio(Buffer.alloc(4_800));
    await vi.advanceTimersByTimeAsync(0);
    expect(q.sessions).toHaveLength(2);
    expect(q.sessions[1]?.got).toContain('earlier "check build" Build is green. true');
    expect(q.sessions[1]?.carry?.speak).toBe(RESTYLE_ANSWER_CUE);

    // Result arrives while the voice is already speaking a reply, then voice changes.
    const r = await harness();
    r.sessions[0]?.events.work({ id: "w2", request: "check tests" });
    r.sessions[0]?.events.taken?.("item-r");
    r.sessions[0]?.events.audio(Buffer.alloc(4 * 48_000));
    r.session.sendResult("w2", "Tests passed.", true);
    // Late transcript of item-r must not clear the unspoken result.
    r.sessions[0]?.events.heard("Tell me more.", "item-r");
    r.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(r.sessions).toHaveLength(2);
    expect(r.sessions[1]?.got).toContain('earlier "check tests" Tests passed. true');
    expect(r.sessions[1]?.carry?.speak).toBe(RESTYLE_REPEAT_CUE);
  });

  it("re-sends a spoken first-mate result even before the voice begins speaking, and across a second voice change", async () => {
    const { session, sessions } = await harness();
    sessions[0]?.events.work({ id: "call-1", request: "check the build" });
    session.sendResult("call-1", "The build passed.", true);
    // Voice has not emitted audio yet; even after 2 s, the unspoken result must not be forgotten.
    await vi.advanceTimersByTimeAsync(2_000);
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(
      sessions[1]?.got.filter((g) => g === 'earlier "check the build" The build passed. true'),
    ).toHaveLength(1);
    // A second voice change before the new voice begins speaking passes the result on once.
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(3);
    expect(
      sessions[2]?.got.filter((g) => g === 'earlier "check the build" The build passed. true'),
    ).toHaveLength(1);
  });

  it("keeps a resent question's audio across a second voice change before and after it is taken", async () => {
    const times = { ...TIMES, takeMs: 60_000 };
    // Second change before the new session takes the resent audio.
    const beforeTaken = await harness({ times });
    const n1 = await talk(beforeTaken.session, 1, 500);
    beforeTaken.sessions[0]?.events.taken?.("item-a");
    beforeTaken.session.restyle?.();
    beforeTaken.sessions[0]?.events.cut();
    await vi.advanceTimersByTimeAsync(0);
    expect(beforeTaken.sessions).toHaveLength(2);
    expect(audioOf(beforeTaken.sessions[1])).toEqual(
      Array.from({ length: n1 - 1 }, (_, i) => i + 1),
    );
    beforeTaken.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(beforeTaken.sessions).toHaveLength(3);
    expect(audioOf(beforeTaken.sessions[2])).toEqual(
      Array.from({ length: n1 - 1 }, (_, i) => i + 1),
    );

    // Second change after the new session takes the resent audio (still with no transcript).
    const afterTaken = await harness({ times });
    const n2 = await talk(afterTaken.session, 1, 500);
    afterTaken.sessions[0]?.events.taken?.("item-b1");
    afterTaken.session.restyle?.();
    afterTaken.sessions[0]?.events.cut();
    await vi.advanceTimersByTimeAsync(0);
    expect(afterTaken.sessions).toHaveLength(2);
    afterTaken.sessions[1]?.events.taken?.("item-b2");
    afterTaken.session.restyle?.();
    afterTaken.sessions[1]?.events.cut();
    await vi.advanceTimersByTimeAsync(0);
    expect(afterTaken.sessions).toHaveLength(3);
    expect(audioOf(afterTaken.sessions[2])).toEqual(
      Array.from({ length: n2 - 1 }, (_, i) => i + 1),
    );
  });

  it("sends the short phrase again when changed a second time while the short phrase is playing", async () => {
    const { session, sessions, cuts } = await harness();
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
    // New session starts playing the short phrase.
    sessions[1]?.events.audio(Buffer.alloc(2 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(cuts).toHaveLength(1);
    expect(sessions).toHaveLength(3);
    expect(sessions[2]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
  });

  it("carries a repeated answer across a second voice change before the new voice speaks", async () => {
    const { session, sessions } = await harness();
    sessions[0]?.events.audio(Buffer.alloc(4 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_REPEAT_CUE);
    // Second change arrives before session 2 starts speaking.
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(3);
    expect(sessions[2]?.carry?.speak).toBe(RESTYLE_REPEAT_CUE);
  });

  it("does not resend a taken turn's audio when a tool call arrives before its transcript", async () => {
    const { session, sessions } = await harness();
    await talk(session, 1, 1_000);
    sessions[0]?.events.taken?.("item-late");
    sessions[0]?.events.work({ id: "call-late", request: "open settings" });
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])).toEqual([]);
  });

  it("skips the silent short-phrase cue when speech or a spoken result arrives while opening", async () => {
    const speechCase = await harness({ manual: true });
    speechCase.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    speechCase.session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    speechCase.waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(speechCase.sessions[1]?.got).not.toContain(`text ${RESTYLE_SILENT_CUE}`);

    const resultCase = await harness({ manual: true });
    resultCase.sessions[0]?.events.work({ id: "c1", request: "talk slower" });
    resultCase.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    resultCase.session.sendResult("c1", "Calls now talk slower.", true);
    resultCase.waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(resultCase.sessions[1]?.got).not.toContain(`text ${RESTYLE_SILENT_CUE}`);
    expect(resultCase.sessions[1]?.got).toContain(
      'earlier "talk slower" Calls now talk slower. true',
    );
  });

  it("retries a superseded speech reopen on failure before ending the call", async () => {
    const { session, sessions, waiting, heard } = await harness({ manual: true });
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    expect(waiting).toHaveLength(1);
    session.restyle?.();
    // Stale speech reopen resolves and is superseded by a restyle open that fails once transiently.
    waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(waiting).toHaveLength(1);
    waiting.shift()?.settle(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(heard).toEqual([]);
    expect(waiting).toHaveLength(1);
    waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toEqual([]);
    expect(sessions).toHaveLength(3);
  });

  it("moves immediately while the person is speaking and resends the whole untaken turn without a cue", async () => {
    const { session, sessions } = await harness();
    const n = await talk(session, 1, 2_000);
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[0]?.closed).toBe(true);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.speak).toBeUndefined();
    expect(audioOf(sessions[1])).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
  });

  it("keeps more than a minute of continuous speech when restyling mid-turn", async () => {
    const { session, sessions } = await harness();
    const n = await talk(session, 1, 90_000);
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])[0]).toBe(1);
    expect(audioOf(sessions[1])).toHaveLength(n - 1);
  });

  it("does not resend a turn that already produced a work call on a provider without taken", async () => {
    const { session, sessions } = await harness();
    await talk(session, 1, 1_000);
    await vi.advanceTimersByTimeAsync(600);
    sessions[0]?.events.work({ id: "call-1", request: "talk slower from now on" });
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(audioOf(sessions[1])).toEqual([]);
  });

  it("waits only for the first work call, audio, or provider cut when a turn was already taken", async () => {
    const times = { ...TIMES, takeMs: 60_000 };
    const workCase = await harness({ times });
    await talk(workCase.session, 1, 500);
    workCase.sessions[0]?.events.taken?.("item-1");
    workCase.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    // Committed turn has not been answered or delegated yet.
    expect(workCase.sessions).toHaveLength(1);
    workCase.sessions[0]?.events.work({ id: "call-1", request: "check status" });
    await vi.advanceTimersByTimeAsync(0);
    expect(workCase.sessions[0]?.closed).toBe(true);
    expect(workCase.sessions).toHaveLength(2);
    expect(audioOf(workCase.sessions[1])).toEqual([]);
    workCase.session.sendResult("call-1", "All green.", true);
    expect(workCase.sessions[1]?.got).toContain('earlier "check status" All green. true');

    const audioCase = await harness({ times, limits: { resumeMs: 60_000 } });
    audioCase.sessions[0]?.events.resumable?.("conv-q");
    await talk(audioCase.session, 1, 500);
    audioCase.sessions[0]?.events.taken?.("item-2");
    audioCase.sessions[0]?.events.heard("What is the status?", "item-2");
    audioCase.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(audioCase.sessions).toHaveLength(1);
    // First audio chunk triggers immediate cut, switch, and answer cue (no answer was heard yet).
    audioCase.sessions[0]?.events.audio(Buffer.alloc(4_800));
    await vi.advanceTimersByTimeAsync(0);
    expect(audioCase.sessions[0]?.closed).toBe(true);
    expect(audioCase.sessions).toHaveLength(2);
    expect(audioCase.cuts).toHaveLength(1);
    expect(audioCase.sessions[1]?.carry?.resume).toBeUndefined();
    expect(audioCase.sessions[1]?.carry?.said).toEqual([
      { role: "USER", text: "What is the status?" },
    ]);
    expect(audioCase.sessions[1]?.carry?.speak).toBe(RESTYLE_ANSWER_CUE);

    // A taken turn whose transcript has not arrived resends its audio on provider cut.
    const cutCase = await harness({ times });
    const n = await talk(cutCase.session, 1, 500);
    cutCase.sessions[0]?.events.taken?.("item-3");
    cutCase.session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(cutCase.sessions).toHaveLength(1);
    cutCase.sessions[0]?.events.cut();
    await vi.advanceTimersByTimeAsync(0);
    expect(cutCase.sessions[0]?.closed).toBe(true);
    expect(cutCase.sessions).toHaveLength(2);
    expect(audioOf(cutCase.sessions[1])).toEqual(Array.from({ length: n - 1 }, (_, i) => i + 1));
  });

  it("keeps synchronous results and a second tool call in the same provider message when moving on work", async () => {
    const sessions: FakeSession[] = [];
    const asked: string[] = [];
    let quiet!: VoiceSession;
    quiet = await openQuietVoice({
      open: async (carry, events) => {
        const made = new FakeSession(carry, events);
        sessions.push(made);
        return made;
      },
      limits: {},
      detector,
      events: {
        audio: () => {},
        cut: () => {},
        heard: () => {},
        said: () => {},
        work: (call) => {
          asked.push(call.id);
          if (call.id === "c1") quiet.sendResult("c1", "Pressed.", true);
        },
        usage: () => {},
        closed: () => {},
      },
      times: TIMES,
    });
    sessions[0]?.events.taken?.("item-1");
    quiet.restyle?.();
    // Both calls arrive in the same synchronous provider message.
    sessions[0]?.events.work({ id: "c1", request: "first" });
    sessions[0]?.events.work({ id: "c2", request: "second" });
    await vi.advanceTimersByTimeAsync(0);
    expect(asked).toEqual(["c1", "c2"]);
    expect(sessions[0]?.got.filter((g) => g.startsWith("result"))).toEqual([]);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.got).toContain('earlier "first" Pressed. true');
    quiet.close();
  });

  it("retries a transient open failure during a restyle switch before ending the call", async () => {
    const { session, sessions, waiting, heard } = await harness({ manual: true });
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(waiting).toHaveLength(1);
    // First attempt fails transiently.
    waiting.shift()?.settle(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(heard).toEqual([]);
    expect(waiting).toHaveLength(1);
    waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(heard).toEqual([]);
    expect(sessions).toHaveLength(2);
  });

  it("supersedes an in-flight reopen when changed again, without flushing speech to the stale session", async () => {
    const { session, sessions, waiting } = await harness({ manual: true });
    session.sendAudio(piece(1, true));
    await vi.advanceTimersByTimeAsync(0);
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(waiting).toHaveLength(1);
    session.sendAudio(piece(2, true));
    await vi.advanceTimersByTimeAsync(0);
    // Second voice choice arrives before the first replacement opens.
    session.restyle?.();
    waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    // Stale replacement is closed with no audio sent to it; a fresh reopen starts at once.
    expect(sessions[1]?.closed).toBe(true);
    expect(audioOf(sessions[1])).toEqual([]);
    expect(waiting).toHaveLength(1);
    waiting.shift()?.settle(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions[2]?.closed).toBe(false);
    expect(audioOf(sessions[2])).toEqual([1, 2]);
  });

  it("wakes a session closed by the quiet with a short phrase, then closes again after quiet", async () => {
    const { session, sessions } = await harness();
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    expect(sessions[0]?.closed).toBe(true);
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(2);
    expect(sessions[1]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
    expect(sessions[1]?.got).toContain(`text ${RESTYLE_SILENT_CUE}`);
    // A second change while that short phrase plays sends the short phrase again, not a repeat cue.
    sessions[1]?.events.audio(Buffer.alloc(2 * 48_000));
    session.restyle?.();
    await vi.advanceTimersByTimeAsync(0);
    expect(sessions).toHaveLength(3);
    expect(sessions[2]?.carry?.speak).toBe(RESTYLE_SILENT_CUE);
    // Once quiet returns, the woken session closes again.
    await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
    expect(sessions[2]?.closed).toBe(true);
  });
});

/**
 * The rules, from the plan the captain approved ("hold the last 0.5 s and
 * everything said during the reconnect, and send it in order", "losing
 * nothing"; "a first mate answer that comes while closed reopens the session
 * first"):
 * 1. When a provider takes the person's turn into the conversation, that
 *    session has been sent every piece of the turn, in the order it was said;
 *    no session gets a piece twice, and no later session gets a piece of a
 *    turn an earlier one took.
 * 2. A session whose provider took a turn stays open until its voice
 *    answers, unless the take stretch passes (out of reach here) or its
 *    limit, its end notice or a quiet stretch closes it.
 * 3. Every first mate result reaches exactly one session, once.
 * 4. Nothing reaches a session after the call closed it.
 * Every order of up to five events runs on the real layer, from speech, room
 * sound, a moment's pause, a quiet stretch, the provider taking the turn, the
 * voice answering, a provider opening the next session, the provider saying it will end the
 * session, and a result, on a session whose limit is always near: a pause
 * may move it in a quiet moment and three pauses reach the point where it
 * moves whatever is being said.
 */
describe("every order of up to five events", () => {
  const EVENTS = [
    "speech",
    "sound",
    "moment",
    "quiet",
    "taken",
    "answer",
    "opens",
    "ends",
    "result",
  ] as const;
  type Event = (typeof EVENTS)[number];
  /** A turn here ends only when a provider takes it, never by the clock alone. */
  const times: QuietTimes = { ...TIMES, takeMs: 60_000 };
  /** The look window opens at 1 s and a move that cannot wait comes at 3 s. */
  const limits = { sessionMs: 4_000 };

  function* orders(length: number): Generator<Event[]> {
    if (length === 0) {
      yield [];
      return;
    }
    for (const rest of orders(length - 1)) for (const event of EVENTS) yield [...rest, event];
  }

  async function run(order: readonly Event[]): Promise<string | undefined> {
    const { session, sessions, waiting } = await harness({ manual: true, limits, times });
    for (const id of ["w1", "w2", "w3", "w4", "w5"])
      sessions[0]?.events.work({ id, request: `request ${id}` });
    let n = 0;
    let results = 0;
    let turn: number[] = [];
    /** Which session took each piece. */
    const takenBy = new Map<number, number>();
    /** The session whose provider took a turn its voice has not answered. */
    let owed: number | undefined;
    const ended = new Set<number>();
    /** The provider of the open session takes the turn, if a session is open. */
    const take = (): string | undefined => {
      const on = sessions.length - 1;
      const open = sessions[on];
      if (turn.length === 0 || waiting.length > 0 || !open || open.closed) return undefined;
      const reached = audioOf(open);
      const missing = turn.filter((value) => !reached.includes(value));
      if (missing.length > 0) return `session ${on + 1} took turn ${turn} without ${missing}`;
      for (const value of turn) takenBy.set(value, on);
      open.events.taken?.();
      owed = on;
      turn = [];
      return undefined;
    };
    for (const event of order) {
      let broken: string | undefined;
      if (event === "speech" || event === "sound") {
        n += 1;
        if (event === "speech" || turn.length > 0) turn.push(n);
        session.sendAudio(piece(n, event === "speech"));
      } else if (event === "moment") await vi.advanceTimersByTimeAsync(1_200 + TICK);
      else if (event === "quiet") {
        // A provider takes a turn soon after the speech stops.
        broken = take();
        await vi.advanceTimersByTimeAsync(TIMES.quietMs + TICK);
      } else if (event === "taken") broken = take();
      else if (event === "answer") {
        const open = sessions.at(-1);
        if (open && !open.closed) {
          // A voice answers a turn only after its provider took it.
          broken = take();
          // 100 ms of the voice's 24 kHz speech.
          open.events.audio(Buffer.alloc(4_800));
          if (owed === sessions.length - 1) owed = undefined;
        }
      } else if (event === "opens") waiting.shift()?.settle(true);
      else if (event === "ends") {
        ended.add(sessions.length - 1);
        sessions.at(-1)?.events.ending?.();
        await vi.advanceTimersByTimeAsync(TICK);
      } else {
        results += 1;
        session.sendResult(`w${results}`, `result ${results}`, true);
      }
      if (broken) return broken;
      await vi.advanceTimersByTimeAsync(0);
      const left = owed === undefined ? undefined : sessions[owed];
      if (owed !== undefined && left?.closed) {
        const forced =
          event === "quiet" ||
          ended.has(owed) ||
          left.closedAt - left.openedAt >= limits.sessionMs - TIMES.moveByMs;
        if (!forced) return `session ${owed + 1} closed before its voice answered the turn it took`;
        owed = undefined;
      }
    }
    while (waiting.length > 0) {
      waiting.shift()?.settle(true);
      await vi.advanceTimersByTimeAsync(0);
    }
    const last = take();
    if (last) return last;
    session.close();
    for (const [index, one] of sessions.entries()) {
      const reached = audioOf(one);
      for (const [i, value] of reached.entries()) {
        if (i > 0 && value <= (reached[i - 1] ?? 0))
          return `speech out of order or twice in session ${index + 1}: ${reached}`;
        const took = takenBy.get(value);
        if (took !== undefined && took < index)
          return `session ${index + 1} got piece ${value}, which session ${took + 1} took`;
      }
    }
    const told = sessions.flatMap((one) =>
      one.got.filter((what) => what.startsWith("result") || what.startsWith("earlier")),
    );
    for (let r = 1; r <= results; r++) {
      const count = told.filter((what) => what.includes(`result ${r} `)).length;
      if (count !== 1) return `result ${r} reached ${count} sessions: ${told}`;
    }
    if (sessions.some((one) => one.late)) return "a closed session was sent something";
    return undefined;
  }

  it("keeps every rule", async () => {
    let cases = 0;
    for (let length = 1; length <= 5; length++)
      for (const order of orders(length)) {
        const broken = await run(order);
        cases += 1;
        if (broken) throw new Error(`${order.join(", ")}: ${broken}`);
      }
    // 9 + 81 + 729 + 6,561 + 59,049 orders.
    expect(cases).toBe(66_429);
    // Five times its 37 s run on a loaded Mac, not yet measured on Linux (docs/test-cohorts.md, Budgets).
  }, 185_000);
});
