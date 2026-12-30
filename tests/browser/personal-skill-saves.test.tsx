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
});
