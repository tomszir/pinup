# The canvas agents

Comments you pin on the canvas go to agents, one comment at a time each, and you watch them work
on the board. Claude Code, Codex, Gemini CLI, Antigravity or any ACP agent can do the work, and
several can work at once.

## Turning it on

```ts
// pinup.config.ts (committed)
agent: {
  commands: ['pnpm check', 'pnpm test'], // what an agent may run without asking
}
```

Then pick your own CLI, model, pickup mode (`Off` / `Manual` / `Auto`) and proposal copies right in
the canvas (**Comments → Agent**). Your choices save to `.pinup/agent.json` (gitignored) and apply
live with no server restart.

You can still set a gitignored `pinup.local.ts` or `PINUP_AGENT=gemini pinup dev` (or
`gemini:<model>`, or `off`) for one run, and `pinup doctor` prints CLI readiness in a terminal.

| Option      | Default   | What                                                                                                |
| ----------- | --------- | --------------------------------------------------------------------------------------------------- |
| `backend`   | `claude`  | `claude`, `codex`, `gemini`, `antigravity`, `acp`, or `{ name, protocol, command }` for another CLI |
| `model`     | the CLI's | The default backend's model                                                                         |
| `backends`  |           | Per backend: `{ model, command, args, allow }`, used whenever that backend runs                     |
| `commands`  |           | Shell command prefixes an agent may run. `pinup`, read-only git and `ls` are always allowed         |
| `send`      | `new`     | `new`: every open comment where you spoke last. `manual`: only what you send                        |
| `maxAgents` | `1`       | How many work at once. More than one needs `isolation: 'worktree'`                                  |
| `isolation` | `tree`    | `tree`: edits your files. `worktree`: a copy per comment, approved into the project                 |
| `rotate`    | `12`      | Tree isolation: a fresh session after this many comments                                            |

`pinup dev` runs the agents. Inside an app's own dev server (`@zvirb/pinup-vite`), they run only with
`pinup({ agents: true })`, so starting the app never starts an agent.

## Backends

What each may do without asking depends on the CLI, so the canvas shows it per backend (the
comments panel, and `pinup doctor`).

| Backend       | Runs                                                     | What `commands` means                                                                         |
| ------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `claude`      | `claude -p`, stream-json, one process per session        | `--allowedTools`: edits plus exactly these commands. `backends.claude.allow` adds raw entries |
| `codex`       | `codex exec --json` per turn, `exec resume` to carry on  | Nothing: Codex can't allow single commands. It's sandboxed (`workspace-write`, no network)    |
| `gemini`      | `gemini --output-format stream-json` per turn            | `--allowed-tools run_shell_command(…)`, with `--approval-mode auto_edit` for edits            |
| `antigravity` | Google Antigravity's CLI, over ACP (`agy acp`)           | Pinup answers every permission request: edits inside its folder, these commands only          |
| `acp`         | Any Agent Client Protocol agent (`backends.acp.command`) | Pinup answers every permission request: edits inside its folder, these commands only          |

- `acp` has no default command. Set one, e.g. `['gemini', '--experimental-acp']`, or an ACP adapter
  for Claude Code or Codex. It gives every agent the same rules, enforced by Pinup.
- Codex must be signed in (`codex login`). `pinup doctor` says so when it isn't.
- Antigravity takes its own model ids: `model: 'gemini-4-neon-medium'`. Tested live with `agy`
  1.5.22.
- Gemini support follows Gemini CLI's documented headless mode. It's tested against recorded
  events, not a live run, so check `pinup doctor` and one comment before relying on it.
- `{ name: 'my-claude', protocol: 'claude', command: [...] }` runs another CLI that speaks one of
  the four streams.

On a thread, "Send to …" offers each backend that can run, so one comment can go to Codex while
the rest go to Claude.

## Several agents, in copies

With `maxAgents: 3` (and so `isolation: 'worktree'`):

- Each comment an agent takes gets a copy of the project at `.pinup/branches/<comment>/`: the
  project's files (yours included, committed or not) with `node_modules` linked, not copied.
- The canvas shows its change as **Proposed in Agent 2 · Codex (#14)** under the board, live, next
  to the current design. Its pin reads "Fixed, needs your OK".
- **Approve** copies the change into the project and resolves the comment. A file you changed
  meanwhile is merged three ways (`git merge-file`). If any file conflicts, nothing is applied: the
  conflicted files get markers in the copy and the comment goes back to its agent to settle them.
- **Discard change** drops the copy. The comment stays open.
- Replying sends the comment back to the same agent, in the same copy, resuming its session.
- Two agents never work on the same board at once. The rest of the queue waits.

`.pinup/base/<comment>/` keeps each copy's starting point, the merge base. A copy is compared with
it, not with the project, so your later edits don't show as its change. Both folders are
gitignored (`pinup init` adds the lines).

## What you see

| Where     | What                                                                                                      |
| --------- | --------------------------------------------------------------------------------------------------------- |
| Pin       | Dashed in the agent colour when queued, a ring going out while working, a check when it waits for your OK |
| Artboard  | Each agent's cursor next to its pin: `Agent 2 · on #11`                                                   |
| Thread    | Its last steps (files read and edited, commands, what it says), who it is, and Stop                       |
| The board | Its edits as it saves them: in place (tree), or in its proposal row (worktree)                            |
| Toolbar   | An avatar per agent with a session up                                                                     |
| Panel     | Which backend runs, what it may do, and the last error                                                    |

When it is done it answers on the thread (`pinup reply`, signed `Agent 2 · Codex`). It never
resolves: you **Approve**, or reply, and your reply goes back to it as the next thing to do.

## How it works

| File                                           | What                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `packages/canvas/src/agent/runner.ts`          | Workers, the queue, scheduling, replies, approve and discard. Knows no CLI                             |
| `packages/canvas/src/agent/backend.ts`         | The contract a CLI is driven through: `check()`, `open()`, and a session's `turn()`                    |
| `claude.ts`, `codex.ts`, `gemini.ts`, `acp.ts` | One CLI each: its command line, its events as steps, its permissions                                   |
| `copies.ts`                                    | Worktree isolation: making copies, what changed, the three-way merge                                   |
| `brief.ts`                                     | What every agent is told, and each comment's message                                                   |
| `http.ts`                                      | `GET /__pinup/agent`, `POST …/send/<id>[?backend=]`, `…/stop/<id>`, `…/approve/<id>`, `…/discard/<id>` |

- The runner watches the comments file: an open comment whose last message is yours is queued,
  once per thing you said. Saves through the canvas tell it directly, so none is missed.
- In a copy, `pinup reply` writes to the real comments file: the runner sets `PINUP_COMMENTS` and
  `PINUP_AGENT_NAME` for the agent's process.
- Status goes to the canvas over Vite's HMR socket (`pinup:agent`).
- Adding a CLI is one file with an `AgentBackend`, and a line in `registry.ts`.

## Limits

- Tree isolation: the agent works in your tree, alongside you, and can edit the file you're in.
- A copy can't install packages: it resolves them from the project.
- The canvas shows a copy's changes to UI packages. Changes elsewhere (an app, a script) are merged
  on Approve but not shown.
