# Live voice style applies right away

Revises the served `live-voice-style` action catalog line in `src/shared/liveVoiceStyleActions.ts`.

## What changed and why

- **Home**: the `live-voice-style` catalog line in `src/shared/liveVoiceStyleActions.ts` (served through `app_change`).
- **Change**: replaced "a call open now changes at its next pause." with "a call open now changes right away." to match `openQuietVoice.restyle()` applying voice, pace and wait changes immediately without waiting for a 1.2-second pause.
- **Token delta**: -1 token (no fixed-context growth).
