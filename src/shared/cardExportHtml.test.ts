import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { cardBodyMarkup } from "./cardBodyMarkup";
import { buildCardExportHtml, CARD_EXPORT_CSP, type CardExportInput } from "./cardExportHtml";

// The captain's ask (INA-11): export a decision card with its layout, charts, tables and
// content as a standalone HTML file that opens anywhere and reaches nothing. The question below
// is a real one the captain answered on November 20, as a reviewer wrote it under the
// marked-table rules (tradeoffChart.test.ts), drawn through the window's own body markup.

const QUESTION = `<fieldset><legend>Which pages should stay signed in for later tasks along with the site?</legend>
<label><input type="radio" name="via" value="as-built" required data-inf-current> Keep every page you open while you hold control</label>
<label><input type="radio" name="via" value="redirects-only" required data-inf-recommended> Keep only pages the site sent you through</label>
<label><input type="radio" name="via" value="site-only" required> Keep no extra pages, only the site itself</label>
<table data-inf-tradeoff>
<tr><th></th><th>Security</th><th>Reliability</th><th>Ship fast</th></tr>
<tr data-inf-option="as-built"><th>Keep every page</th><td data-inf-level="low">later tasks open your mail</td><td data-inf-level="high">every sign-in still works</td><td data-inf-level="high">ready now</td></tr>
<tr data-inf-option="redirects-only"><th>Only pages the site sent you through</th><td data-inf-level="high">pages you opened stay yours</td><td data-inf-level="high">every sign-in still works</td><td data-inf-level="medium">a medium change</td></tr>
<tr data-inf-option="site-only"><th>The site only</th><td data-inf-level="high">nothing extra is kept</td><td data-inf-level="low">sign-in through another service breaks</td><td data-inf-level="high">a small change</td></tr>
</table></fieldset>`;

const PICTURE = "app-frame://images/task-1-0123456789abcdef0123456789abcdef.png";
const PICTURE_BYTES = "data:image/png;base64,iVBORw0KGgo=";

const input = (over: Partial<CardExportInput> = {}): CardExportInput => ({
  language: "en",
  direction: "ltr",
  theme: "dark",
  title: "Which pages stay signed in?",
  kind: { label: "Decision", tone: "accent" },
  taskKey: "INF-12",
  meta: "first mate",
  model: "Fable 5.2",
  bodyHtml: cardBodyMarkup(
    `<p>Pick one. <a href="https://example.com/doc">The doc</a> and <a href="app-frame://x/y">a local one</a>.</p>${QUESTION}<img src="${PICTURE}" alt="the sign-in page">`,
  ).html,
  pictures: { [PICTURE]: PICTURE_BYTES },
  choices: [{ label: "Not now" }, { label: "Approve", default: true }],
  files: [{ name: "plan.pdf", size: "12 KB" }],
  width: 800,
  style: "body{color:red}",
  printStyle: "html[data-theme]{--fg-1:#000}",
  words: { exportedFrom: "Exported from Infinitary", files: "Files", chosen: "chosen" },
  exportedAt: "Dec 1, 2026, 4:30 PM",
  ...over,
});

const doc = (html: string) => parseDocument(html);
const all = (html: string, name: string) =>
  DomUtils.findAll((node) => node.name === name, doc(html).children);

describe("a card exported as HTML", () => {
  it("carries the title, the head's words, the chart, the picture's bytes and the foot", () => {
    const html = buildCardExportHtml(input());
    expect(DomUtils.textContent(all(html, "title")[0] ?? doc(html))).toBe(
      "Which pages stay signed in?",
    );
    expect(html).toContain("INF-12");
    expect(html).toContain("Fable 5.2");
    // The tradeoff table became its chart: one mark per option.
    expect((html.match(/data-inf-tradeoff-pick="/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain(`src="${PICTURE_BYTES}"`);
    expect(html).not.toContain("app-frame://");
    expect(html).toContain("plan.pdf · 12 KB");
    expect(html).toContain("Exported from Infinitary · Dec 1, 2026, 4:30 PM");
  });

  it("is a static file whose policy lets only data addresses load", () => {
    const html = buildCardExportHtml(input());
    expect(CARD_EXPORT_CSP).toBe(
      "default-src 'none'; img-src data:; media-src data:; font-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'",
    );
    const meta = all(html, "meta").find(
      (m) => m.attribs["http-equiv"] === "Content-Security-Policy",
    );
    expect(meta?.attribs.content).toBe(CARD_EXPORT_CSP);
    expect(all(html, "script")).toHaveLength(0);
  });

  it("drops what would run or reach out from an author's body, and keeps only web links", () => {
    const attack = `<p onclick="steal()">Hi <a href="javascript:steal()">js</a> <a href="https://example.com/a" target="_top">web</a></p>
<meta http-equiv="refresh" content="0;url=https://evil.example/"><base href="https://evil.example/">
<link rel="stylesheet" href="https://evil.example/x.css"><iframe src="https://evil.example/"></iframe>
<object data="https://evil.example/"></object><embed src="https://evil.example/">
<script>fetch("https://evil.example/")</script><img src="https://evil.example/pixel.png" onerror="steal()">
<video src="app-frame://media/rec.mp4" poster="${PICTURE}"></video>`;
    const html = buildCardExportHtml(input({ bodyHtml: attack }));
    const body = all(html, "main")[0];
    const inside = (name: string) => DomUtils.findAll((n) => n.name === name, body?.children ?? []);
    for (const name of ["script", "iframe", "object", "embed", "base", "link", "video"])
      expect(inside(name), name).toHaveLength(0);
    expect(
      DomUtils.findAll(
        (n) => n.name === "meta" && n.attribs["http-equiv"] === "refresh",
        doc(html).children,
      ),
    ).toHaveLength(0);
    expect(html).not.toMatch(/\son[a-z]+\s*=/i);
    expect(html).not.toContain("evil.example/pixel");
    const links = inside("a").map((a) => a.attribs.href);
    expect(links).toEqual([undefined, "https://example.com/a"]);
    // A recording is not carried, but its poster still is.
    expect(inside("img").map((i) => i.attribs.src)).toContain(PICTURE_BYTES);
  });

  it("shows every control inert, a live card's questions unpicked and the options tagged", () => {
    const html = buildCardExportHtml(input());
    const inputs = all(html, "input");
    expect(inputs.length).toBe(3);
    for (const control of inputs) {
      expect(control.attribs.disabled).toBeDefined();
      expect(control.attribs.checked).toBeUndefined();
    }
    const labels = all(html, "label");
    expect(labels.filter((l) => "data-inf-current-label" in l.attribs)).toHaveLength(1);
    expect(labels.filter((l) => "data-inf-recommended-label" in l.attribs)).toHaveLength(1);
    expect(all(html, "button").every((b) => b.attribs.disabled !== undefined)).toBe(true);
  });

  it("shows a past card's submitted answer picked and its chosen button marked", () => {
    const html = buildCardExportHtml(
      input({
        answers: [{ name: "via", values: ["site-only"] }],
        choices: [{ label: "Not now" }, { label: "Approve", default: true, chosen: true }],
      }),
    );
    const checked = all(html, "input").filter((i) => i.attribs.checked !== undefined);
    expect(checked.map((i) => i.attribs.value)).toEqual(["site-only"]);
    const chosen = all(html, "button").filter((b) => "data-chosen" in b.attribs);
    expect(chosen.map((b) => DomUtils.textContent(b))).toEqual(["Approve ✓"]);
  });

  it("speaks the app's language and direction and keeps a title from ending a style element", () => {
    const html = buildCardExportHtml(
      input({
        language: "ar",
        direction: "rtl",
        title: "<b>x</b>",
        style: "a{}</style><script>1</script>",
      }),
    );
    expect(html).toContain('<html lang="ar" dir="rtl"');
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
    expect(all(html, "script")).toHaveLength(0);
  });
});
