# Automation runs require an offered card, active linked work or a typed pass

An automation run can steer an already-running task without an immediate card. The run stays open until it has evidence of an offered card, or the first mate records an explicit quiet pass. A clean turn alone proves neither.

## What the first mate is now told

- Move 3 (`steer`) in `FIRSTMATE_PROMPT_CORE` narrows "no card" to a captain message, and states that an outside wake whose rule asks for a card shows one or steers the active author to show it.
  Home: `FIRSTMATE_PROMPT_CORE` (`src/core/pi/piResources.ts`), growing fixed context by about 25 tokens.
- On turns holding a tracked automation run (`scheduled` with a rule or run, `run-answer-missing`, or a notice/report leading back to an automation run), the seat also serves `pass_schedule_run` (`infinitary-task-axi pass-schedule-run`), which settles a quiet run that needs neither a card nor crewmate work and records `reason` in the run's history (`schedule_runs.found`).
  Home: `createPassScheduleRunTool` (`src/core/pi/passScheduleRunTool.ts`), 0 tokens on ordinary turns.
- When an automation run or its last active linked task ends with neither an offered card since the run fired, active linked work nor `pass_schedule_run`, the host queues one `run-answer-missing` wake asking the first mate to show a card with `origin`, start or steer work for the run, or call `pass_schedule_run` with `origin` and `reason`.
  Home: `NOTICE_WORDS["run-answer-missing"]` (`src/core/orchestrator/noticeWakes.ts`), served only on that recovery wake.
- When a crewmate's task is the last active linked work of an unsettled automation run with no card offered since the run fired, its first `finished` report is refused once so it can offer the card or report `finished` again saying why none is needed.
  Home: `CREWMATE_ANSWER_RUN` (`src/core/orchestrator/runOutcomeDelivery.ts`), served only on that refusal.

## Altered sentences

From `node scripts/served-sentences.ts`:

- Before: `infinitary-crew-axi steer with the guidance; no card.`
  After: `infinitary-crew-axi steer with the guidance; no card on a captain message, while an outside wake whose rule asks for a card shows one or steers the author to show it.`
  Kept: steering work under way on a captain message still puts up no card, while outside wakes whose rule asks for a card show one or steer the active author to show it.
