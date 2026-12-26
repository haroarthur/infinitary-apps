import {
  RESTYLE_ANSWER_CUE,
  RESTYLE_REPEAT_CUE,
  RESTYLE_SILENT_CUE,
} from "../prompts/liveVoiceCall";
import type { Reopened } from "./callTrace";
import { OneStream } from "./novaVoice";
import type { SpeechDetector } from "./speechDetector";
import {
  type Carry,
  failureOf,
  type Said,
  VOICE_INPUT_RATE,
  type VoiceClosed,
  type VoiceClosedDetail,
  type VoiceEvents,
  type VoicePressArgs,
  type VoiceSession,
} from "./voiceSession";

/**
 * A call that pays for no silence (docs/live-voice.md, "A quiet call"): its
 * provider session closes once nobody has spoken for `QUIET_MS`, and a new one
 * opens when the person speaks or a result comes. The new session starts from
 * the conversation so far, by whatever means its provider keeps (`Carry`).
 * Speech heard while closed waits, from `HOLD_MS` before the first word, and
 * goes to the new session in order with everything said while it opens
 * (`OneStream`). The same move renews a session before its provider's limit.
 * A provider keeps the person's turn only once it takes it, after the speech
 * stops, so a move before then sends the new session the whole turn; a quiet
 * moment moves only once the turn was taken and answered. The call sees one
 * session throughout.
 */

/** How long nobody speaks before the session closes. */
export const QUIET_MS = 30_000;
/** How much speech before the first word heard is kept for the new session. */
export const HOLD_MS = 500;
/** How long before a session's limit a quiet moment is looked for, to move to a new one. */
export const MOVE_LOOK_MS = 5 * 60_000;
/** How long before a session's limit it moves whatever is being said. */
export const MOVE_BY_MS = 60_000;
/** How long both sides stay silent for a moment to count as quiet. */
const MOMENT_MS = 1_200;
/**
 * How long after the person stops speaking every provider has taken their
 * turn, when it says nothing of it; the live runs saw 0.9 s at xAI and 1.9 s
 * through OpenRouter.
 */
export const TAKE_MS = 5_000;
/** How often the session's clock is read. */
const TICK_MS = 200;
/** The most of the conversation kept for a new session; each provider tells less. */
const SAID_BYTES = 40_000;
/** The voice's speech is 24 kHz 16-bit mono: bytes a millisecond. */
const VOICE_BYTES_MS = 48;
const HOLD_BYTES = (VOICE_INPUT_RATE * 2 * HOLD_MS) / 1_000;
/** The most of one turn a move sends again: five minutes of speech. */
const TURN_BYTES = VOICE_INPUT_RATE * 2 * 300;
/** Bounded retries for a transient open failure during a restyle switch. */
const RESTYLE_RETRIES = 2;
/** Delay before retrying a failed restyle open. */
const RESTYLE_RETRY_MS = 300;

/** Keeps the newest pieces within `limit` bytes, always the newest one. */
function trim(pieces: Buffer[], limit: number): void {
  let bytes = pieces.reduce((sum, pcm) => sum + pcm.length, 0);
  while (pieces.length > 1 && bytes - (pieces[0]?.length ?? 0) >= limit)
    bytes -= pieces.shift()?.length ?? 0;
}

/** What one voice allows a session, from its provider's own pages. */
export type VoiceLimits = {
  /** How long one session may stay open. */
  sessionMs?: number;
  /** How long after a session closes its handle still resumes the conversation. */
  resumeMs?: number;
};

export type QuietTimes = {
  quietMs: number;
  moveLookMs: number;
  moveByMs: number;
  /** `TAKE_MS` when absent. */
  takeMs?: number;
};

/** Opens one session of the call, from what the last one left; `carry` is absent for the first. */
export type OpenVoice = (carry: Carry | undefined, events: VoiceEvents) => Promise<VoiceSession>;

type Piece =
  | { kind: "audio"; pcm: Buffer }
  | { kind: "result"; id: string; result: string; speak: boolean }
  | { kind: "earlier"; request: string; result: string; speak: boolean }
  | { kind: "card"; note: string | undefined; cards?: string }
  | { kind: "text"; text: string };

type OwedTurn = { kind: "none" } | { kind: "question"; audio: Buffer[] } | { kind: "answer" };

type OwedResult = { request: string; result: string; speak: boolean };

/**
 * Adds one side's words to what was said, joining a side's pieces into one
 * turn. A transcript's pieces carry their own spaces; whole sentences, as Nova
 * and the person's finished words come, get one between them.
 */
function addSaid(said: Said[], role: Said["role"], text: string): void {
  const last = said.at(-1);
  if (last?.role === role && last.text) {
    const spaced = /\s$/.test(last.text) || /^\s/.test(text);
    const whole = role === "USER" || /[.!?,]$/.test(last.text);
    last.text += spaced || !whole ? text : ` ${text}`;
  } else if (last?.role === role) last.text = text.trimStart();
  else said.push({ role, text: text.trimStart() });
  trimSaid(said);
}

function trimSaid(said: Said[]): void {
  let bytes = said.reduce((sum, turn) => sum + Buffer.byteLength(turn.text), 0);
  while (bytes > SAID_BYTES && said.length > 1)
    bytes -= Buffer.byteLength(said.shift()?.text ?? "");
}

export async function openQuietVoice(input: {
  open: OpenVoice;
  limits: VoiceLimits;
  detector: SpeechDetector;
  events: VoiceEvents;
  times?: QuietTimes;
}): Promise<VoiceSession> {
  const { events, limits, detector } = input;
  const times = input.times ?? {
    quietMs: QUIET_MS,
    moveLookMs: MOVE_LOOK_MS,
    moveByMs: MOVE_BY_MS,
  };
  const said: Said[] = [];
  /**
   * The person's turns the provider took and has not written out yet, by its
   * id for each, each already in `said` where it was taken: a realtime
   * transcript can come after the voice's reply, and a new session is told the
   * person's words before it.
   */
  const unwritten = new Map<string, Said>();
  /**
   * The person's turns the current session wrote out while they spoke and has
   * not completed, with the words so far; a session the call leaves ends each.
   */
  const writing = new Map<string, string>();
  /** The provider's words for turn `item`, or the words a turn ended with. */
  const written = (text: string, item: string | undefined) => {
    if (item !== undefined) writing.delete(item);
    const place = item === undefined ? undefined : unwritten.get(item);
    if (place && item !== undefined) {
      unwritten.delete(item);
      place.text = text.trim();
      trimSaid(said);
    } else if (text) addSaid(said, "USER", text);
    if (unwritten.size === 0 && owedTurn.kind === "question")
      owedTurn = { kind: "question", audio: [] };
    events.heard(text, item);
  };
  /** Which session asked each request, and in what words. */
  const asked = new Map<string, { session: number; request: string }>();
  const sessions = new WeakMap<VoiceSession, number>();
  let note: string | undefined;
  /** The newest cards list, which a session opened later starts with. */
  let list: string | undefined;
  let resume: string | undefined;
  let phase: "open" | "closed" | "opening" = "opening";
  let current = 0;
  let session: VoiceSession | undefined;
  let openedAt = 0;
  let closedAt = 0;
  let active = 0;
  let voiceUntil = 0;
  let ending = false;
  /** How the call sounds changed: applied immediately unless waiting on a committed turn or an in-flight reopen. */
  let restyled = false;
  let done = false;
  let held: Buffer[] = [];
  /** All the person's audio the call has had, in bytes. */
  let heardBytes = 0;
  /**
   * The person's turn the provider has not taken yet, as sent: from `HOLD_MS`
   * before its first word until the provider takes it, the voice answers or
   * `takeMs` passes with nobody speaking. A session closed before then keeps
   * none of it.
   */
  let turn: Buffer[] = [];
  let turnSpeaks = false;
  /** The captain's question or the voice's reply that the current session still owes. */
  let owedTurn: OwedTurn = { kind: "none" };
  /** Spoken first-mate results handed to the current session that may not have finished playing. */
  let owedResults: OwedResult[] = [];
  /** Whether the current session has played audio since `owedTurn` or `owedResults` were set. */
  let turnSpoken = false;
  let resultsSpoken = false;
  /** True while audio should not be repeated as an answer (after a tool call or a silent-restyle short phrase). */
  let skipRepeat = false;
  /** Whether speech or a spoken result arrived while a replacement session was opening. */
  let activityWhileOpening = false;
  let retryTimer: NodeJS.Timeout | undefined;
  /** When the detector last heard the person. */
  let spokeAt = 0;
  /** Whether the detector's last piece held the person's speech. */
  let speaking = false;
  /**
   * The provider took a turn its voice has not answered yet; a session closed
   * now would lose the answer, and a realtime transcript can follow it.
   */
  let answerOwed = false;
  const endTurn = () => {
    turn = [];
    turnSpeaks = false;
    answerOwed = false;
  };

  const put = (to: VoiceSession | undefined, piece: Piece) => {
    if (!to) return;
    const recordResult = (request: string, result: string) => {
      owedResults.push({ request, result, speak: true });
      resultsSpoken = false;
      skipRepeat = false;
    };
    if (piece.kind === "audio") to.sendAudio(piece.pcm);
    else if (piece.kind === "card") to.setCard(piece.note, piece.cards);
    else if (piece.kind === "text") to.sendText?.(piece.text);
    else if (piece.kind === "earlier") {
      if (piece.speak) recordResult(piece.request, piece.result);
      to.tellEarlier(piece.request, piece.result, piece.speak);
    } else {
      const from = asked.get(piece.id);
      if (piece.speak) recordResult(from?.request ?? "", piece.result);
      if (from && from.session === sessions.get(to))
        to.sendResult(piece.id, piece.result, piece.speak);
      else to.tellEarlier(from?.request ?? "", piece.result, piece.speak);
    }
  };
  const line = new OneStream<VoiceSession | undefined, Piece>(undefined, put);
  line.hold();

  const finish = (how: VoiceClosed, detail?: VoiceClosedDetail) => {
    if (done) return;
    done = true;
    clearInterval(tick);
    clearTimeout(retryTimer);
    session?.close();
    events.closed(how, detail);
  };

  /** Handles a provider tool call (`work` or `press`) without duplicating requests or dropping sibling calls. */
  const onToolCall = (sessionNumber: number, id: string, request: string, emit: () => void) => {
    if (done || sessionNumber !== current || phase !== "open") return;
    const now = Date.now();
    if (now - spokeAt >= HOLD_MS) endTurn();
    else answerOwed = false;
    owedTurn = { kind: "none" };
    turnSpoken = false;
    skipRepeat = true;
    asked.set(id, { session: sessionNumber, request });
    if (restyled) {
      line.hold();
      queueMicrotask(() => {
        if (restyled && !done && phase === "open") move(true, true);
      });
    }
    emit();
  };

  /** The events of one session; a session the call has left says nothing more to it. */
  const eventsOf = (number: number): VoiceEvents => {
    const live = () => !done && number === current && phase === "open";
    return {
      audio: (pcm) => {
        if (!live()) return;
        const now = Date.now();
        voiceUntil = Math.max(voiceUntil, now) + pcm.length / VOICE_BYTES_MS;
        // A voice answering a turn that ended took it; one the person talks
        // over is still talking while their new turn starts.
        if (now - spokeAt >= HOLD_MS) endTurn();
        else answerOwed = false;
        if (restyled) {
          // Cut before playing: keep an unanswered question as `question` so it is answered, not repeated.
          move(true);
          return;
        }
        if (owedTurn.kind === "question") owedTurn = { kind: "answer" };
        else if (owedTurn.kind === "none" && !skipRepeat && owedResults.length === 0)
          owedTurn = { kind: "answer" };
        if (owedTurn.kind === "answer") turnSpoken = true;
        if (owedResults.length > 0) resultsSpoken = true;
        events.audio(pcm);
      },
      cut: () => {
        if (!live()) return;
        voiceUntil = 0;
        answerOwed = false;
        if (owedTurn.kind === "answer") {
          owedTurn = { kind: "none" };
          turnSpoken = false;
        }
        if (resultsSpoken) {
          owedResults = [];
          resultsSpoken = false;
        }
        events.cut();
        if (restyled) move(true);
      },
      heard: (text, item) => {
        if (!live()) return;
        active = Date.now();
        // A late transcript of a turn already in `unwritten` belongs to the current turn, never clearing owed state.
        const lateTranscript = item !== undefined && unwritten.has(item);
        if (!lateTranscript) {
          skipRepeat = false;
          if (turnSpoken && owedTurn.kind === "answer") {
            owedTurn = { kind: "none" };
            turnSpoken = false;
          }
          if (resultsSpoken) {
            owedResults = [];
            resultsSpoken = false;
          }
        }
        written(text, item);
      },
      hearing: (text, item) => {
        if (!live()) return;
        active = Date.now();
        writing.set(item, text);
        events.hearing?.(text, item);
      },
      said: (text, opens) => {
        if (!live()) return;
        addSaid(said, "ASSISTANT", text);
        if (opens) events.said(text, opens);
        else events.said(text);
      },
      work: (call) => onToolCall(number, call.id, call.request, () => events.work(call)),
      ...(events.press
        ? {
            press: (call: { id: string; move: string } & VoicePressArgs) =>
              onToolCall(number, call.id, call.move, () => events.press?.(call)),
          }
        : {}),
      taken: (item) => {
        if (!live()) return;
        owedTurn = { kind: "question", audio: turnSpeaks ? turn : [] };
        turnSpoken = false;
        skipRepeat = false;
        endTurn();
        answerOwed = true;
        if (item !== undefined) {
          const place: Said = { role: "USER", text: "" };
          said.push(place);
          unwritten.set(item, place);
        }
        events.taken?.(item);
      },
      provider: (event) => {
        if (live()) events.provider?.(event);
      },
      // A session that is closing still reports what it cost.
      usage: (usage) => events.usage(usage),
      closed: (how, detail) => {
        if (live()) finish(how, detail);
      },
      resumable: (handle) => {
        if (number === current) resume = handle;
      },
      ending: () => {
        if (number === current) ending = true;
      },
    };
  };

  const opening = async (carry: Carry | undefined): Promise<VoiceSession> => {
    const number = ++current;
    unwritten.clear();
    resume = carry?.resume;
    ending = false;
    let opened: VoiceSession;
    try {
      opened = await input.open(carry, eventsOf(number));
    } catch (error) {
      // A handle the provider no longer holds: the conversation is told instead.
      if (!carry?.resume) throw error;
      const retold = { ...carry };
      delete retold.resume;
      return opening(retold);
    }
    sessions.set(opened, number);
    return opened;
  };

  /** Opens the next session; meanwhile what is said and sent waits, and then goes to it in order. */
  const reopen = (
    why: Reopened,
    options?: {
      speak?: string;
      retries?: number;
      resendResults?: { request: string; result: string; speak: boolean }[];
    },
  ) => {
    if (done || phase !== "closed") return;
    phase = "opening";
    activityWhileOpening = false;
    const heldBytes = held.reduce((sum, pcm) => sum + pcm.length, 0);
    events.reopened?.(why, (heardBytes - heldBytes) / ((VOICE_INPUT_RATE * 2) / 1_000));
    line.hold();
    for (const pcm of held) line.send({ kind: "audio", pcm });
    for (const item of options?.resendResults ?? [])
      line.send({ kind: "earlier", request: item.request, result: item.result, speak: item.speak });
    turn = held;
    held = [];
    // Mid-reply and unanswered-question restyles close the old session mid-turn, where
    // server-side resumption (such as xAI's conversation_id) can drop the interrupted turn;
    // retell the conversation instead so the new voice has the question and partial reply.
    const retellForRestyle =
      options?.speak === RESTYLE_REPEAT_CUE || options?.speak === RESTYLE_ANSWER_CUE;
    const stillResumes =
      !retellForRestyle &&
      resume !== undefined &&
      limits.resumeMs !== undefined &&
      Date.now() - closedAt < limits.resumeMs;
    const carry: Carry = {
      said: said.filter((turn) => turn.text),
      ...(note !== undefined ? { card: note } : {}),
      ...(list !== undefined ? { cards: list } : {}),
      ...(stillResumes ? { resume } : {}),
      ...(options?.speak ? { speak: options.speak } : {}),
    };
    const connect = (retriesLeft: number) => {
      void opening(carry).then(
        (next) => {
          if (done) {
            next.close();
            return;
          }
          if (restyled) {
            next.close();
            restyled = false;
            connect(RESTYLE_RETRIES);
            return;
          }
          session = next;
          phase = "open";
          openedAt = active = Date.now();
          line.release(next);
          const skipSilentCue = carry.speak === RESTYLE_SILENT_CUE && activityWhileOpening;
          if (skipSilentCue && next.sendText) skipRepeat = false;
          if (carry.speak && !skipSilentCue && next.sendText) next.sendText(carry.speak);
        },
        (error: unknown) => {
          if (done) return;
          if (retriesLeft > 0) {
            retryTimer = setTimeout(() => {
              retryTimer = undefined;
              if (!done) connect(retriesLeft - 1);
            }, RESTYLE_RETRY_MS);
            return;
          }
          finish("failed", { error: failureOf(error) });
        },
      );
    };
    connect(options?.retries ?? 0);
  };

  /** Moves an open session to a fresh one, preserving untaken speech, owed answers and spoken results. */
  const move = (restyle = false, afterTool = false) => {
    if (done || phase !== "open") return;
    restyled = false;
    const wasSpeaking = Date.now() < voiceUntil;
    if (restyle && wasSpeaking) {
      voiceUntil = 0;
      events.cut();
    }
    const questionAudio =
      restyle && owedTurn.kind === "question" && unwritten.size > 0 ? owedTurn.audio : [];
    const speaking = [...questionAudio, ...(turnSpeaks ? turn : [])];
    const resendResults = restyle ? [...owedResults] : [];
    const speak =
      !restyle || afterTool || speaking.length > 0
        ? undefined
        : owedTurn.kind === "question"
          ? RESTYLE_ANSWER_CUE
          : owedTurn.kind === "answer"
            ? RESTYLE_REPEAT_CUE
            : resendResults.length > 0
              ? undefined
              : RESTYLE_SILENT_CUE;
    const nextTurn: OwedTurn = !restyle
      ? { kind: "none" }
      : speak === RESTYLE_ANSWER_CUE
        ? { kind: "question", audio: [] }
        : speak === RESTYLE_REPEAT_CUE
          ? { kind: "answer" }
          : { kind: "none" };
    sleep(speaking.length > 0, questionAudio.length > 0);
    owedTurn = nextTurn;
    if (questionAudio.length > 0) turnSpeaks = true;
    if (speak === RESTYLE_SILENT_CUE) skipRepeat = true;
    held = speaking;
    reopen("move", {
      ...(speak ? { speak } : {}),
      ...(resendResults.length > 0 ? { resendResults } : {}),
      ...(restyle ? { retries: RESTYLE_RETRIES } : {}),
    });
  };

  /**
   * Closes the session; the call goes on with none until someone speaks or a
   * result comes. `resent` says the untaken turn's audio goes to the next
   * session, which writes it out again under its own item.
   */
  const sleep = (resent = false, dropUnwritten = false) => {
    if (phase !== "open") return;
    phase = "closed";
    closedAt = Date.now();
    answerOwed = false;
    owedTurn = { kind: "none" };
    owedResults = [];
    turnSpoken = false;
    resultsSpoken = false;
    skipRepeat = false;
    session?.close();
    session = undefined;
    // Words a closed session wrote out but never completed are all it will
    // say of them: they settle, or go where the next session hears them again.
    for (const [item, text] of writing)
      written(resent && (dropUnwritten || !unwritten.has(item)) ? "" : text, item);
  };

  const tick = setInterval(() => {
    if (done || phase !== "open") return;
    const now = Date.now();
    const last = Math.max(active, voiceUntil);
    if (now - last >= (times.takeMs ?? TAKE_MS)) {
      endTurn();
      if (restyled) {
        move(true);
        return;
      }
    }
    if (now - last >= MOMENT_MS && !turnSpeaks && !answerOwed) {
      if (turnSpoken) {
        owedTurn = { kind: "none" };
        turnSpoken = false;
      }
      if (resultsSpoken) {
        owedResults = [];
        resultsSpoken = false;
      }
    }
    if (now - last >= times.quietMs) {
      endTurn();
      sleep();
      return;
    }
    if (limits.sessionMs === undefined && !ending) return;
    const left = (limits.sessionMs ?? Number.POSITIVE_INFINITY) - (now - openedAt);
    const quietMoment = now - last >= MOMENT_MS && !turnSpeaks && !answerOwed;
    if (ending || left <= times.moveByMs || (left <= times.moveLookMs && quietMoment)) move();
  }, TICK_MS);

  try {
    session = await opening(undefined);
  } catch (error) {
    done = true;
    clearInterval(tick);
    throw error;
  }
  phase = "open";
  openedAt = active = Date.now();
  line.release(session);

  return {
    sendAudio(pcm) {
      if (done) return;
      heardBytes += pcm.length;
      if (phase === "closed") {
        held.push(pcm);
        trim(held, HOLD_BYTES);
      } else {
        line.send({ kind: "audio", pcm });
        turn.push(pcm);
        trim(turn, turnSpeaks ? TURN_BYTES : HOLD_BYTES);
      }
      const heard = () => {
        active = spokeAt = Date.now();
        turnSpeaks = true;
        if (phase === "opening") activityWhileOpening = true;
        reopen("speech");
      };
      const read = (speech: boolean) => {
        if (done) return;
        if (speech) heard();
        if (speech !== speaking) {
          speaking = speech;
          events.speaking?.(speech);
        }
      };
      void detector.hears(pcm, events.scored).then(
        read,
        // A detector that fails hears speech, so nothing said is left waiting.
        () => read(true),
      );
    },
    setCard(next, cards) {
      note = next;
      if (cards !== undefined) list = cards;
      if (phase !== "closed")
        line.send({ kind: "card", note: next, ...(cards !== undefined ? { cards } : {}) });
    },
    sendResult(id, result, speak) {
      if (done) return;
      active = Date.now();
      if (phase === "opening" && speak) activityWhileOpening = true;
      reopen("work");
      line.send({ kind: "result", id, result, speak });
    },
    sendText(text) {
      if (done) return;
      active = Date.now();
      if (phase === "opening") activityWhileOpening = true;
      reopen("work");
      line.send({ kind: "text", text });
    },
    tellEarlier(request, result, speak) {
      if (done) return;
      active = Date.now();
      if (phase === "opening" && speak) activityWhileOpening = true;
      reopen("work");
      line.send({ kind: "earlier", request, result, speak });
    },
    restyle() {
      if (done) return;
      if (phase === "closed") {
        skipRepeat = true;
        reopen("move", { speak: RESTYLE_SILENT_CUE, retries: RESTYLE_RETRIES });
        return;
      }
      restyled = true;
      if (phase === "open" && !answerOwed) move(true);
    },
    close() {
      if (done) return;
      done = true;
      clearInterval(tick);
      clearTimeout(retryTimer);
      session?.close();
    },
  };
}
