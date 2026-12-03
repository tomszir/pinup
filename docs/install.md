# Using Pinup in a project

Pinup goes into any project whose UI is in a package (or folder) of its own. There are three ways
to run the canvas, and the same config serves all three.

## 1. Install

```sh
pnpm add -D @zvirb/pinup-cli @zvirb/pinup-core @zvirb/pinup-react   # -w at a pnpm monorepo's root
```

Swap `@zvirb/pinup-react` for your framework's adapter, and add `@zvirb/pinup-vite` or
`@zvirb/pinup-astro` for option 4 or 5 below. Adding Pinup to an existing Vite app, start to
finish, is its own guide: [packages/vite/README.md](../packages/vite/README.md).

## 2. Set it up

```sh
pinup init react             # pinup.config.ts, design/, a starter styles.css, .gitignore
pinup init react --existing  # skip tokens.json and styles.css when you already have a design system
pinup tokens                 # tokens.json -> CSS (when using tokens)
pinup agents >> AGENTS.md    # the review loop and design rules, for agents
pinup doctor                 # which agent CLIs can run here
```

`pinup init` fits the project: the UI in `packages/ui/src` when there's a `packages/ui`, else
`src/components`; the agent's commands from the package.json's `check`, `lint`, `typecheck` and
`test` scripts; and `pinup.config.mts` instead of `.ts` where the package.json isn't
`"type": "module"`, since Node only reads a `.ts` file as ESM under it.

Then add a `*.pinup.tsx` board next to a component (see the README), and `pinup check` to the
project's check script.

## 3. Run the canvas on its own: `pinup dev`

Pinup's own Vite server, at a port stable per checkout. It loads the UI packages and their boards,
never an app, so nothing in an app's config can reach the UI. This works whatever the app is built
with (Vite, Next, webpack, Expo), and it is the only option that runs the agents by default.

## 4. Or inside the app's own Vite server: `@zvirb/pinup-vite`

The whole walk-through is in [packages/vite/README.md](../packages/vite/README.md). In short:

```ts
// apps/web/vite.config.ts
import { pinup } from '@zvirb/pinup-vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), pinup()] })
```

- The canvas is at `/__pinup/`, next to the app, with no second process.
- `pinup.config.ts` is found from Vite's root upward. Editing it, or `pinup.local.ts`, restarts the
  server.
- The app's framework plugin renders the boards: `vite` in pinup.config.ts is ignored here.
- The app's own aliases and plugins apply to the UI too, so a board can quietly come to depend on
  them. `pinup check` still fails on forbidden imports, and `pinup dev` shows the UI without them.
- Agents only run with `pinup({ agents: true })`.
- Dev only: `vite build` never sees it.

`examples/react/apps/web` runs this way: `pnpm --filter @chirp/web dev`, then open `/__pinup/`.

## 5. Or inside Astro: `@zvirb/pinup-astro`

```ts
// astro.config.ts
import { pinup } from '@zvirb/pinup-astro'

export default defineConfig({ integrations: [pinup()] })
```

The canvas is at `/__pinup/` on `astro dev`, and Astro renders the `.astro` boards server-side.
`pinup()` finds `pinup.config.ts` from the site upward and restarts `astro dev` when it changes.
The site's global CSS (element defaults, fonts, tokens) goes in the config's `setup`, which the
canvas loads once for every artboard:

```ts
// pinup.config.ts
setup: ['packages/ui/src/styles/base.css'],
```

A board names its component once and gets an artboard per device (desktop and mobile unless it
says `devices`). `props` can be a function of the artboard's language and theme, so the board
follows the canvas's switchers and shows every language side by side:

```ts
// packages/ui/src/hero/hero.pinup.ts
import { defineBoard } from '@zvirb/pinup-astro'
import Hero from './Hero.astro'

export default defineBoard({ title: 'Hero', component: Hero, props: ({ locale }) => ({ locale }) })
```

List `artboards` for variants instead: `[{ id: 'quiet', width: 320, props: { variant: 'quiet' } }]`,
each falling back to the board's `component`, `props` and `slot`. Pass `layout` to `pinup()` to
wrap every artboard in an Astro layout of your own. See `examples/astro`.

## What stays on your machine

| Path              | What                                                        |
| ----------------- | ----------------------------------------------------------- |
| `pinup.local.ts`  | Your own agent backend and model, over the committed config |
| `.pinup/branches` | Agents' copies of the project, one per comment              |
| `.pinup/base`     | Each copy's starting point, for the merge on Approve        |

`pinup init` adds both to `.gitignore`. `design/comments.json` is committed: it's the review.

## Before a release: from a checkout

To try a change in another project before it's on npm, pack this repo and install the tarballs:

```sh
pnpm run pack   # in this repo: every package built, as .pack/*.tgz
```

```yaml
# the project's pnpm-workspace.yaml: Pinup's packages all come from the tarballs
overrides:
  "@zvirb/pinup-core": file:../pinup/.pack/zvirb-pinup-core-0.1.0.tgz
  "@zvirb/pinup-canvas": file:../pinup/.pack/zvirb-pinup-canvas-0.1.0.tgz
  "@zvirb/pinup-tokens": file:../pinup/.pack/zvirb-pinup-tokens-0.1.0.tgz
  "@zvirb/pinup-react": file:../pinup/.pack/zvirb-pinup-react-0.1.0.tgz
```

Then `pnpm add -D` the `cli`, `core`, adapter and `vite` tarballs the same way.

## Your name and logo

The toolbar shows the config's `name` and, with `logo`, the project's mark instead of Pinup's pin.
The logo is the canvas tab's icon too:

```ts
// pinup.config.ts
name: 'NextBytes',
logo: 'design/logo.svg', // a file in the project (SVG, PNG, ...), or a URL; square reads best
```
