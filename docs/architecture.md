# Architecture

## Shape of a Pinup project

```
apps/web/            the shell: routing, data, state, auth. Imports @acme/ui.
apps/mobile/         another shell over the same UI (Expo), if there is one.
packages/ui/src/     presentational components, one folder each:
  post-card/
    post-card.tsx        data-ui="PostCard", props in, events out
    post-card.css        @container, never width @media
    post-card.pinup.tsx  its board: every variant and state
  screens/feed/...       whole screens, still props-only: data-ui="Screen:Feed"
  fixtures.ts            canvas data
pinup.config.ts      themes, devices, the UI boundary, framework plugins
design/comments.json review comments (committed)
```

## How a canvas comes together

| Step | Where                                     | What happens                                                                                                                                                                                    |
| ---- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `pinup dev` (packages/cli)                | Loads `pinup.config.ts` and starts a Vite server rooted at the project, with the config's framework plugins plus Pinup's. It never reads an app's Vite config.                                  |
| 2    | `virtual:pinup` (packages/canvas/vite.ts) | Globs board files, imports each one (a failure becomes a visible problem, not a blank canvas), and exports them with the client-safe config.                                                    |
| 3    | The page (packages/canvas/client)         | A Solid app made of `@zvirb/pinup-chrome`, prebuilt to `dist/`. Groups boards, lays out artboards per theme and language, and calls each board's `renderer.mount()` into a fresh artboard root. |
| 4    | Adapter (`@zvirb/pinup-react`, ...)       | `createRoot` / `render` per artboard, with an error boundary and an artboard context (theme, size, portal target).                                                                              |
| 5    | HMR                                       | A component edit goes through the framework's own refresh. A board edit re-runs `virtual:pinup`, which hands the new list to the page without a reload. Adding or removing a board reloads.     |

Astro is the exception: `.astro` components only render on the server. The `@zvirb/pinup-astro`
integration adds the same plugin to `astro dev`, loads boards server-side for their metadata, and
serves each artboard at `/__pinup/render/<board>/<artboard>/?locale=…&theme=…`, rendered on
request so `props` functions get the artboard's language and theme. The canvas fetches that HTML,
hoists its styles and scripts once, and mounts the body. Still no iframe.

## What replaces iframe isolation

Without iframes, every artboard shares one document. These rules make that safe, and
`pinup check` enforces the ones it can.

| Iframes gave you                  | Pinup does instead                                                                                                                                                        | Enforced              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| A viewport per artboard           | Each artboard root is a size container (`container: pinup / inline-size`). The canvas turns the app's width `@media` queries into `@container pinup` and `vw` into `cqw`. | Built in (`adaptCss`) |
| `100vh` per artboard              | `--pinup-vh` is the device height; the canvas turns the app's `vh` / `svh` into it. Code of its own can say `var(--pinup-vh, 100svh)`.                                    | Built in (`adaptCss`) |
| A page to hang the theme on       | Theme attributes go on each artboard root, and the app's `html`, `body` and `:root` rules apply there.                                                                    | Built in (`adaptCss`) |
| `position: fixed` inside the page | The artboard root has `contain: layout paint`, so `fixed` is relative to it.                                                                                              | Built in              |
| Portals inside the page           | `useArtboard().portal` is a node inside the artboard. Pass it to Radix `container`, Kobalte `mount`, ...                                                                  | Adapter API           |
| Chrome CSS kept out               | Chrome styles sit in `@scope (.pu-app) to ([data-pinup-root])` and never reach an artboard. The artboard root resets with `all: initial`, in a layer below the app's CSS. | Built in              |
| App CSS kept out of the chrome    | Every app rule is rewritten to match inside an artboard (or on its root) only, in `:where()`, so specificity is unchanged.                                                | Built in (`adaptCss`) |
| An app's window                   | Components that read `window.innerWidth` or `matchMedia` see the canvas window. Take sizes as props or use a ResizeObserver.                                              | Convention            |

The CSS adaptation (`packages/canvas/src/adapt-css.ts`) runs in the canvas page only, as each
stylesheet arrives, so the app's own pages on the same dev server never see it. `adaptCss: false`
in the config turns it off; `boundary.containerQueries: true` makes `pinup check` require
`@container` in the code itself.

## Comments

`design/comments.json` holds `{ version: 1, comments: [...] }`. An anchor is
`{ board, artboard, source, x, y, component[], element, text, theme }`:

- `source`: the board file, where an agent starts.
- `component`: the `data-ui` chain from the artboard root down, e.g. `["Screen:Feed", "PostCard", "Button"]`.
- `element`: a short CSS path from the nearest `data-ui` root to the clicked element.
- `x`, `y`: artboard pixels, the same at any zoom.

The dev server serves `/__pinup/comments` (GET, POST, replies, PATCH status, DELETE) and watches the
file, so `pinup resolve` from a terminal shows up on open canvases at once. Writes are atomic
(temp file, then rename).

## Limits, today

- Packages ship TypeScript source and run on Node 24's type stripping inside a workspace.
  Publishing to npm needs a build step (tsdown) first.
- Astro islands (`client:*`) on artboards are untested. Static components and plain `<script>`
  work.
- React Native goes through react-native-web. Native-only modules need a `.web.tsx` stand-in.
- The mouse wheel pans the board, even over an artboard, so scroll areas inside components don't
  scroll on the canvas.
