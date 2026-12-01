import { escapeHtml } from "./cardBodyMarkup";

/**
 * A card as one standalone HTML file (docs/card-authoring.md, "Exporting a
 * card as HTML"). Pure: the window reads the card, its stylesheet, fonts and
 * pictures, and this builds the document, so what the file holds is one
 * function's answer.
 *
 * The file is static. Its policy lets nothing load or run but what it carries
 * itself, and the body is cleaned of everything that would still reach out
 * (a script, a refresh tag, a frame, a handler), so the policy is a second
 * line, not the only one.
 */

/** Every file carries this policy; images, media and fonts may only be `data:` addresses. */
export const CARD_EXPORT_CSP =
  "default-src 'none'; img-src data:; media-src data:; font-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";

export type CardExportChoice = {
  label: string;
  /** The step the author proposed; drawn as the card draws its primary button. */
  default?: boolean;
  /** On a past card, the one the captain chose. */
  chosen?: boolean;
};

export type CardExportInput = {
  language: string;
  direction: "ltr" | "rtl";
  theme: "dark" | "light";
  title: string;
  kind: { label: string; tone: "accent" | "neutral" | "danger" };
  taskKey?: string | undefined;
  meta?: string | undefined;
  model?: string | undefined;
  /** The body as the window's frame serves it (`cardBodyMarkup`), before cleaning. */
  bodyHtml: string;
  /** The card's frame addresses of its pictures, each with the `data:` address of its bytes. */
  pictures: Readonly<Record<string, string>>;
  /** The submitted answers of a past card, to dress the body's choices as answered. */
  answers?: readonly { name: string; values: readonly string[] }[] | undefined;
  choices: readonly CardExportChoice[];
  files: readonly { name: string; size: string }[];
  /** The card's shown width in pixels. */
  width: number;
  /** The frame stylesheet with its fonts inlined and the window's chosen fonts after it. */
  style: string;
  /** Light tokens for paper: the stylesheet's own light colors under `@media print`. */
  printStyle: string;
  words: {
    exportedFrom: string;
    files: string;
    chosen: string;
  };
  /** The export's time, already worded for the reader. */
  exportedAt: string;
};

/** The element names a static file never carries, with whatever they enclose. */
const DROPPED_WITH_CONTENT =
  /<(script|iframe|object|embed|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DROPPED_VOID = /<(?:meta|base|link|frame|frameset|applet|param|source|track)\b[^>]*>/gi;
const DROPPED_OPEN = /<\/?(?:script|iframe|object|embed|noscript|template|frameset)\b[^>]*>/gi;
const HANDLER = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const ATTRIBUTE = (name: string) =>
  new RegExp(`(\\s${name}\\s*=\\s*)(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "gi");

function attributeValue(tag: string, name: string): string | undefined {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i").exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

/** A link a person may follow from the file: a web address, the way a card's own links go. */
const FOLLOWABLE = /^https?:\/\//i;

/**
 * The body with nothing in it that runs or loads: tags that run or load are
 * dropped, handlers and `style` attributes' remote reach are left to the
 * policy, pictures take their `data:` addresses, and a link that is not a web
 * address loses its target and stays as words.
 */
export function cleanedBody(html: string, pictures: Readonly<Record<string, string>>): string {
  let out = html.replace(DROPPED_WITH_CONTENT, "").replace(DROPPED_VOID, "");
  out = out.replace(DROPPED_OPEN, "").replace(HANDLER, "");
  // A recording or sound is not carried; a recording's poster still is.
  out = out.replace(/<video\b[^>]*>[\s\S]*?<\/video\s*>/gi, (video) => {
    const poster = attributeValue(video, "poster");
    const data = poster ? pictures[decodeEntities(poster)] : undefined;
    return data ? `<img src="${escapeHtml(data)}" alt="">` : "";
  });
  out = out.replace(/<audio\b[^>]*>[\s\S]*?<\/audio\s*>/gi, "");
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = attributeValue(tag, "src");
    const data =
      src === undefined ? undefined : src.startsWith("data:") ? src : pictures[decodeEntities(src)];
    const without = tag.replace(ATTRIBUTE("srcset"), "").replace(ATTRIBUTE("src"), "");
    return data ? without.replace(/<img\b/i, `<img src="${escapeHtml(data)}"`) : without;
  });
  out = out.replace(/<a\b[^>]*>/gi, (tag) => {
    const href = attributeValue(tag, "href");
    if (href === undefined) return tag;
    const without = tag.replace(ATTRIBUTE("href"), "").replace(ATTRIBUTE("target"), "");
    return FOLLOWABLE.test(decodeEntities(href).trim())
      ? without.replace(
          /<a\b/i,
          `<a href="${escapeHtml(decodeEntities(href).trim())}" rel="noopener noreferrer"`,
        )
      : without;
  });
  return out;
}

function decodeEntities(text: string): string {
  return text
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

/** Every control inert; a past card's submitted answers drawn as picked; the options' tags written in. */
export function inertQuestions(html: string, answers: CardExportInput["answers"]): string {
  const picked = new Map<string, Set<string>>();
  for (const answer of answers ?? []) picked.set(answer.name, new Set(answer.values));
  let out = html.replace(/<(input|select|textarea|button)\b[^>]*>/gi, (tag, name: string) => {
    let next = tag.replace(
      /\s(?:disabled|checked|selected)(?=[\s/>=])(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi,
      "",
    );
    const field = attributeValue(tag, "name");
    const value = attributeValue(tag, "value");
    if (answers && field !== undefined && picked.has(field)) {
      const kind = (attributeValue(tag, "type") ?? "text").toLowerCase();
      if (
        (kind === "radio" || kind === "checkbox") &&
        picked.get(field)?.has(decodeEntities(value ?? "on"))
      )
        next = next.replace(/<input\b/i, "<input checked");
    }
    return next.replace(new RegExp(`<${name}\\b`, "i"), `<${name} disabled`);
  });
  if (answers) {
    out = out.replace(
      /<select\b[^>]*name\s*=\s*"([^"]*)"[^>]*>[\s\S]*?<\/select\s*>/gi,
      (select, name: string) => {
        const chosen = picked.get(decodeEntities(name));
        if (!chosen) return select;
        return select.replace(/<option\b[^>]*>/gi, (option) => {
          const clean = option.replace(/\sselected(?=[\s>])/gi, "");
          return chosen.has(decodeEntities(attributeValue(option, "value") ?? ""))
            ? clean.replace(/<option\b/i, "<option selected")
            : clean;
        });
      },
    );
  }
  // The frame's script tags a marked option on its label (the stylesheet words the tag from that
  // attribute); the file has no script, so the tag is written here.
  out = out.replace(/<label\b[^>]*>[\s\S]*?<\/label\s*>/gi, (label) => markLabel(label));
  const byFor = new Map<string, "data-inf-recommended-label" | "data-inf-current-label">();
  for (const control of out.matchAll(/<input\b[^>]*>/gi)) {
    const id = attributeValue(control[0], "id");
    if (id === undefined) continue;
    if (/\sdata-inf-current(?=[\s/>=])/i.test(control[0])) byFor.set(id, "data-inf-current-label");
    else if (/\sdata-inf-recommended(?=[\s/>=])/i.test(control[0]))
      byFor.set(id, "data-inf-recommended-label");
  }
  out = out.replace(/<label\b[^>]*>/gi, (tag) => {
    const target = attributeValue(tag, "for");
    const mark = target === undefined ? undefined : byFor.get(target);
    return mark && !tag.includes(mark) ? tag.replace(/<label\b/i, `<label ${mark}`) : tag;
  });
  return out;
}

function markLabel(label: string): string {
  const inner = label.replace(/^<label\b[^>]*>/i, "");
  const open = /^<label\b[^>]*>/i.exec(label)?.[0] ?? "";
  const mark = /<input\b[^>]*\sdata-inf-current(?=[\s/>=])/i.test(inner)
    ? "data-inf-current-label"
    : /<input\b[^>]*\sdata-inf-recommended(?=[\s/>=])/i.test(inner)
      ? "data-inf-recommended-label"
      : undefined;
  return mark && !open.includes(mark) ? label.replace(/<label\b/i, `<label ${mark}`) : label;
}

const EXPORT_STYLE = `
  html { background: var(--bg-0); }
  body { padding: var(--space-4); display: flex; justify-content: center; }
  [data-export-card] {
    width: 100%; box-sizing: border-box; background: var(--bg-1);
    border: 1px solid var(--line-1); border-radius: var(--radius-l);
    padding: var(--space-4) var(--space-5); display: flow-root;
  }
  [data-export-head] { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2); font-family: var(--font-mono); font-size: var(--text-xs); color: var(--fg-3); }
  [data-export-kind] { padding: 2px var(--space-2); border-radius: var(--radius-s); background: var(--bg-3); color: var(--fg-1); text-transform: uppercase; letter-spacing: var(--tracking-label); }
  [data-export-kind="accent"] { background: var(--accent-dim); color: var(--accent); }
  [data-export-kind="danger"] { background: var(--danger-dim); color: var(--danger); }
  [data-export-card] > h1 { margin: 0 0 var(--space-3); }
  [data-export-body] { padding: var(--space-1); }
  [data-export-files] { margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--line-1); }
  [data-export-files] h2 { font-size: var(--text-sm); color: var(--fg-3); }
  [data-export-files] ul { list-style: none; padding: 0; margin: 0; font-family: var(--font-mono); font-size: var(--text-sm); }
  [data-export-choices] { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--space-2); margin-top: var(--space-4); padding-top: var(--space-3); border-top: 1px solid var(--line-1); }
  [data-export-choice] {
    font: inherit; padding: var(--space-2) var(--space-3); border-radius: var(--radius-m);
    border: 1px solid var(--line-2); background: transparent; color: var(--fg-1); opacity: 1;
  }
  [data-export-choice][data-default] { background: var(--accent); color: var(--bg-0); border-color: var(--accent); }
  [data-export-choice][data-chosen] { outline: 2px solid var(--accent); outline-offset: 1px; }
  [data-export-foot] { margin: var(--space-4) 0 0; font-family: var(--font-mono); font-size: var(--text-xs); color: var(--fg-3); }
  img { max-width: 100%; height: auto; }
  @media (max-width: 640px) { body { padding: var(--space-2); } [data-export-card] { padding: var(--space-3); } }
`;

function printRules(printStyle: string): string {
  return `@media print { ${printStyle}
  html, body { background: #fff; } [data-export-card] { box-shadow: none; border-color: #ccc; }
  [data-export-choice] { break-inside: avoid; } }`;
}

// i18n-exempt: a check mark, a symbol every language reads alike
const CHOSEN_MARK = " ✓";

/** The whole file. */
export function buildCardExportHtml(input: CardExportInput): string {
  const body = inertQuestions(cleanedBody(input.bodyHtml, input.pictures), input.answers);
  const key = input.taskKey ? `<span data-export-key>${escapeHtml(input.taskKey)}</span>` : "";
  const meta = input.meta ? `<span data-export-meta>${escapeHtml(input.meta)}</span>` : "";
  const model = input.model ? `<span data-export-model>${escapeHtml(input.model)}</span>` : "";
  const files = input.files.length
    ? `<section data-export-files><h2>${escapeHtml(input.words.files)}</h2><ul>${input.files
        .map((file) => `<li>${escapeHtml(file.name)} · ${escapeHtml(file.size)}</li>`)
        .join("")}</ul></section>`
    : "";
  const choices = input.choices.length
    ? `<div data-export-choices>${input.choices
        .map(
          (choice) =>
            // i18n-exempt: attribute names of the exported markup
            `<button type="button" disabled data-export-choice${choice.default ? " data-default" : ""}${choice.chosen ? ` data-chosen aria-label="${escapeHtml([choice.label, input.words.chosen].join(", "))}"` : ""}>${escapeHtml(choice.label)}${choice.chosen ? CHOSEN_MARK : ""}</button>`,
        )
        .join("")}</div>`
    : "";
  return [
    "<!doctype html>",
    `<html lang="${escapeHtml(input.language)}" dir="${input.direction}" data-theme="${input.theme}">`,
    "<head>",
    `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(CARD_EXPORT_CSP)}">`,
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(input.title)}</title>`,
    `<style>${input.style.replaceAll("</style", "<\\/style")}</style>`,
    `<style>${EXPORT_STYLE}${printRules(input.printStyle.replaceAll("</style", "<\\/style"))}</style>`,
    "</head>",
    `<body data-theme="${input.theme}">`,
    `<main data-export-card style="max-width:${Math.round(input.width)}px">`,
    `<div data-export-head><span data-export-kind="${input.kind.tone}">${escapeHtml(input.kind.label)}</span>${key}${meta}${model}</div>`,
    `<h1>${escapeHtml(input.title)}</h1>`,
    `<div data-export-body>${body}</div>`,
    files,
    choices,
    `<p data-export-foot>${escapeHtml(input.words.exportedFrom)} · ${escapeHtml(input.exportedAt)}</p>`,
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}
