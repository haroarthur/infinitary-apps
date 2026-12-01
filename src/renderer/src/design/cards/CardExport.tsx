import * as m from "@shared/i18n/messages.generated";
import type { AnyCommandId } from "@shared/keyboard";
import type React from "react";
import { createContext, useContext } from "react";
import { IconButton } from "../core/IconButton";

/**
 * Exporting the shown card as an HTML file, lent by the stage to the card it
 * shows (design skill `components/cards/ResponseCard.prompt.md`, "Export as
 * HTML"): the corner's button, and the line the head draws in its meta line's
 * place once a file is written. A card the stage prepares or keeps drawn
 * while it leaves, a card drawn off the stage, a task's record, a panel's
 * card and a task's browser get none, so they draw no button.
 */
export type CardExport = {
  /** A file is being written: the button is marked off and says so. */
  exporting: boolean;
  /** The button's press: opens the system's save dialog. */
  start: () => void;
  /** The head's line after an export, in place of its meta line; null when there is none. */
  note: React.ReactNode | null;
  /** The key hint of the command that does the same (`cards.export-html`). */
  keys?: string | undefined;
  "aria-keyshortcuts"?: string | undefined;
  "data-key-command"?: AnyCommandId | undefined;
};

export const CardExportContext = createContext<CardExport | null>(null);

/** The line an export left in the head, for the head to draw in place of its meta line. */
export function useCardExportNote(): React.ReactNode | null {
  return useContext(CardExportContext)?.note ?? null;
}

/** A page with an arrow out of it. */
export const EXPORT_ICON = (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M12 17v-6" />
    <path d="m9.5 13.5 2.5-2.5 2.5 2.5" />
  </svg>
);

/** The button first in the card's corner, before Find; nothing where the stage lends no export. */
export function CardExportButton() {
  const exporting = useContext(CardExportContext);
  if (!exporting) return null;
  return (
    <IconButton
      data-card-export-button=""
      label={exporting.exporting ? m.uiCardExporting() : m.uiCardExportHtml()}
      off={exporting.exporting}
      keys={exporting.keys}
      aria-keyshortcuts={exporting["aria-keyshortcuts"]}
      data-key-command={exporting["data-key-command"]}
      onClick={() => exporting.start()}
    >
      {EXPORT_ICON}
    </IconButton>
  );
}
