<div align="center">
    <img src="assets/icon.svg" title="Pinup" alt="Pinup logo" width="96" />
    <h1>Pinup</h1>
    <p>
        A design canvas for the UI you actually ship, where agents take the review comments.
    </p>
    <p>
        <a href="https://github.com/tomszir/pinup/actions/workflows/check.yml"><img src="https://github.com/tomszir/pinup/actions/workflows/check.yml/badge.svg" alt="Check status" /></a>
        <a href="https://www.npmjs.com/package/@zvirb/pinup-cli"><img src="https://img.shields.io/npm/v/@zvirb/pinup-cli?label=npm" alt="npm version" /></a>
        <a href="LICENSE"><img src="https://img.shields.io/github/license/tomszir/pinup" alt="License: MIT" /></a>
    </p>
</div>

<p align="center">
    <img src="docs/screenshots/1-canvas.png" alt="The Pinup canvas: a UI package's components and screens on one board, two open comments in the panel, and two agents working on them" width="840" />
</p>

> [!NOTE]
> Pinup is in early development. React, Solid, React Native and Astro work today, and so do
> agents from Claude Code, Codex, Gemini CLI, Antigravity and any ACP agent.

## What it does

Every component, screen and state of your UI package sits on one infinite board, in every theme,
language and device size. You don't draw or edit on it. You **pin comments**, the way work goes up
on the wall in a design-school _pin-up_, and an agent picks each one up, changes the code and
answers on the thread. The board updates as it saves.

- **The real components:** boards mount your components straight from the UI package, through
  their own framework, with no iframes and no copies. What's on the canvas is what the app imports.
- **Your CSS as it is:** each artboard reads the page's CSS the way a page would. `body` and
  `:root` rules land on the artboard, width media queries and `vw` / `vh` follow its size, and
  none of it reaches the canvas around it. No iframes, and no rewrite of your styles.
- **Comments an agent can act on:** each one records the board file, the artboard, the `data-ui`
  component chain down to the element, its text, the theme and the language. That's enough to find
  the code without seeing the canvas.
- **Agents on the board:** Claude Code, Codex, Gemini CLI, Antigravity or any ACP agent, one or
  several at once. You watch each one work, its steps in the thread and its cursor on the board,
  and each change waits as a proposal next to yours (with a split **Compare** curtain) until you
  approve it.
- **Jump anywhere (<kbd>⌘K</kbd>):** search boards, artboards, comments, `data-ui` components and
  canvas actions without leaving the keyboard.
- **Play any artboard:** ▶ opens it at 100% over the canvas, with its real controls. Links and
  anchors work, forms run their handlers. Pick a device or drag the frame to any size, switch theme
  and language, and comment on it as on the board. <kbd>Esc</kbd> closes it.
- **Every theme and language, side by side:** switch the whole canvas, or show them all at once.
- **A design system that's checked:** one token contract, contrast checked in every theme, and
  readability checks on what actually rendered, each issue one click from a comment.
- **UI kept separate from the app:** the canvas only ever loads the UI packages, and
  `pinup check` fails the build when UI code reaches for a router, a store or an API.

<table>
    <tr>
        <td width="50%"><img src="docs/screenshots/3-themes.png" alt="The Feed board in the light and the dark theme at once, on the dark canvas" /></td>
        <td width="50%"><img src="docs/screenshots/4-languages.png" alt="The Feed board in English and Latvian side by side" /></td>
    </tr>
</table>

## Get started

Pinup expects the UI in a folder of its own: a package (`packages/ui`) in a monorepo, or
`src/components` in a single app, with props in and events out.

```sh
pnpm add -Dw @zvirb/pinup-cli @zvirb/pinup-react   # or -solid, -react-native, -astro
pnpm pinup init react                            # pinup.config.ts, design/tokens.json, design/comments.json
pnpm pinup agents >> AGENTS.md                   # the review loop and the design rules, for agents
pnpm pinup dev                                   # the canvas
```

Then write a board next to a component:

```tsx
// packages/ui/src/post-card/post-card.pinup.tsx
import { defineBoard } from '@zvirb/pinup-react'
import { posts } from '../fixtures.ts'
import { PostCard } from './post-card.tsx'

export default defineBoard({
  title: 'Post card',
  group: 'Components',
  artboards: [
    { id: 'default', width: 560, render: () => <PostCard post={posts[0]} /> },
    { id: 'mobile', device: 'mobile', render: () => <PostCard post={posts[2]} /> },
  ],
})
```

Comments are pinned to board and artboard ids, so keep those stable and rename titles freely.
`render` gets the artboard's theme, language and size. With one `render` and no `artboards`, a
board shows it on desktop and mobile: `defineBoard({ title: 'Feed', render: () => <Feed /> })`.

To run the canvas inside an app's own Vite server instead, at `/__pinup/`, add `pinup()` from
`@zvirb/pinup-vite` to its plugins: [adding Pinup to an existing Vite app](packages/vite/README.md)
walks through it, start to finish. Add `pinup check` to the repo's checks.
[docs/install.md](docs/install.md) has the details, including installing from a checkout of this
repo.

## Canvas agents

Turn them on in `pinup.config.ts`, and list what they may run without asking:

```ts
agent: { commands: ['pnpm check'] },
```

Every open comment then goes to an agent, which answers on the thread with `pinup reply`. Each
person picks their own CLI, model, pickup mode and parallel proposal copies right in the canvas
(**Comments → Agent**, saved in `.pinup/agent.json`), or with `PINUP_AGENT=codex:gpt-5.5`.

| Backend     | Runs                                        |
| ----------- | ------------------------------------------- |
| Claude Code | `claude -p`, the default                    |
| Codex       | `codex exec`                                |
| Gemini CLI  | `gemini`                                    |
| Antigravity | `agy acp`                                   |
| ACP         | Any agent that speaks Agent Client Protocol |

<p align="center">
    <img src="docs/screenshots/2-thread.png" alt="A comment thread: the reviewer's comment, an agent's answer, the reviewer's reply, and the agent working on it with its steps so far" width="720" />
</p>

With `maxAgents` above 1, each comment gets its own copy of the project. Its change shows on the
board as a proposal next to the current design, and Approve merges it in. [docs/agent.md](docs/agent.md)
covers backends, models, isolation, and what each agent is allowed to do.

## One design system, checked

Every Pinup project has a `design/tokens.json` (W3C DTCG) on the same contract: the same role
names (`surface`, `ink-2`, `accent`, `on-accent`, ...), a 4px space scale, four radii, six type
roles, shadows and motion. The values are your own.

- `pinup tokens` builds them into CSS variables for each theme. The canvas rebuilds on save.
- Each colour's role decides what it's checked against, in every theme: text 4.5:1 on every
  surface, control edges 3:1, each `on-*` colour 4.5:1 on its fill. Nothing under 12px.
- `pinup check` fails on any of that, on a stale `tokens.css`, and on literal colours or off-scale
  radii in UI styles.
- **Checks** on the canvas (<kbd>R</kbd>) audit what actually rendered, in every theme and
  language: contrast against what's really behind the text, text and target size, clipped text,
  line length, missing names and alt text.
- `pinup rules` prints the design rules for agents ([packages/cli/design-rules.md](packages/cli/design-rules.md)).
- **Works with your own design system too:** `pinup init react --existing` skips `tokens.json` and
  keeps your existing CSS (Tailwind, Shadcn, Radix, ...), while `tokens: { contract: 'custom', roles: { ... } }`
  lets you run Pinup's pair-contrast and 12px-floor checks on your own DTCG token names.

<p align="center">
    <img src="docs/screenshots/5-checks.png" alt="The readability checks on the canvas: contrast, text size, target size, clipped text, line length, names and alt text, all clear" width="720" />
</p>

## Frameworks

| Framework    | Package                     | Board files                     | Runs in                     |
| ------------ | --------------------------- | ------------------------------- | --------------------------- |
| React        | `@zvirb/pinup-react`        | `*.pinup.tsx`, render functions | `pinup dev`                 |
| Solid        | `@zvirb/pinup-solid`        | `*.pinup.tsx`, render functions | `pinup dev`                 |
| React Native | `@zvirb/pinup-react-native` | `*.pinup.tsx`, via RN-web       | `pinup dev`                 |
| Astro        | `@zvirb/pinup-astro`        | `*.pinup.ts`, component + props | `astro dev`, at `/__pinup/` |

An adapter is one object, `{ name, mount(target, render, context) => unmount }`, so Vue and Svelte
fit the same contract.

## Commands

| Command                      | Does                                                        |
| ---------------------------- | ----------------------------------------------------------- |
| `pinup dev`                  | The canvas, on a port that stays the same for each checkout |
| `pinup comments`             | What the reviewer pinned, for an agent                      |
| `pinup reply <id> "…"`       | Answer on a thread                                          |
| `pinup resolve <id> "…"`     | Answer and close it                                         |
| `pinup check`                | The UI / app separation and the design system               |
| `pinup tokens`               | Build `design/tokens.json` into CSS                         |
| `pinup doctor`               | Which agent CLIs can run here                               |
| `pinup init`, `pinup agents` | Set up a project, and its instructions for agents           |

## Development

```sh
mise run setup        # tools, dependencies and git hooks
pnpm dev:react         # examples/react on the canvas (also dev:solid, dev:react-native, dev:astro)
pnpm design            # the canvas's own interface, designed on Pinup
pnpm check             # Biome, tsc, Vitest, and pinup check on every example
pnpm screenshots       # the README's screenshots, from the real canvas
pnpm run pack          # every package built for npm, as tarballs in .pack/
```

[docs/architecture.md](docs/architecture.md) explains how it works and the rules that replace
iframe isolation. [CONTRIBUTING.md](CONTRIBUTING.md) has the commit format, [AGENTS.md](AGENTS.md) the repo's layout
and conventions, and
[docs/publishing.md](docs/publishing.md) covers releases.

## License

[MIT](LICENSE)
