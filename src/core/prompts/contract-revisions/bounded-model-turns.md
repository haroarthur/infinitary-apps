# Bounded model turns

A program a crewmate runs, such as an evaluation that counts its own turns, had no supported way to ask one named model one question on the app's own sign-ins: `ask()` inside a Program picks its model and may ask again, and a provider's own command needs its own sign-in.

What changed for a crewmate:

- `infinitary-task-axi turn` sends one prompt to one named model, once, with no tools, and answers one line of JSON. Home: the `model_turn` tool's own description, read through `infinitary-task-axi --help` and `infinitary-task-axi turn --help`.
- The Programs skill's `ask()` line says to use that command for a fixed model, one request and the measured tokens. Home: the Programs crew skill, read on demand.

The crewmate's prompt does not name the verb (`inHelpAlone` in its registry entry), since few tasks need it and the command's own help lists it, so the crewmate's fixed context is the same size.
An unsafe data reader, whose words anyone can write, does not hold it.
The first mate's served text is unchanged: no tool description, parameter, wake or core line moves.
