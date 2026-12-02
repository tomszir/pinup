# @zvirb/pinup-vite

[Pinup](https://github.com/tomszir/pinup#readme) inside your app's own Vite dev server. Your
components, in every theme and language, appear on one canvas at `/__pinup/`, next to the app,
with no second process. You pin review comments on the canvas, and agents (Claude Code, Codex,
Gemini CLI, Antigravity or any ACP agent) pick them up and change the code. It runs in development
only: `vite build` never sees it.

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { pinup } from '@zvirb/pinup-vite'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), pinup()] })
```

The rest of this page adds Pinup to an existing Vite app, start to finish.

## Before you start

- Node 22.18 or later, and Vite 7 or later.
- React (`@vitejs/plugin-react`) or Solid (`vite-plugin-solid`). For Solid, swap
  `@zvirb/pinup-react` for `@zvirb/pinup-solid` below, and `react` for `solid` in `pinup init`.
- Components that take their data as props and raise events. The canvas renders each component on
  its own, so one that needs a router, a store or an API to render can't go on it. `pinup check`
  keeps it that way.

## 1. Install

```sh
npm install -D @zvirb/pinup-cli @zvirb/pinup-core @zvirb/pinup-react @zvirb/pinup-vite
```

Use `pnpm add -D` or `yarn add -D` with the same packages if that's your package manager. In a
pnpm monorepo, add `-w` to install them at the root.

## 2. Set up the project

Run this where your `package.json` is (the repo root, in a monorepo):

```sh
npx pinup init react
```

It writes:

| File                        | What                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------ |
| `pinup.config.ts`           | Where the UI lives, the themes, the languages, the design tokens, and the agent settings   |
| `design/tokens.json`        | The design tokens: colours, spacing, radii, type. A starter set, yours to change           |
| `design/comments.json`      | The review comments. Commit it: it's the review                                            |
| `src/components/styles.css` | Base styles that import the tokens, written only when there's no `styles.css` there yet    |
| `.gitignore` lines          | `.pinup/` (agents' copies of the project) and `pinup.local.*` (each person's own settings) |

`pinup init` fits the project it runs in:

- **The UI folder** is `src/components` in a single app, or `packages/ui/src` when there's a
  `packages/ui`. Change `boundary.ui` in `pinup.config.ts` if your components live somewhere else.
- **The agent's commands** are the `check`, `lint`, `typecheck` and `test` scripts your
  `package.json` has, run with your package manager. An agent may run these without asking.
- **The config's name** is `pinup.config.mts` instead when your `package.json` isn't
  `"type": "module"` (Node only reads a `.ts` file as ESM under it).

Then build the tokens into CSS:

```sh
npx pinup tokens        # design/tokens.json -> src/components/tokens.css
```

The canvas rebuilds them every time you save `tokens.json`.

## 3. Use the tokens in the app

The canvas loads `src/components/styles.css` for every board (`setup` in the config). The app
needs it too, with a theme on the page:

```ts
// src/main.tsx
import './components/styles.css'
```

```html
<!-- index.html -->
<html lang="en" data-theme="light">
```

The base styles go on `[data-theme]`, not `body`. That's what themes an artboard on the canvas,
where each one sits inside the canvas page rather than in a page of its own.

## 4. Write a board

A board sits next to a component and says what to show of it. Board files are found anywhere in
the UI folder by their name: `*.pinup.tsx`.

```tsx
// src/components/button/button.tsx
import './button.css'

export function Button(props: {
  label: string
  variant?: 'primary' | 'ghost'
  onPress?: () => void
}) {
  return (
    <button
      data-ui="Button"
      className={`button button--${props.variant ?? 'primary'}`}
      onClick={props.onPress}
    >
      {props.label}
    </button>
  )
}
```

```css
/* src/components/button/button.css: every value a token */
.button {
  font: var(--ui-font-label);
  padding: var(--ui-space-2) var(--ui-space-4);
  border-radius: var(--ui-radius-md);
  border: 1px solid transparent;
}
.button--primary {
  background: var(--ui-color-accent);
  color: var(--ui-color-on-accent);
}
.button--ghost {
  background: transparent;
  color: var(--ui-color-ink);
  border-color: var(--ui-color-line-strong);
}
```

```tsx
// src/components/button/button.pinup.tsx
import { defineBoard } from '@zvirb/pinup-react'
import { Button } from './button.tsx'

export default defineBoard({
  title: 'Button',
  group: 'Components',
  artboards: [
    {
      id: 'variants',
      width: 360,
      render: () => (
        <div style={{ display: 'flex', gap: 8, padding: 16 }}>
          <Button label="Save" />
          <Button label="Cancel" variant="ghost" />
        </div>
      ),
    },
  ],
})
```

- **`data-ui`** names the component on its root element. A comment records the chain of these
  names down to what was clicked, which is how an agent finds the code.
- **Board and artboard ids** (`button`, from the file name, and `variants`) are where comments are
  pinned, so keep them stable. Rename titles freely.
- **`render`** gets the artboard's theme, language and size (`({ theme, locale, width, height })`).
  Use `device: 'mobile'` (or `'tablet'`, `'desktop'`) instead of `width` for a screen-sized
  artboard.
- Put the fixtures a board needs (sample posts, users) in a file next to it, so the board and your
  tests can share them.

## 5. Add the plugin

```ts
// vite.config.ts
import react from '@vitejs/plugin-react'
import { pinup } from '@zvirb/pinup-vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), pinup()],
})
```

```sh
npm run dev
```

The app is where it always was, and the canvas is at `/__pinup/` on the same server, for example
`http://localhost:5173/__pinup/`. Saving a component hot-reloads it on the canvas, and editing
`pinup.config.ts` restarts the server.

| Option   | Default     | What                                                                                         |
| -------- | ----------- | -------------------------------------------------------------------------------------------- |
| `base`   | `/__pinup/` | Where the canvas is served                                                                   |
| `agents` | `false`     | Run the canvas agents on this server too. Off so that starting the app never starts an agent |
| `from`   | the cwd     | Where to start looking for `pinup.config.ts` (it's found from there upward)                  |

## 6. Check it in CI

```json
// package.json
"scripts": {
  "check": "pinup check && tsc -b"
}
```

`pinup check` fails when UI code imports the app (`../../App.tsx`), a router or a data layer
(`boundary.forbid`), and when a colour isn't a token, a radius is off the scale, text doesn't
reach 4.5:1 contrast in a theme, or `tokens.css` is out of date. Each problem names the file and
line.

## 7. Review, and let agents do the work

On the canvas, press <kbd>C</kbd> and click anything on an artboard to pin a comment. It's saved
to `design/comments.json` with everything an agent needs to find the code.

To have agents take the comments, run them with the canvas on its own:

```sh
npx pinup doctor                 # which agent CLIs are installed and signed in
npx pinup agents >> AGENTS.md    # tells agents how the review loop and the design rules work
npx pinup dev                    # the canvas, with agents (or: pinup({ agents: true }))
```

Each open comment goes to an agent, which changes the code, runs your checks and answers on the
thread. You watch it work on the board. To pick your own CLI and model without changing the
committed config, write a `pinup.local.ts` (gitignored):

```ts
// pinup.local.ts
import { defineLocalConfig } from '@zvirb/pinup-core/node'

export default defineLocalConfig({ agent: { backend: 'codex', model: 'gpt-5.5' } })
```

With `maxAgents: 3` in the config's `agent`, three work at once, each in its own copy of the
project, and each change waits on the canvas as a proposal until you approve it.
[docs/agent.md](https://github.com/tomszir/pinup/blob/main/docs/agent.md) has the details.

## `pinup()` or `pinup dev`?

Both serve the same canvas from the same config.

|                           | `pinup()` in vite.config        | `pinup dev`                                        |
| ------------------------- | ------------------------------- | -------------------------------------------------- |
| Where                     | `/__pinup/` on the app's server | A server of its own, on a port that stays the same |
| Renders boards with       | The app's plugins and aliases   | `vite` in `pinup.config.ts` only                   |
| Agents                    | With `agents: true`             | Yes                                                |
| Works with a non-Vite app | No                              | Yes (Next, webpack, Expo)                          |

In the app's server, the app's own aliases and plugins apply to the components too, so a board can
quietly come to depend on them. `pinup check` still catches forbidden imports, and `pinup dev`
shows the components without any of the app's setup.

## Troubleshooting

- **The canvas is blank, or text is unstyled.** Check that `setup` in `pinup.config.ts` points at
  your `styles.css`, that it imports `tokens.css`, and that `npx pinup tokens` has run.
- **"Cannot use import statement outside a module".** Your `package.json` isn't
  `"type": "module"`. Rename `pinup.config.ts` to `pinup.config.mts`.
- **A component works in the app but not on the canvas.** It probably reads something only the
  app provides: a router, a context provider, a global store. Pass it in as a prop instead, or
  wrap it in the provider inside the board's `render`.
- **A board doesn't appear.** It must be under a folder in `boundary.ui`, be named `*.pinup.tsx`,
  and `export default defineBoard(...)`.

More: the [README](https://github.com/tomszir/pinup#readme),
[installing in other set-ups](https://github.com/tomszir/pinup/blob/main/docs/install.md), and
[how it works](https://github.com/tomszir/pinup/blob/main/docs/architecture.md).

MIT
