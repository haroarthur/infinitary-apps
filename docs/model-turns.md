# Bounded model turns

A program in a crewmate's shell, such as an evaluation that counts its own turns, can ask one named model one question through the accounts the app already holds.
It never reads a key or a sign-in, never starts one, and never needs the provider's own command signed in beside the app's.

```
infinitary-task-axi turn --id arm-a-turn-1 --model openai-codex/gpt-6.2-sol --instructions "Answer with one SQL statement." --prompt "How many rows does the orders table hold?"
```

A long prompt goes in a file as the whole call: `--input @call.json`.
The command prints one line of JSON, `modelTurnSchema` (`src/shared/modelTurn.ts`):

| Field | Says |
| --- | --- |
| `id`, `model`, `effort` | The turn's own id, the model that was asked and the effort it was asked at; no other model ever answers in its place. |
| `state` | `answered`, `failed`, `running` (no answer yet: the same call again waits for it) or `unknown` (the app stopped after the request may have gone out). |
| `text`, `stop` | The model's words, and whether it ended by itself (`end`) or ran out of room (`length`). |
| `usage` | The tokens the provider reported: `input` without the cached ones, `cacheRead`, `cacheWrite`, `output` with the reasoning in it, and `reasoning`. A count the provider left out is null, never zero (`src/core/pi/usagePresence.ts`). |
| `requests` | How many requests went out: 0 or 1, or null while that is not known. |
| `reason` | Why a turn failed: `limit`, `sign-in`, `too-long`, `tool-call`, `timeout`, `interrupted` or `provider`. |

A turn is one turn: a loop, its count, its budget and the tools its own code runs between turns are the caller's.
`ask()` inside a program (`docs/programs.md`) differs: the app picks its model and may ask again.

## One request

`runOneRequest` (`src/core/pi/oneRequestTurn.ts`) runs the turn as a one-turn Pi session with no tools, on the account's own runtime (`hostedToolSession.ts`).
The request holds the prompt and the instructions alone, never Pi's own context, a working folder or the crewmate's conversation.

Pi can send a request again in four places,
and each is off for a turn:
the session's retry,
the adapter's own retries,
the ChatGPT adapter's move from its WebSocket to plain HTTP,
and the agent loop's next request after a tool call.
The request also goes out through a `fetch` that refuses a second one, so a retry Pi adds later stops at the wire.
That is why a model is refused when its requests do not pass through that `fetch` or its counts cannot be read (`holdsToOneRequest`):
Amazon Bedrock,
which sends through the AWS client,
and a custom connection,
which sends through its own pinned transport.
Claude and Antigravity are refused because each runs through its own program, which the app cannot hold to one request.

An account's sign-in renews as it does for every session, inside the account's runtime; that is no request to the model.

## Before anything is sent

`ModelTurns` (`src/core/session/modelTurns.ts`) refuses,
in words that end "Nothing was sent.",
a model whose requests cannot be held to one (above),
a model no connected account serves,
a model at premium that the task has no ask for (the rule a program's parts follow,
`namedPremiumUnasked`),
an effort the model does not offer,
and an account that does not open.
The account is the one a crewmate on that model would get (`AccountSelector.pickForSpawn`), and its choice is recorded and its turn among the accounts taken only once nothing is left to refuse.
The turn's tokens go on the usage ledger under the task, and a limit the provider answers with is noted on the account, as a crewmate's are.

## One id, one turn

The id is the caller's, and its turn is kept in `crewmates/<taskId>/turns/<id>.jsonl` on the first mate's computer (`crewmateTurnsDir`).
A `running` line is on the disk before the request goes out, and the answer's line follows it.
So the same call again waits for a turn that is under way, reads back one that ended, and answers `unknown` for one the app's own stop cut off, and none of them sends again.
The same id with another model, effort, prompt or instructions is refused; a new attempt is a new id.
The folder goes a week after the task closes, with the task's other leftover files (`docs/task-retention.md`).

The record and the answer hold no account id, token, folder or provider message: a failure is its typed `reason` alone.

## Waiting

A turn may take as long as 10 minutes (`ONE_REQUEST_TIMEOUT_MS`), and a shell command may not.
The command answers `running` once 45 seconds pass (`MODEL_TURN_WAIT_MS`), or sooner when its shell's own limit comes first, and the turn runs on at the home.
Its verb is marked `answersInTime` (`src/core/axi/appToolRegistry.ts`):
the task channel neither puts its answer by for another command nor hands it one,
so each line of JSON a program reads is its own turn's (`docs/axi-commands/model-turn-command.md`).

A caller runs the same call until `state` is not `running`:

```sh
while :; do
  answer=$(infinitary-task-axi turn --input @call.json) || exit 1
  case $answer in *'"state":"running"'*) ;; *) break ;; esac
done
```

## Who holds it

Every crewmate holds it as a command but an unsafe data reader, whose words anyone can write.
A crewmate on a computer that runs work asks its home over `inf:work:model-turn`,
so the turn runs on the home's account.
The prompt does not name the verb, since few tasks need it (`inHelpAlone`): the command's help and the Programs guide do.

Two setups stay out, for reasons `docs/principles.md`, "A new feature works in every setup", lists:

- **A sign-in kept on a computer that runs work.**
  A model only that sign-in serves is refused,
  even for a task running there:
  the sign-in never leaves its computer (owns),
  and the record that makes an id send once is the first mate's computer's alone (one record).
- **A home or a computer without the `model-turns` change.**
  Its crewmates do without the command (older, `src/shared/contract-changes/model-turns.md`).

## Tests

`src/core/session/modelTurns.test.ts` runs the service over Pi's real ChatGPT adapter against a loopback stand-in, whose request log is what was sent.
`src/core/pi/oneRequestTurn.test.ts` runs every other protocol's real adapter against an overloaded service and reads one request from each.
`src/core/axi/channel.modelTurns.test.ts` holds the shell's limit, and `tests/e2e/model-turn.spec.ts` the whole way from a crewmate's shell to the provider and back.
