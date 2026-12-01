import { escapeHtml } from "@shared/cardBodyMarkup";
import { RISK_LABELS, type RiskAssessment, riskStep, riskTone } from "@shared/risk";
import { radarPoint, riskRadarGeometry } from "../design/cards/riskRadar";

/**
 * A merge card's risk chart as static markup for an exported file (design
 * skill `components/cards/ResponseCard.prompt.md`, "The risk chart"): the same
 * radar the card draws, with every dimension's level and line listed beside
 * it, since a file has no resting on a dot to read them.
 */
export function riskExportHtml(risk: RiskAssessment): string {
  const { cx, cy, radius, axes, width, height } = riskRadarGeometry();
  const ring = (step: number) =>
    axes.map((axis) => radarPoint({ cx, cy }, (radius * step) / 3, axis.angle).join(",")).join(" ");
  const points = axes.map((axis) => ({
    ...axis,
    level: risk.declared[axis.dimension].level,
    at: radarPoint(
      { cx, cy },
      (radius * riskStep(risk.declared[axis.dimension].level)) / 3,
      axis.angle,
    ),
  }));
  const svg = [
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(axes.map((axis) => `${RISK_LABELS[axis.dimension].label}: ${RISK_LABELS[axis.dimension].levels[risk.declared[axis.dimension].level]}`).join(", "))}">`,
    ...[1, 2, 3].map(
      (step) => `<polygon points="${ring(step)}" fill="none" style="stroke:var(--line-1)"/>`,
    ),
    ...axes.map((axis) => {
      const [x, y] = radarPoint({ cx, cy }, radius, axis.angle);
      return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" style="stroke:var(--line-1)"/>`;
    }),
    `<polygon points="${points.map((point) => point.at.join(",")).join(" ")}" stroke-width="1.25" stroke-linejoin="round" style="fill:var(--accent-dim);stroke:var(--accent)"/>`,
    ...points.map(
      (point) =>
        `<circle cx="${point.at[0]}" cy="${point.at[1]}" r="4" stroke-width="1.5" style="fill:var(--${riskTone(point.level)});stroke:var(--bg-2)"/>`,
    ),
    "</svg>",
  ].join("");
  const rows = axes
    .map((axis) => {
      const { label, levels } = RISK_LABELS[axis.dimension];
      const rating = risk.declared[axis.dimension];
      return `<li><strong>${escapeHtml(label)}</strong>: ${escapeHtml(levels[rating.level])}${rating.why ? ` - ${escapeHtml(rating.why)}` : ""}</li>`;
    })
    .join("");
  return `<section data-export-risk>${svg}<ul>${rows}</ul></section>`;
}
