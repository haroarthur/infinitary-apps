import { fileSizeWords } from "@shared/attachments";
import { buildCardExportHtml, type CardExportChoice } from "@shared/cardExportHtml";
import { CARD_PICTURE_HOST, parseCardPictureFileName } from "@shared/cardPictures";
import { type CardWidth, cardMetaWords, cardPresentation, type PastCard } from "@shared/cards";
import { APP_FRAME_SCHEME } from "@shared/csp";
import { currentDirection, currentLanguage } from "@shared/i18n/current";
import { formatDateTime } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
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
  | { phase: "failed"; cardId: string };

export const useCardExport = create<CardExportState>(() => ({ phase: "idle" }));

/** The width each size of card is drawn at, in px (docs/card-authoring.md, "Card width"). */
const WIDTHS: Record<CardWidth, number> = { regular: 560, wide: 800, full: 1040 };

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

/** The light tokens of the stylesheet, which paper takes whatever the window's theme. */
function printTokens(): string {
  return colorsCss.replaceAll('[data-theme="light"]', "html[data-theme]");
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
      lead: afterMergeStrip(past.requiredActions, past.afterMerge, true),
      width: past.width,
      choices: footerGroups(past.actions).flatMap((group) =>
        group.actions.map((action) => ({
          label: action.label,
          default: action.default === true,
          chosen: past.ending.how === "chose" && past.ending.actionId === action.id,
        })),
      ),
      answers: past.answers,
      files: [],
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
      group.actions.map((action) => ({ label: action.label, default: action.default === true })),
    ),
    answers: undefined,
    files: (card.files ?? []).map((file) => ({ name: file.name, size: fileSizeWords(file.bytes) })),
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
    answers: shown.answers,
    choices: shown.choices,
    files: shown.files,
    width: WIDTHS[shown.width ?? "wide"],
    style: `${await inlinedStyle()}\n${fontFrameStyle()}\n${themeFrameStyle(theme)}`,
    printStyle: printTokens(),
    words: {
      exportedFrom: m.cardExportFooter(),
      files: m.cardExportFiles(),
      chosen: m.cardExportChosen(),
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
    if (file) {
      const saved = await window.infinitary.cards.exportHtml(file.name, file.html);
      if (saved.saved) next = { phase: "exported", cardId, name: saved.name, path: saved.path };
    }
  } catch {
    next = { phase: "failed", cardId };
  }
  useCardExport.setState(next);
  // A press on the button gets the keyboard's focus back, ringed, as the dialog closes.
  const button = byButton
    ? document.querySelector<HTMLElement>('[data-stage-entry="shown"] [data-card-export-button]')
    : null;
  if (button) focusWithRing(button);
}

/** Gives the head's meta line its place back. */
export function closeCardExportNote(): void {
  useCardExport.setState({ phase: "idle" });
}
