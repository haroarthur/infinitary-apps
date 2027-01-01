# The model turn's command

`infinitary-task-axi turn` ([model turns](../model-turns.md)) differs from the other app tools' commands in two ways,
each a mark on its entry in `src/core/axi/appToolRegistry.ts`.

`inHelpAlone`: the crewmate's prompt shows no line and no call template for it,
since few tasks need it and the prompt's fixed room is every task's (`inPromptLines`).
The command's own help lists it,
and the Programs guide names it.

`answersInTime`: a program reads each answer as JSON,
so the verb answers its own `running` line before its shell's limit.
The channel never puts its answer by,
and never hands it the answer an earlier command left:
that one waits for the next command that is not a turn.

`src/core/axi/channel.modelTurns.test.ts` runs both sides of that limit through the real launcher.
