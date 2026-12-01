import type { RiskAssessment } from "@shared/risk";
import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { riskExportHtml } from "./cardExportRisk";

const risk: RiskAssessment = {
  declared: {
    blast: { level: "low", why: "one area" },
    behavior: { level: "medium", why: "adds something a person opts into" },
    undo: { level: "low", why: "revert and done" },
    evidence: { level: "high", why: "not shown <b>yet</b>" },
    sensitivity: { level: "low", why: "none" },
    novelty: { level: "medium", why: "new code beside existing" },
    deps: { level: "low", why: "none" },
  },
};

describe("a merge card's risk chart in an exported file", () => {
  it("draws the radar and lists every dimension's level with its line", () => {
    const doc = parseDocument(riskExportHtml(risk));
    const items = DomUtils.findAll((n) => n.name === "li", doc.children).map((li) =>
      DomUtils.textContent(li),
    );
    expect(items).toHaveLength(7);
    expect(items[3]).toContain("not shown <b>yet</b>");
    expect(DomUtils.findAll((n) => n.name === "circle", doc.children)).toHaveLength(7);
    expect(DomUtils.findAll((n) => n.name === "b", doc.children)).toHaveLength(0);
  });
});
