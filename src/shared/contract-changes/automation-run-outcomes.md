# End-to-end automation run delivery states

Adds the `working` and `unresolved` values to an automation run's `delivery` (`inf:automation:history`): `working` while spawned, started or steered tasks run for the fire before any card is offered, and `unresolved` once the one recovery wake also ended without a card, open work or `pass_schedule_run` and the host raised `card-run-missed-<runId>`.
An older view parses `delivery` strictly against the earlier five states, so a home maps `working` to `waiting` and `unresolved` to `sent` in `inf:automation:history` answers to a view that does not list this change, keeping the run's tasks and cards intact.
A newer view on an older home receives only the five states that home writes.
