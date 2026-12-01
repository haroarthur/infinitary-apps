import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { heroShot, regionShot } from "./pictures";
import { showCard, shownEntry } from "./stack";
import { focusOn, pressKey, pressWindowKey } from "./windowKeys";

/**
 * Export as HTML (the captain's ask, INA-11: "export decision cards and their
 * rendered content as standalone HTML files"; docs/card-authoring.md,
 * "Exporting a card as HTML"): a button first in the card's corner and
 * ⇧⌘E write the shown card as one file where the system's save dialog says,
 * a past card exports with the choice it ended on, and the file opens with
 * nothing to run and nothing to fetch.
 */

const TITLE = "Which pages stay signed in";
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
const BODY = `<p>Pick one. <a href="https://example.com/doc">The design note</a> explains each.</p>${QUESTION}`;
const PAST_TITLE = "Name the export button";
const evidence = process.env.INFINITARY_TASK_EVIDENCE_DIR;

const exportButton = (page: Page) =>
  shownEntry(page).getByRole("button", { name: m.uiCardExportHtml(), exact: true });
const exportNote = (page: Page) => shownEntry(page).locator("[data-card-export-note]");

/** Answers the system's save dialog the way the secrets journey does, remembering what it was asked. */
async function answerDialog(
  app: Awaited<ReturnType<typeof launchApp>>["app"],
  answer: { canceled: true } | { filePath: string },
) {
  await app.evaluate(({ dialog }, reply) => {
    dialog.showSaveDialog = (async (...args: unknown[]) => {
      (globalThis as { asked?: unknown }).asked = args[args.length - 1];
      return { canceled: "canceled" in reply, ...reply };
    }) as never;
  }, answer);
}

async function asked(app: Awaited<ReturnType<typeof launchApp>>["app"]) {
  return app.evaluate(
    () =>
      (globalThis as { asked?: { title: string; defaultPath: string; buttonLabel: string } }).asked,
  );
}

test("a card exports as one standalone file from its button and from the keyboard", async () => {
  const userDataDir = scratchDir("infinitary-card-export-");
  const db = openDatabase(userDataDir);
  try {
    const store = new CardStore(db);
    store.upsert({
      id: "card-export",
      author: "firstmate",
      meta: "first mate",
      priority: 30,
      title: TITLE,
      body: BODY,
      status: "ready",
      createdAt: Date.now(),
      actions: [
        { id: "later", label: "Not now", variant: "secondary" },
        { id: "go", label: "Approve", variant: "primary", default: true },
      ],
    });
    store.upsert({
      id: "card-export-past",
      author: "firstmate",
      meta: "first mate",
      priority: 10,
      title: PAST_TITLE,
      body: "<p>One word for the corner.</p>",
      status: "ready",
      createdAt: Date.now() - 60_000,
      actions: [
        { id: "later", label: "Not now" },
        { id: "build", label: "Approve and build" },
      ],
    });
    store.resolve("card-export-past", "build");
  } finally {
    db.close();
  }
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const out = scratchDir("infinitary-card-export-out-");
    await app.evaluate(({ shell }) => {
      shell.openPath = (async (path: string) => {
        (globalThis as { opened?: string }).opened = path;
        return "";
      }) as never;
    });
    await showCard(page, TITLE);

    await test.step("the button leads the corner and opens the system's Export dialog for this card", async () => {
      const corner = shownEntry(page).locator("[data-card-corner] button");
      await expect(corner.first()).toHaveAttribute("aria-label", m.uiCardExportHtml());
      const file = join(out, "from-button.html");
      await answerDialog(app, { filePath: file });
      await exportButton(page).click();
      await expect(exportNote(page)).toContainText(m.uiCardExported({ name: "from-button.html" }));
      const options = await asked(app);
      expect(options?.title).toBe(m.cardExportDialogTitle());
      expect(options?.buttonLabel).toBe(m.dialogExport());
      expect(options?.defaultPath.endsWith(`${TITLE}.html`)).toBe(true);
      const html = readFileSync(file, "utf8");
      expect(html).toContain(`<title>${TITLE}</title>`);
      expect(html).toContain("The design note");
      expect(html).toContain("data-inf-tradeoff-pick");
      expect(html).toContain(m.cardExportFooter());
      expect(html).not.toContain("<script");
      if (evidence) {
        await regionShot(
          shownEntry(page).locator("[data-card-surface]"),
          join(evidence, "export-after-card.png"),
        );
        await heroShot(app, page, {
          region: shownEntry(page).locator("[data-card-surface]"),
          name: "card-export-html",
        });
      }
      // Open hands the file to the computer's default browser.
      await shownEntry(page)
        .getByRole("button", { name: m.uiCardExportOpen(), exact: true })
        .click();
      await expect
        .poll(() => app.evaluate(() => (globalThis as { opened?: string }).opened))
        .toBe(file);
    });

    await test.step("cancelling the dialog writes nothing and says nothing", async () => {
      await page.keyboard.press("Escape");
      await expect(exportNote(page)).toHaveCount(0);
      const never = join(out, "never.html");
      await answerDialog(app, { canceled: true });
      await exportButton(page).click();
      await expect(exportButton(page)).toBeEnabled();
      await expect(exportNote(page)).toHaveCount(0);
      expect(existsSync(never)).toBe(false);
    });

    await test.step("Tab reaches the button and Enter exports; focus comes back to it", async () => {
      const file = join(out, "from-tab.html");
      await answerDialog(app, { filePath: file });
      await focusOn(exportButton(page));
      await pressKey(exportButton(page), "Enter");
      await expect(exportNote(page)).toContainText("from-tab.html");
      await expect(exportButton(page)).toBeFocused();
      expect(readFileSync(file, "utf8")).toContain(TITLE);
    });

    await test.step("⇧⌘E exports the shown card", async () => {
      await page.keyboard.press("Escape");
      const file = join(out, "from-key.html");
      await answerDialog(app, { filePath: file });
      await pressWindowKey(app, "e", ["meta", "shift"]);
      await expect(exportNote(page)).toContainText("from-key.html");
      expect(readFileSync(file, "utf8")).toContain(TITLE);
    });

    await test.step("the file opens with nothing to run and nothing to fetch", async () => {
      const file = join(out, "from-key.html");
      const seen = await app.evaluate(
        async ({ BrowserWindow, session }, { path, shots }) => {
          const requests: string[] = [];
          const partition = session.fromPartition(`export-check-${Date.now()}`);
          partition.webRequest.onBeforeRequest((details, callback) => {
            requests.push(details.url);
            callback({});
          });
          const window = new BrowserWindow({
            show: false,
            width: 900,
            height: 1000,
            webPreferences: { session: partition, javascript: true, sandbox: true },
          });
          await window.loadFile(path);
          const page = (await window.webContents.executeJavaScript(`({
          scripts: document.scripts.length,
          fontsLoaded: [...document.fonts].filter((face) => face.status === "loaded").length,
          marks: document.querySelectorAll("[data-inf-tradeoff-pick]").length,
          disabled: [...document.querySelectorAll("input, button")].every((c) => c.disabled),
          width: document.querySelector("[data-export-card]").getBoundingClientRect().width,
        })`)) as {
            scripts: number;
            fontsLoaded: number;
            marks: number;
            disabled: boolean;
            width: number;
          };
          const picture = shots
            ? (await window.webContents.capturePage()).toPNG().toString("base64")
            : "";
          window.destroy();
          return { requests, page, picture };
        },
        { path: file, shots: Boolean(evidence) },
      );
      if (evidence)
        writeFileSync(join(evidence, "export-file.png"), Buffer.from(seen.picture, "base64"));
      expect(seen.requests).toHaveLength(1);
      expect(seen.requests[0]?.startsWith("file://")).toBe(true);
      expect(seen.page.scripts).toBe(0);
      expect(seen.page.marks).toBeGreaterThanOrEqual(3);
      expect(seen.page.disabled).toBe(true);
      expect(seen.page.fontsLoaded).toBeGreaterThan(0);
    });

    await test.step("a past card exports with the choice it ended on", async () => {
      await page.evaluate(() => window.infinitary.cards.showPast("card-export-past"));
      await expect(page.locator('[data-past-card="card-export-past"]')).toBeVisible();
      const file = join(out, "past.html");
      await answerDialog(app, { filePath: file });
      await exportButton(page).click();
      await expect(exportNote(page)).toContainText("past.html");
      const html = readFileSync(file, "utf8");
      expect(html).toContain(PAST_TITLE);
      expect(html).toMatch(/data-chosen[^>]*>Approve and build ✓/);
      expect(html).not.toMatch(/data-chosen[^>]*>Not now/);
    });
  } finally {
    await close();
  }
});
