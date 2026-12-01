import type { PlanPart } from "@shared/planParts";
import { describe, expect, it } from "vitest";
import { carefulTicks, placePlanStrips } from "./planPartsStrip";

/**
 * Where a plan card's strips go in the author's body (INF-7986's plan, the
 * captain's pick "After the plan's questions, before its folded sections"):
 * the captain reads what the plan is before what its approval starts.
 */
describe("placePlanStrips", () => {
  const STRIP = '<section class="inf-plan-parts" data-inf-plan-parts>…</section>';

  it("puts the strips after the plan's words and questions, before its trailing folded sections", () => {
    const body =
      '<p>I recommend no new switch.</p>\n<fieldset><legend>1. Add the switch?</legend><label><input type="radio" name="switch" value="no"> No</label></fieldset>\n<details><summary>Spec for the builder</summary><p>Copy on pointer up.</p></details>\n<!-- folded -->\n<details><summary>Assumptions</summary><p>None.</p></details>\n';
    expect(placePlanStrips(body, STRIP)).toBe(
      `<p>I recommend no new switch.</p>\n<fieldset><legend>1. Add the switch?</legend><label><input type="radio" name="switch" value="no"> No</label></fieldset>\n${STRIP}<details><summary>Spec for the builder</summary><p>Copy on pointer up.</p></details>\n<!-- folded -->\n<details><summary>Assumptions</summary><p>None.</p></details>\n`,
    );
  });

  it("puts them last when the body ends in anything but a folded section", () => {
    const body =
      "<p>One part.</p><details><summary>Why</summary><p>It is small.</p></details><p>Approve to start it.</p>";
    expect(placePlanStrips(body, STRIP)).toBe(`${body}${STRIP}`);
  });

  it("counts only folded sections at the top level of the body", () => {
    const body =
      "<p>One part.</p><fieldset><legend>Where?</legend><details><summary>Options</summary><p>Two.</p></details></fieldset>";
    expect(placePlanStrips(body, STRIP)).toBe(`${body}${STRIP}`);
  });

  it("keeps the author's text as written, entities and an unclosed fold included", () => {
    const body = "<p>Tom &amp; Jerry&nbsp;start<br>here</p><details><summary>Spec</summary>";
    expect(placePlanStrips(body, STRIP)).toBe(
      `<p>Tom &amp; Jerry&nbsp;start<br>here</p>${STRIP}<details><summary>Spec</summary>`,
    );
  });
});

/**
 * The plan card's careful question moves into the chart only when every tick
 * is one part's own (the captain's reply on this change: "can we reconcile
 * this with that?"); any other question stays where its author wrote it.
 */
describe("carefulTicks", () => {
  const part = (id: string, when?: PlanPart["when"]): PlanPart => ({
    id,
    title: id,
    goal: `Build ${id}.`,
    needs: [],
    ...(when ? { when } : {}),
  });
  const PARTS = [part("guard"), part("sign-in")];
  const GUARD =
    '<label><input type="checkbox" name="careful" value="guard" checked data-inf-recommended> Guard: it decides who signs in</label>';
  const SIGN_IN = '<label><input type="checkbox" name="careful" value="sign-in"> Sign-in</label>';
  const ask = (labels: string) =>
    `<fieldset data-inf-options-only><legend>Which parts get a <em>careful</em> review?</legend>\n${labels}</fieldset>`;

  it("lifts the question out whole: its legend's markup, and each part's label as written", () => {
    const lifted = carefulTicks(
      `<p>Two parts.</p>${ask(`${GUARD}<br>\n${SIGN_IN}`)}<p>After.</p>`,
      PARTS,
    );
    expect(lifted?.body).toBe("<p>Two parts.</p><p>After.</p>");
    expect(lifted?.legend).toBe("Which parts get a <em>careful</em> review?");
    expect(Object.fromEntries(lifted?.ticks ?? [])).toEqual({ guard: GUARD, "sign-in": SIGN_IN });
  });

  it("says Careful review in place of a label's opening part title, which its row already shows", () => {
    const parts = [{ ...part("guard"), title: "Add the sign-in guard" }, part("sign-in")];
    const label =
      '<label><input type="checkbox" name="careful" value="guard" checked data-inf-recommended> Add the sign-in guard: it decides who signs in</label>';
    expect(carefulTicks(ask(`${label}${SIGN_IN}`), parts)?.ticks.get("guard")).toBe(
      '<label><input type="checkbox" name="careful" value="guard" checked data-inf-recommended> <span data-inf-said="{&quot;m&quot;:&quot;planPartCareful&quot;}">Careful review</span>: it decides who signs in</label>',
    );
  });

  it.each([
    [
      "a value that is no part",
      `${GUARD}<label><input type="checkbox" name="careful" value="docs"> Docs</label>`,
      PARTS,
    ],
    ["a part listed twice", `${GUARD}${GUARD}`, PARTS],
    [
      "two names",
      `${GUARD}<label><input type="checkbox" name="other" value="sign-in"> Sign-in</label>`,
      PARTS,
    ],
    ["a radio", '<label><input type="radio" name="careful" value="guard"> Guard</label>', PARTS],
    [
      "a control outside a label",
      '<input type="checkbox" name="careful" value="guard"> Guard',
      PARTS,
    ],
    ["words beside the labels", `<p>Tick any.</p>${GUARD}`, PARTS],
    [
      "a part only some answers build",
      SIGN_IN,
      [part("guard"), part("sign-in", { question: "build-sign-in", values: ["yes"] })],
    ],
  ])("leaves the question as written when it holds %s", (_shape, labels, parts) => {
    expect(carefulTicks(ask(labels), parts)).toBeUndefined();
  });

  it("leaves a part's own when question as written, even when its values name parts", () => {
    const parts = [part("guard"), part("phone", { question: "careful", values: ["guard"] })];
    expect(carefulTicks(ask(GUARD), parts)).toBeUndefined();
  });
});
