# Using Pinup in a project

Pinup goes into any project whose UI is in a package (or folder) of its own. There are three ways
to run the canvas, and the same config serves all three.

## 1. Install

Until the packages are on npm, install them from a checkout of this repo:

```sh
# in this repo
pnpm run pack              # builds every package and writes .pack/*.tgz
```

```yaml
# the project's pnpm-workspace.yaml: Pinup's packages all come from the tarballs
overrides:
  "@zvirb/pinup-core": file:../pinup/.pack/zvirb-pinup-core-0.1.0.tgz
  "@zvirb/pinup-canvas": file:../pinup/.pack/zvirb-pinup-canvas-0.1.0.tgz
  "@zvirb/pinup-tokens": file:../pinup/.pack/zvirb-pinup-tokens-0.1.0.tgz
  "@zvirb/pinup-react": file:../pinup/.pack/zvirb-pinup-react-0.1.0.tgz
```

```sh
pnpm add -D ../pinup/.pack/zvirb-pinup-cli-0.1.0.tgz ../pinup/.pack/zvirb-pinup-core-0.1.0.tgz \
  ../pinup/.pack/zvirb-pinup-react-0.1.0.tgz ../pinup/.pack/zvirb-pinup-vite-0.1.0.tgz
```

Once published, this is `pnpm add -D @zvirb/pinup-cli @zvirb/pinup-core @zvirb/pinup-react` (and `@zvirb/pinup-vite` or
`@zvirb/pinup-astro` for option 3 or 4 below). Swap `@zvirb/pinup-react` for your framework's adapter.

## 2. Set it up

```sh
pinup init react           # pinup.config.ts, design/tokens.json, design/comments.json, .gitignore
pinup tokens               # tokens.json -> CSS
pinup agents >> AGENTS.md  # the review loop and design rules, for agents
pinup doctor               # which agent CLIs can run here
```

The config is ESM. Where the root package.json isn't `"type": "module"`, `pinup init` writes
`pinup.config.mts` instead, which Node always reads as ESM (and `pinup.local.mts` works the same
way).

Then add a `*.pinup.tsx` board next to a component (see the README), and `pinup check` to the
project's check script.

## 3. Run the canvas on its own: `pinup dev`

Pinup's own Vite server, at a port stable per checkout. It loads the UI packages and their boards,
never an app, so nothing in an app's config can reach the UI. This works whatever the app is built
with (Vite, Next, webpack, Expo), and it is the only option that runs the agents by default.

## 4. Or inside the app's own Vite server: `@zvirb/pinup-vite`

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
import config from '../../pinup.config.ts'

export default defineConfig({ integrations: [pinup(config)] })
```

The canvas is at `/__pinup/` on `astro dev`, and Astro renders the `.astro` boards server-side.
See `examples/astro`.

## What stays on your machine

| Path              | What                                                        |
| ----------------- | ----------------------------------------------------------- |
| `pinup.local.ts`  | Your own agent backend and model, over the committed config |
| `.pinup/branches` | Agents' copies of the project, one per comment              |
| `.pinup/base`     | Each copy's starting point, for the merge on Approve        |

`pinup init` adds both to `.gitignore`. `design/comments.json` is committed: it's the review.
