import * as m from "@shared/i18n/messages.generated";
import { useEffect, useRef, useState } from "react";
import { Button } from "../design";
import { type CardExportState, closeCardExportNote } from "./cardExport";

/** How long the line stays with neither the pointer nor the keyboard's focus on it. */
const NOTE_MS = 8000;

const line: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "var(--text-xs)",
  color: "var(--fg-3)",
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

/**
 * What an export says in the head's meta line's place (design skill
 * `components/cards/ResponseCard.prompt.md`, "Export as HTML"): where the file
 * went, with Open, or why it was not written. It gives the place back on
 * Escape, a press elsewhere, or after eight seconds with neither the pointer
 * nor the focus on it.
 */
export function CardExportNote({
  state,
  open,
}: {
  state: Extract<CardExportState, { phase: "exported" | "failed" }>;
  open: () => void;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(closeCardExportNote, NOTE_MS);
    return () => clearTimeout(timer);
  }, [held]);
  useEffect(() => {
    const away = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) closeCardExportNote();
    };
    window.addEventListener("pointerdown", away, true);
    return () => window.removeEventListener("pointerdown", away, true);
  }, []);
  const words =
    state.phase === "exported" ? m.uiCardExported({ name: state.name }) : m.uiCardExportFailed();
  return (
    <span
      ref={ref}
      data-card-export-note=""
      role="status"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          closeCardExportNote();
        }
      }}
      style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", minWidth: 0, flex: 1 }}
    >
      <span
        title={words}
        style={{ ...line, ...(state.phase === "failed" ? { color: "var(--fg-2)" } : {}) }}
      >
        {words}
      </span>
      {state.phase === "exported" && (
        <Button variant="ghost" size="sm" onClick={open}>
          {m.uiCardExportOpen()}
        </Button>
      )}
    </span>
  );
}
