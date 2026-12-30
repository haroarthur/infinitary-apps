import { NO_POLICY, PolicyLocked } from "@shared/managedPolicy";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { afterNextFrame, held } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

const folder = { name: "meeting-notes", offered: true };
const plugin = { name: "review", plugin: "review@team-tools", pluginName: "Review", offered: true };

async function openSkills() {
  const bridge = fakeBridge(freshHome());
  bridge.answer("inf:settings:personal-resources:get", false);
  bridge.answer("inf:settings:personal-skills:get", [folder, plugin]);
  await openSize();
  await openWindow(bridge);
  await userEvent.click(page.getByRole("button", { name: "Settings", exact: true }));
  await userEvent.click(page.getByRole("tab", { name: "Intelligence", exact: true }));
  return bridge;
}

const control = (name: string) => page.getByRole("switch", { name, exact: true });

test("personal skills wait for saved opt-in and show which row is working", async () => {
  // Dependent reads follow the saved view, not the projected switch (primitives/predicted-changes.md).
  const bridge = await openSkills();
  const optIn = held<boolean>();
  bridge.answer("inf:settings:personal-resources:set", () => optIn.promise);
  const main = control("Global instructions and skills");
  await expect.element(main).toHaveAttribute("aria-checked", "false");
  await userEvent.click(main);
  await expect.element(main).toHaveAttribute("aria-checked", "true");
  await afterNextFrame();
  expect.soft(bridge.requests("inf:settings:personal-skills:get")).toEqual([]);
  bridge.answer("inf:settings:personal-resources:get", true);
  optIn.resolve(true);

  // A working-class setting says it is working without accepting a second press.
  const changed = { ...folder, offered: false };
  const save = held<(typeof folder | typeof plugin)[]>();
  bridge.answer("inf:settings:personal-skills:set", () => save.promise);
  const folderSwitch = control("meeting-notes offered to crewmates");
  const pluginSwitch = control("review offered to crewmates");
  const folderRow = page.getByRole("listitem", { name: "meeting-notes offered to crewmates" });
  const pluginRow = page.getByRole("listitem", { name: "review offered to crewmates" });
  await expect.element(folderSwitch).toBeVisible();
  (folderRow.element() as HTMLElement).focus();
  await userEvent.keyboard(" ");
  await expect.element(folderSwitch).toHaveAttribute("aria-busy", "true");
  await expect.element(folderRow.getByText("Working...", { exact: true })).toBeVisible();
  await expect.element(pluginSwitch).not.toHaveAttribute("aria-busy");
  await expect.element(folderRow).toHaveFocus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(pluginRow).toHaveFocus();
  await userEvent.keyboard(" ");
  bridge.answer("inf:settings:personal-skills:get", [changed, plugin]);
  save.resolve([changed, plugin]);
  await expect
    .element(control("meeting-notes not offered to crewmates"))
    .toHaveAttribute("aria-checked", "false");
  await afterNextFrame();
  expect(bridge.requests("inf:settings:personal-skills:set")).toEqual([
    [{ name: "meeting-notes", offered: false }],
  ]);

  // Dependent reads also wait when the previous saved opt-in is still on.
  const off = held<boolean>();
  const on = held<boolean>();
  bridge.answer("inf:settings:personal-resources:set", (enabled) =>
    enabled ? on.promise : off.promise,
  );
  await userEvent.click(main);
  await expect.element(main).toHaveAttribute("aria-checked", "false");
  await expect.element(pluginSwitch).not.toBeInTheDocument();
  await userEvent.click(main);
  await expect.element(main).toHaveAttribute("aria-checked", "true");
  await afterNextFrame();
  expect.soft(pluginSwitch.query()).toBeNull();
  off.resolve(false);
  await expect
    .poll(() => bridge.requests("inf:settings:personal-resources:set"))
    .toEqual([[true], [false], [true]]);
  expect.soft(pluginSwitch.query()).toBeNull();
  on.resolve(true);
  await expect.element(pluginSwitch).toBeVisible();

  // A refused setting press still has to say why when policy takes its row away.
  const refused = held<(typeof folder | typeof plugin)[]>();
  bridge.answer("inf:settings:personal-skills:set", () => refused.promise);
  await userEvent.click(pluginSwitch);
  await expect.element(pluginSwitch).toHaveAttribute("aria-busy", "true");
  const policy = { sources: [], effective: { ...NO_POLICY, disableClaudePluginSkills: true } };
  bridge.answer("inf:policy:get", policy);
  bridge.answer("inf:settings:personal-skills:get", [changed]);
  bridge.push("inf:policy", policy);
  await expect.element(pluginSwitch).not.toBeInTheDocument();
  refused.reject(new PolicyLocked("disableClaudePluginSkills"));
  await expect
    .element(
      page.getByText(
        "Set by your organization on this computer: Claude Code plugin skills. It cannot be changed here.",
        { exact: true },
      ),
    )
    .toBeVisible();
});
