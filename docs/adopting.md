# Adopting Pinup in Klakkit and NextBytes

Both canvases are where Pinup came from. Klakkit's mounted Solid components with no iframes.
NextBytes' was a reusable package with the comment loop, but it put each page in an iframe.

## Klakkit

Today the UI lives inside `apps/canvas/src/ui`, so `apps/web` (React) can't reuse it.

| Step | Change                                                                                                                                                                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | Pick one UI framework for shared components. The web app is React (TanStack Start + Radix) and the canvas is Solid, so either the canvas UI moves to React or web moves to Solid. Pinup can show both, but sharing needs one.                                 |
| 2    | Move `apps/canvas/src/ui/*` and `screens/*` to `packages/ui/src/`, keeping one folder per component.                                                                                                                                                          |
| 3    | Replace the `VIEWS` table in `canvas/app.tsx` with a `*.pinup.tsx` per screen. The web/phone pairs become two artboards (`device: 'desktop'`, `device: 'mobile'`). Keep the old artboard ids as artboard ids so `design/comments.json` anchors stay findable. |
| 4    | Themes: directions × modes become a theme list, `{ id: 'broadsheet-dark', attributes: { 'data-direction': 'broadsheet', 'data-mode': 'dark' } }`.                                                                                                             |
| 5    | Separate `PostMobile` / `PostWeb` components can merge into one component with `@container` breakpoints, where the layouts differ only by width.                                                                                                              |
| 6    | Delete `apps/canvas`, `packages/comments` and `scripts/comments.ts`. `mise run comments` becomes `pinup comments`.                                                                                                                                            |

Old comment anchors have `direction`/`mode` instead of `theme` and no `board`/`source`. Migrate
them with a one-off script, or resolve them before switching.

## NextBytes

| Step | Change                                                                                                                                                                       |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | `packages/ui` already holds the components. Move the sections and components from `apps/site/src` into it.                                                                   |
| 2    | Replace `packages/canvas` with `@zvirb/pinup-astro`: `integrations: [pinup(config, { layout: './src/layouts/Artboard.astro' })]`.                                            |
| 3    | `*.story.astro` become `*.pinup.ts` boards with `{ component, props, slot }` per artboard. Pages become boards of their sections, with a desktop and a mobile artboard each. |
| 4    | Replace `--nb-vh` with `--pinup-vh`, and `@media` width queries in sections with `@container`.                                                                               |
| 5    | Delete `packages/canvas`. `pnpm comments` becomes `pinup comments`.                                                                                                          |
