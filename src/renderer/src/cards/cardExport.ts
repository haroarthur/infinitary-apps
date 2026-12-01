import { fileSizeWords } from "@shared/attachments";
import { buildCardExportHtml, type CardExportChoice } from "@shared/cardExportHtml";
import { CARD_EXPORT_HTML_MAX } from "@shared/cardFiles";
import {
  CARD_MEDIA_HOST,
  CARD_MEDIA_PIECE_BYTES,
  CARD_PICTURE_HOST,
  parseCardMediaFileName,
  parseCardPictureFileName,
} from "@shared/cardPictures";
import {
  type Card,
  type CardWidth,
  cardMetaWords,
  cardPresentation,
  type PastCard,
} from "@shared/cards";
import { APP_FRAME_SCHEME } from "@shared/csp";
import { currentDirection, currentLanguage } from "@shared/i18n/current";
import { formatDateTime } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { wordedCardText } from "@shared/i18n/said";
import { frameFontUrl } from "@shared/plugins/frameDocument";
import { wordedTitle } from "@shared/welcome";
import { create } from "zustand";
import { themeFrameStyle } from "../app/colorTheme";
import { fontFrameStyle } from "../app/fonts";
import { cardExportable, shownEntry } from "../app/stack";
import { useShellStore } from "../app/store";
import { focusWithRing } from "../design/focus";
import colorsCss from "../design/tokens/colors.css?raw";
import { frameFontFileNames } from "../plugins/frames/frameStylesheet";
import { afterMergeStrip, stepsWaitForMerge } from "./afterMergeStrip";
import { riskExportHtml } from "./cardExportRisk";
import { requestedCardWidth } from "./cardGeometry";
import { cardTaskOf } from "./cardTask";
import { footerGroups } from "./footerGroups";
import { cardBodyMarkup, cardStylesheet } from "./prototypeSrcdoc";

/**
 * Export as HTML (docs/card-authoring.md, "Exporting a card as HTML"): the
 * shown card, as the window draws it, written as one standalone file where
 * the system's save dialog says. The window reads everything the file holds
 * (the card, its pictures through the home, the fonts it ships with) and
 * builds the document (`buildCardExportHtml`); the host only asks where it
 * goes and writes it, so a window joined to another computer writes on its
 * own computer.
 */

export type CardExportState =
  | { phase: "idle" }
  | { phase: "exporting"; cardId: string }
  | { phase: "exported"; cardId: string; name: string; path: string }
  | { phase: "failed"; cardId: string; reason: string };

export const useCardExport = create<CardExportState>(() => ({ phase: "idle" }));

const FONT_FILES = import.meta.glob("../design/assets/fonts/*.woff2", {
  query: "?inline",
  import: "default",
}) as Record<string, () => Promise<string>>;

/** The frame stylesheet with each font read as a `data:` address, so the file needs no network. */
async function inlinedStyle(): Promise<string> {
  let style = cardStylesheet();
  for (const file of frameFontFileNames()) {
    const read = FONT_FILES[`../design/assets/fonts/${file}`];
    if (read) style = style.replaceAll(frameFontUrl(file), await read());
  }
  return style;
}

/**
 * The light tokens of the stylesheet, which paper takes whatever the window's
 * theme. The file's theme sits on `html` and on `body`, and the theme's own rule
 * names both, so this must name both, a step more specific.
 */
function printTokens(): string {
  return colorsCss.replaceAll('[data-theme="light"]', ":is(html, body)[data-theme]");
}

const PICTURE_SOURCE = new RegExp(
  `${APP_FRAME_SCHEME}://${CARD_PICTURE_HOST}/[A-Za-z0-9._-]+`,
  "g",
);

/** Each picture the markup names, as the `data:` address of the bytes the home holds. */
async function pictureData(html: string): Promise<Record<string, string>> {
  const pictures: Record<string, string> = {};
  for (const source of new Set(html.match(PICTURE_SOURCE) ?? [])) {
    const name = source.slice(source.lastIndexOf("/") + 1);
    if (!parseCardPictureFileName(name)) continue;
    const { contentType, data } = await window.infinitary.cards.picture(name);
    pictures[source] = `data:${contentType};base64,${data}`;
  }
  return pictures;
}

const MEDIA_SOURCE = new RegExp(`${APP_FRAME_SCHEME}://${CARD_MEDIA_HOST}/[A-Za-z0-9._-]+`, "g");

/** Each recording or sound the markup names, as the `data:` address of the file the home holds, read a piece at a time. */
async function mediaData(html: string): Promise<Record<string, string>> {
  const media: Record<string, string> = {};
  for (const source of new Set(html.match(MEDIA_SOURCE) ?? [])) {
    const name = source.slice(source.lastIndexOf("/") + 1);
    if (!parseCardMediaFileName(name)) continue;
    const pieces: Uint8Array[] = [];
    let contentType = "";
    for (let offset = 0, size = 1; offset < size; ) {
      const piece = await window.infinitary.cards.media(name, offset, CARD_MEDIA_PIECE_BYTES);
      contentType = piece.contentType;
      size = piece.size;
      const bytes = Uint8Array.from(atob(piece.data), (char) => char.charCodeAt(0));
      if (!bytes.length) break;
      pieces.push(bytes);
      offset += bytes.length;
    }
    media[source] = `data:${contentType};base64,${await bytesBase64(pieces)}`;
  }
  return media;
}

/** The bytes as base64, through the platform's own reader so a large file never builds one huge string by hand. */
async function bytesBase64(pieces: Uint8Array[]): Promise<string> {
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob(pieces as BlobPart[]));
  });
  return url.slice(url.indexOf(",") + 1);
}

type Shown = {
  id: string;
  title: string;
  kind: "decision" | "note" | "attention";
  taskKey: string | undefined;
  meta: string | undefined;
  model: string | undefined;
  body: string;
  lead: string;
  width: CardWidth | undefined;
  choices: CardExportChoice[];
  answers: PastCard["answers"] | undefined;
  files: { name: string; size: string }[];
  risk: Card["risk"];
  /** When the version shown was written or, on a past card, ended. */
  versionAt: number;
};

/** What the shown entry draws: a live card, or a past card read again. */
async function shownCard(): Promise<Shown | null> {
  const state = useShellStore.getState();
  const entry = shownEntry(state);
  if (!entry || !cardExportable(entry)) return null;
  if (entry.pastCardId !== undefined) {
    const past = await window.infinitary.cards.past(entry.pastCardId);
    if (!past) return null;
    return {
      id: past.id,
      title: wordedTitle(past.title, past.body),
      kind: cardPresentation(past),
      taskKey: past.taskKey,
      meta: cardMetaWords(past.meta),
      model: past.model,
      body: past.body,
      lead: afterMergeStrip(past.requiredActions, past.afterMerge, stepsWaitForMerge(past)),
      width: past.width,
      choices: footerGroups(past.actions).flatMap((group) =>
        group.actions.map((action) => ({
          label: wordedCardText(action.label, past.body),
          default: action.default === true,
          chosen: past.ending.how === "chose" && past.ending.actionId === action.id,
        })),
      ),
      answers: past.answers,
      files: [],
      risk: past.risk,
      versionAt: past.ending.at,
    };
  }
  const card = entry;
  return {
    id: card.id,
    title: wordedTitle(card.title, card.body),
    kind: cardPresentation(card),
    taskKey: cardTaskOf(card)?.key,
    meta: cardMetaWords(card.meta),
    model: card.model,
    body: card.body,
    lead: afterMergeStrip(card.requiredActions, card.afterMerge, stepsWaitForMerge(card)),
    width: card.width,
    choices: footerGroups(card.actions).flatMap((group) =>
      group.actions.map((action) => ({
        label: wordedCardText(action.label, card.body),
        default: action.default === true,
      })),
    ),
    answers: undefined,
    files: (card.files ?? []).map((file) => ({ name: file.name, size: fileSizeWords(file.bytes) })),
    risk: card.risk,
    versionAt: card.createdAt,
  };
}

const KIND_WORDS = {
  decision: () => m.uiCardKindDecision(),
  note: () => m.uiCardKindNote(),
  attention: () => m.uiCardKindAttention(),
} as const;
const KIND_TONES = { decision: "accent", note: "neutral", attention: "danger" } as const;

/** The file for the shown card, or null where nothing is shown that exports. */
export async function cardExportFile(): Promise<{ name: string; html: string } | null> {
  const shown = await shownCard();
  if (!shown) return null;
  const theme = useShellStore.getState().theme;
  const bodyHtml = `${shown.lead}${cardBodyMarkup(shown.body).html}`;
  const html = buildCardExportHtml({
    language: currentLanguage(),
    direction: currentDirection(),
    theme,
    title: shown.title,
    kind: { label: KIND_WORDS[shown.kind](), tone: KIND_TONES[shown.kind] },
    taskKey: shown.taskKey,
    meta: shown.meta,
    model: shown.model,
    bodyHtml,
    pictures: await pictureData(bodyHtml),
    media: await mediaData(bodyHtml),
    riskHtml: shown.risk ? riskExportHtml(shown.risk) : undefined,
    answers: shown.answers,
    choices: shown.choices,
    files: shown.files,
    width: requestedCardWidth({ width: shown.width }),
    style: `${await inlinedStyle()}\n${fontFrameStyle()}\n${themeFrameStyle(theme)}`,
    printStyle: printTokens(),
    words: {
      exportedFrom: m.cardExportFooter(),
      files: m.cardExportFiles(),
      chosen: m.cardExportChosen(),
      pictures: m.cardExportPictures(),
      version: m.cardExportVersion({
        time: formatDateTime(shown.versionAt, { dateStyle: "medium", timeStyle: "short" }),
      }),
    },
    exportedAt: formatDateTime(Date.now(), { dateStyle: "medium", timeStyle: "short" }),
  });
  return { name: shown.title, html };
}

/** Exports the shown card: the system's save dialog, then the file. Cancelling changes nothing. */
export async function exportShownCard(byButton: boolean): Promise<void> {
  if (useCardExport.getState().phase === "exporting") return;
  const cardId = shownEntry(useShellStore.getState())?.id;
  if (cardId === undefined) return;
  useCardExport.setState({ phase: "exporting", cardId });
  let next: CardExportState = { phase: "idle" };
  try {
    const file = await cardExportFile();
    if (file && file.html.length > CARD_EXPORT_HTML_MAX) {
      next = { phase: "failed", cardId, reason: m.uiCardExportTooBig() };
    } else if (file) {
      const saved = await window.infinitary.cards.exportHtml(file.name, file.html);
      if (saved.saved) next = { phase: "exported", cardId, name: saved.name, path: saved.path };
    }
  } catch (error) {
    next = {
      phase: "failed",
      cardId,
      reason: m.uiCardExportNotWritten({
        reason: error instanceof Error ? error.message : String(error),
      }),
    };
  }
  useCardExport.setState(next);
  // A press on the button gets the keyboard's focus back, ringed, as the dialog closes.
  const button = byButton
    ? document.querySelector<HTMLElement>('[data-stage-entry="shown"] [data-card-export-button]')
    : null;
  if (button) focusWithRing(button);
}

/** Whether the head of the card with this id draws the line an export left. */
export function exportLineShownOn(cardId: string | undefined): boolean {
  const state = useCardExport.getState();
  return (state.phase === "exported" || state.phase === "failed") && state.cardId === cardId;
}

/** Gives the head's meta line its place back. */
export function closeCardExportNote(): void {
  useCardExport.setState({ phase: "idle" });
}
