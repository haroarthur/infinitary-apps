# Live voice style applies right away

Revises the served `live-voice-style` action catalog line in `src/shared/liveVoiceStyleActions.ts`.

## What changed and why

- **Home**: the `live-voice-style` catalog line in `src/shared/liveVoiceStyleActions.ts` (served through `app_change`).
- **Change**: updated the timing sentence from "a call open now changes at its next pause." to "a call open now changes right away (on an Intel Mac, on the next call)." to match `openQuietVoice.restyle()` applying voice, pace and wait changes immediately without waiting for a 1.2-second pause.
- **Token delta**: +6 tokens (no fixed-context growth in core prompts; `node scripts/served-sentences.ts` reports 0 altered prompt sentences).

## Marked served sentences

- `[changed]` `src/shared/liveVoiceStyleActions.ts` (`live-voice-style.line`): "The current value lists the picked model's speakers and says which settings it takes; a call open now changes at its next pause." -> "The current value lists the picked model's speakers and says which settings it takes; a call open now changes right away (on an Intel Mac, on the next call)."
