import { Type } from "typebox";
import { boundTool } from "../session/tools";

/**
 * `pass_schedule_run`: settles a genuinely quiet automation run (own comments,
 * bot status edits, clean scheduled checks) as handled with an explicit reason
 * saved in `schedule_runs.found`, without offering a card. Served only on
 * first-mate turns holding an automation run so ordinary turns pay zero tokens.
 */
export function createPassScheduleRunTool(
  passRun: (input: { reason: string; origin?: string }) => string,
) {
  // i18n-exempt: served to the first mate model, not shown to a person
  return boundTool({
    name: "pass_schedule_run",
    label: "Pass quiet automation run",
    description:
      "Settle a quiet automation run that needs neither a card nor crewmate work, recording why.",
    parameters: Type.Object({
      reason: Type.String({
        description: "Why nothing needed a card or crewmate work",
      }),
      origin: Type.Optional(
        Type.String({
          title: "Automation id or rule#run",
          description: "Which automation run to pass when this turn holds several runs or sources.",
        }),
      ),
    }),
    run: async ({ reason, origin }) => {
      const trimmed = reason.trim();
      if (!trimmed) {
        // i18n-exempt: a refusal served to the first mate, never shown to a person
        throw new Error(
          "A non-empty reason is required saying why this run needed no card or crewmate work.",
        );
      }
      return {
        text: passRun({
          reason: trimmed,
          ...(origin !== undefined ? { origin } : {}),
        }),
      };
    },
  });
}
