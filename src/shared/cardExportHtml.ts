import { DomUtils, parseDocument } from "htmlparser2";
import { escapeHtml } from "./cardBodyMarkup";
import { isSafeCardHref } from "./linkify";
import { AS_BUILT_WORDS, DEFAULT_WORDS } from "./plugins/bridge";

/**
 * A card as one standalone HTML file (docs/card-authoring.md, "Exporting a
 * card as HTML"). Pure: the window reads the card, its stylesheet, fonts and
 * pictures, and this builds the document, so what the file holds is one
 * function's answer.
 *
 * The file is static. Its policy lets nothing load or run but what it carries
 * itself, and the body is cleaned on a parsed tree of everything that would
 * reach out (a script, a refresh tag, a frame, a handler). The policy does not
 * stop a refresh, so the cleaning is the only line against one.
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
  /** The card's recordings and sounds the same way, by the frame address the body names. */
  media?: Readonly<Record<string, string>> | undefined;
  /** A merge card's risk chart, drawn by the window as static markup. */
  riskHtml?: string | undefined;
  /** The submitted answers of a past card, to dress the body's choices as answered. */
  answers?:
    | readonly { name: string; values: readonly string[]; written?: string | undefined }[]
    | undefined;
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
    pictures: string;
    /** The shown version's time, worded for the reader. */
    version: string;
  };
  /** The export's time, already worded for the reader. */
  exportedAt: string;
};

type Doc = ReturnType<typeof parseDocument>;
type Child = Doc["children"][number];
type Tag = Extract<Child, { attribs: unknown }>;

/** Elements a static file never carries, with whatever they enclose. */
const DROPPED = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "noscript",
  "template",
  "meta",
  "base",
  "link",
  "frame",
  "frameset",
  "applet",
  "param",
  "source",
  "track",
  "plaintext",
  "xmp",
  "noembed",
  "noframes",
  "audio",
  "video",
  "animate",
  "set",
]);

/** Attributes that name a file or an address to load or send to; only a picture's `src` and a link's `href` are rewritten and kept. */
const REACHING = [
  "src",
  "srcset",
  "poster",
  "data",
  "background",
  "href",
  "xlink:href",
  "action",
  "formaction",
  "ping",
  "manifest",
  "codebase",
  "srcdoc",
  "http-equiv",
];

const tagsOf = (doc: Doc): Tag[] => DomUtils.findAll(() => true, doc.children) as Tag[];
const fragment = (html: string): Child[] => [...parseDocument(html).children];
const wordsOf = (node: Child | Tag): string =>
  DomUtils.textContent(node).replace(/\s+/g, " ").trim();
const hasAttr = (tag: Tag, name: string) => name in tag.attribs;
const classes = (tag: Tag) => (tag.attribs.class ?? "").split(/\s+/);

function insertAfter(tag: Tag, html: string): void {
  for (const node of fragment(html).reverse()) DomUtils.append(tag, node as never);
}

function replaceWith(tag: Tag, html: string): void {
  for (const node of fragment(html)) DomUtils.prepend(tag, node as never);
  DomUtils.removeElement(tag);
}

/** The words of one picture a body may keep: its `data:` address, from its own or the frame's address. */
function pictureSource(
  src: string | undefined,
  pictures: Readonly<Record<string, string>>,
): string | undefined {
  if (src === undefined) return undefined;
  return src.startsWith("data:image/") ? src : pictures[src];
}

/**
 * The body parsed once, with every element and attribute that runs or reaches
 * out dropped from the tree, never by patterns over the text, so no pass can
 * put back what an earlier one took out. Pictures take their `data:`
 * addresses, a recording or sound the window read is carried as one, and a
 * link keeps its address only where the card's own link rule allows it.
 */
export function cleanedBody(
  html: string,
  pictures: Readonly<Record<string, string>>,
  media: Readonly<Record<string, string>> = {},
  picturesWord = "",
): string {
  const doc = parseDocument(html);
  for (const tag of tagsOf(doc)) if (DROPPED.has(tag.name)) DomUtils.removeElement(tag);
  // A browser leaves SVG and MathML where this parser stays in them, so it may read a
  // style, title or textarea as raw text that ends at its own closing tag where this
  // parser saw a comment; no comment or directive survives, and no `<` reaches a style.
  const notes = (nodes: Doc["children"]): void => {
    for (const node of [...nodes]) {
      if (node.type === "comment" || node.type === "directive") DomUtils.removeElement(node);
      else if ("children" in node) notes(node.children);
    }
  };
  notes(doc.children);
  for (const tag of tagsOf(doc))
    if (tag.name === "style")
      for (const node of tag.children)
        if (node.type === "text") node.data = node.data.replaceAll("<", "\\3c ");
  for (const tag of tagsOf(doc)) {
    for (const name of Object.keys(tag.attribs))
      if (name.startsWith("on")) delete tag.attribs[name];
    if (tag.name === "img") {
      const data = pictureSource(tag.attribs.src, pictures);
      for (const name of REACHING) delete tag.attribs[name];
      if (data) tag.attribs.src = data;
    } else if (tag.name === "a" || tag.name === "area") {
      const href = tag.attribs.href?.trim();
      for (const name of REACHING) delete tag.attribs[name];
      delete tag.attribs.target;
      if (href !== undefined && isSafeCardHref(href)) {
        tag.attribs.href = href;
        // i18n-exempt: the link relation tokens HTML defines
        tag.attribs.rel = "noopener noreferrer";
      }
    } else for (const name of REACHING) delete tag.attribs[name];
  }
  for (const figure of tagsOf(doc).filter((tag) => tag.name === "figure")) {
    carryMedia(figure, pictures, media);
  }
  const groups = tagsOf(doc).filter(
    (tag) => tag.name === "figure" && classes(tag).includes("inf-pictures"),
  );
  const shown = groups.flatMap(
    (group) =>
      DomUtils.findAll(
        (tag) => tag.name === "img" && Boolean(tag.attribs.src),
        group.children,
      ) as Tag[],
  );
  const out = DomUtils.getOuterHTML(doc.children);
  if (!shown.length) return out;
  const items = shown
    .map((img) => {
      const alt = img.attribs.alt ?? "";
      return `<figure><img src="${escapeHtml(img.attribs.src ?? "")}" alt="${escapeHtml(alt)}">${alt ? `<figcaption>${escapeHtml(alt)}</figcaption>` : ""}</figure>`;
    })
    .join("");
  // i18n-exempt: markup around the catalog word
  return `${out}<section data-export-pictures><h2>${escapeHtml(picturesWord)}</h2>${items}</section>`;
}

/** A demo's poster becomes the recording itself, a sound's figure gets its clip, where the window read the file. */
function carryMedia(
  figure: Tag,
  pictures: Readonly<Record<string, string>>,
  media: Readonly<Record<string, string>>,
): void {
  const demo = figure.attribs["data-inf-demo"];
  const sound = figure.attribs["data-inf-sound"];
  for (const name of Object.keys(figure.attribs))
    if (name.startsWith("data-inf-demo") || name.startsWith("data-inf-sound"))
      delete figure.attribs[name];
  const demoData = demo === undefined ? undefined : media[demo];
  const poster = DomUtils.findOne((tag) => tag.name === "img", figure.children) as Tag | null;
  if (demoData && poster) {
    const still = pictureSource(poster.attribs.src, pictures) ?? poster.attribs.src ?? "";
    replaceWith(
      poster,
      demoData.startsWith("data:image/")
        ? `<img src="${escapeHtml(demoData)}" alt="${escapeHtml(poster.attribs.alt ?? "")}">`
        : `<video controls playsinline preload="metadata" poster="${escapeHtml(still)}" src="${escapeHtml(demoData)}"></video>`,
    );
  }
  const soundData = sound === undefined ? undefined : media[sound];
  if (soundData)
    for (const node of fragment(
      `<audio controls preload="metadata" src="${escapeHtml(soundData)}"></audio>`,
    ))
      DomUtils.prependChild(figure, node as never);
}

// i18n-exempt: the word the frame's own stylesheet draws on a marked option
const RECOMMENDED_WORDS = "Recommended";

/** The options' words for a select's tag lines. */
const optionWords = (options: Tag[]) => options.map(wordsOf).join(", ");

type Question = { name: string; controls: Tag[] };

/**
 * Every control inert; a past card's submitted answers drawn as picked; the
 * tags the card's script writes at the window (As built, Recommended or
 * Default, and the picked mark on a tradeoff chart) written into the markup.
 */
export function inertQuestions(html: string, answers: CardExportInput["answers"]): string {
  const doc = parseDocument(html);
  const all = tagsOf(doc);
  const controls = all.filter((tag) =>
    ["input", "select", "textarea", "button"].includes(tag.name),
  );
  const kindOf = (tag: Tag) =>
    tag.name === "input" ? (tag.attribs.type ?? "text").toLowerCase() : tag.name;
  const questions = new Map<string, Question>();
  for (const control of controls) {
    const name = control.attribs.name;
    if (name === undefined || kindOf(control) === "hidden") continue;
    const question = questions.get(name) ?? { name, controls: [] };
    question.controls.push(control);
    questions.set(name, question);
  }
  const optionsOf = (select: Tag) =>
    all.filter((tag) => tag.name === "option" && DomUtils.getParent(tag) === select);
  const rowsOf = (question: Question): Tag[] =>
    question.controls.flatMap((control) =>
      kindOf(control) === "select"
        ? (DomUtils.findAll((tag) => tag.name === "option", control.children) as Tag[])
        : [control],
    );
  for (const control of controls) {
    delete control.attribs.checked;
    control.attribs.disabled = "";
    if (control.name === "select")
      for (const option of rowsOf({ name: "", controls: [control] }))
        delete option.attribs.selected;
  }
  for (const answer of answers ?? []) {
    const question = questions.get(answer.name);
    if (!question) continue;
    for (const control of question.controls) {
      const kind = kindOf(control);
      if (kind === "radio" || kind === "checkbox") {
        if (answer.values.includes(control.attribs.value ?? "on")) control.attribs.checked = "";
      } else if (kind === "select") {
        for (const option of rowsOf({ name: "", controls: [control] }))
          if (answer.values.includes(option.attribs.value ?? wordsOf(option)))
            option.attribs.selected = "";
      } else if (kind === "textarea") {
        for (const child of [...control.children]) DomUtils.removeElement(child as never);
        for (const node of fragment(escapeHtml(answer.values[0] ?? "")))
          DomUtils.appendChild(control, node as never);
      } else if (!["button", "submit", "reset", "image", "file", "range", "color"].includes(kind)) {
        control.attribs.value = answer.values[0] ?? "";
      }
    }
    if (answer.written !== undefined) {
      const row = rowsOf(question).find((tag) => hasAttr(tag, "data-inf-write-in"));
      if (row) {
        if (row.name === "option") {
          row.attribs.selected = "";
          const select = DomUtils.getParent(row) as Tag | null;
          if (select)
            insertAfter(select, `<div data-export-written>${escapeHtml(answer.written)}</div>`);
        } else {
          row.attribs.checked = "";
          const owner = labelsOf(row, all)[0];
          insertAfter(
            (owner ?? row) as Tag,
            `<div data-export-written>${escapeHtml(answer.written)}</div>`,
          );
        }
      }
    }
  }
  const required = (question: Question) =>
    question.controls.some((control) => hasAttr(control, "required"));
  const tagged = (question: Question) =>
    rowsOf(question).some((row) => hasAttr(row, "data-inf-recommended"));
  const skippable = (question: Question) => !required(question) && tagged(question);
  for (const question of questions.values()) {
    for (const control of question.controls) {
      const kind = kindOf(control);
      if (kind === "radio" || kind === "checkbox") {
        const asDefault = hasAttr(control, "data-inf-recommended") && skippable(question);
        for (const label of labelsOf(control, all)) {
          if (hasAttr(control, "data-inf-current")) label.attribs["data-inf-current-label"] = "";
          if (hasAttr(control, "data-inf-recommended"))
            label.attribs[asDefault ? "data-inf-default-label" : "data-inf-recommended-label"] = "";
        }
      } else if (kind === "select") {
        const options = optionsOf(control);
        const current = options.filter((option) => hasAttr(option, "data-inf-current"));
        const recommended = options.filter((option) => hasAttr(option, "data-inf-recommended"));
        // As built first, then Recommended, as the card's own script lines them up.
        insertAfter(
          control,
          [
            current.length
              ? `<span data-inf-as-built>${escapeHtml(`${AS_BUILT_WORDS}: ${optionWords(current)}`)}</span>`
              : "",
            recommended.length
              ? `<span data-inf-recommendation>${escapeHtml(`${skippable(question) ? DEFAULT_WORDS : RECOMMENDED_WORDS}: ${optionWords(recommended)}`)}</span>`
              : "",
          ].join(""),
        );
      }
    }
  }
  for (const mark of all.filter((tag) => hasAttr(tag, "data-inf-tradeoff-pick"))) {
    const scope = closest(mark, "fieldset");
    const pool = scope
      ? (DomUtils.findAll((tag) => tag.name === "input", scope.children) as Tag[])
      : controls;
    const control = pool.find(
      (tag) =>
        ["radio", "checkbox"].includes(kindOf(tag)) &&
        (tag.attribs.value ?? "on") === mark.attribs["data-inf-tradeoff-pick"],
    );
    if (!control) continue;
    if (hasAttr(control, "checked")) mark.attribs["data-inf-tradeoff-picked"] = "";
    if (labelsOf(control, all).some((label) => hasAttr(label, "data-inf-default-label")))
      mark.attribs["data-inf-tradeoff-default"] = "";
  }
  return DomUtils.getOuterHTML(doc.children);
}

function closest(tag: Tag, name: string): Tag | null {
  for (
    let at = DomUtils.getParent(tag) as Tag | null;
    at;
    at = DomUtils.getParent(at) as Tag | null
  )
    if (at.name === name) return at;
  return null;
}

/** A control's labels: the one around it and every `label[for]` that names its id. */
function labelsOf(control: Tag, all: Tag[]): Tag[] {
  const own = closest(control, "label");
  const id = control.attribs.id;
  const named =
    id === undefined ? [] : all.filter((tag) => tag.name === "label" && tag.attribs.for === id);
  return own ? [own, ...named] : named;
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
  [data-export-foot] span { white-space: nowrap; }
  [data-export-foot] { margin: var(--space-4) 0 0; font-family: var(--font-mono); font-size: var(--text-xs); color: var(--fg-3); }
  img, video { max-width: 100%; height: auto; }
  audio { width: 100%; }
  [data-export-written] { margin: var(--space-1) 0 var(--space-2) var(--space-5); padding: var(--space-2) var(--space-3); white-space: pre-wrap; border: 1px solid var(--line-2); border-radius: var(--radius-m); }
  [data-export-pictures] { margin-top: var(--space-4); padding-top: var(--space-3); border-top: 1px solid var(--line-1); }
  [data-export-pictures] h2 { font-size: var(--text-sm); color: var(--fg-3); }
  [data-export-pictures] figure { margin: 0 0 var(--space-3); }
  [data-export-risk] { float: right; margin: 0 0 var(--space-3) var(--space-4); max-width: 45%; }
  [data-export-risk] ul { list-style: none; padding: 0; margin: 0; font-size: var(--text-xs); color: var(--fg-2); }
  @media (max-width: 640px) { body { padding: var(--space-2); } [data-export-card] { padding: var(--space-3); } }
`;

function printRules(printStyle: string): string {
  return `@media print { ${printStyle}
  html, body { background: #fff; } [data-export-card] { box-shadow: none; border-color: #ccc; }
  [data-export-choice] { break-inside: avoid; }
  [data-export-choice][data-default] { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`;
}

// i18n-exempt: a check mark, a symbol every language reads alike
const CHOSEN_MARK = " ✓";

/** The whole file. */
export function buildCardExportHtml(input: CardExportInput): string {
  const body = inertQuestions(
    cleanedBody(input.bodyHtml, input.pictures, input.media, input.words.pictures),
    input.answers,
  );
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
    input.riskHtml ?? "",
    `<div data-export-body>${body}</div>`,
    files,
    choices,
    `<p data-export-foot>${[input.words.exportedFrom, input.exportedAt, input.words.version].map((part) => `<span>${escapeHtml(part)}</span>`).join(" · ")}</p>`,
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}
