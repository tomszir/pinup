# Designing the canvas

The canvas's own interface lives in `packages/chrome` as Solid components, and is reviewed on
Pinup itself: `pnpm design`, in Light and Dark.

## Direction: Quiet

Floating islands on a dotted neutral board: closest to Figma, and it gets out of the way. (Studio,
docked dark rails, and Wall, paper and push pins, were explored and dropped.)

- One source: `packages/chrome/tokens.json`, on the same token contract every project uses, built
  to `packages/chrome/src/tokens.css` by `pinup tokens`.
- One set of components: the live canvas (`packages/canvas/src/client`) is built from
  `@zvirb/pinup-chrome`, the same components its boards show. Under `pnpm design` the canvas runs from
  source, so editing a chrome component hot-reloads its board and the live tool together.
- The chrome is themed by `data-pu-theme`, so a project's `data-theme` styles never reach it, and
  its base styles stop at every artboard root but their own.
- Styles are CSS Modules, one `x.module.css` per component, named `pc-<file>__<class>_<hash>` by
  `packages/chrome/css-modules.ts` (the hash is of the path, so a branch's copy never collides).
  Typed by `x.module.d.css.ts` from `packages/chrome/css-types.ts`, kept fresh by `pnpm design`
  and checked by `pnpm check`. One component never styles another's classes: it passes a prop
  (`Artboard status`) or selects `[data-ui="…"]`.
- Icons are `lucide-solid`, imported one by one (`lucide-solid/icons/moon`). No hand-drawn SVG,
  no glyphs standing in for icons.
- Islands (toolbar, panels, popovers) are `radius-lg` with `shadow-md`, inset `space-3` from the
  window. Controls inside are `radius-md`, inset `space-1`, so corners stay concentric (12 = 8 + 4).
  Chips and badges are `radius-sm` or `full`.
- The toolbar is 44px: what you look at on the left (theme, language, each with an "All"), what
  you do on the right (checks, zoom, people, comment mode).
- The agent is a square avatar, not a sparkle: shape tells it apart from people.
- Nothing is dimmed with opacity. Unpicked options lose colour, disabled samples change tokens,
  so every label still reads 4.5:1.
- The canvas's Checks run on its own design: `pnpm design`, press R, and it should read zero.

## Framework for the renderer: Solid

- Fine-grained updates: panning and zooming change one transform, and nothing re-renders.
- Small, with no virtual DOM, and its own runtime never meets the project's: a React project's
  artboards are React roots inside a Solid shell.
- The canvas ships **precompiled**: its JSX can't go through a project's Vite plugins
  (`vite-plugin-solid` and `@vitejs/plugin-react` both claim `.tsx`). `pnpm build` writes
  `packages/canvas/dist/client.{js,css}`, Solid included, with `virtual:pinup` left as an import.
  Projects serve that file. `PINUP_CHROME=source` (set by `pnpm design`) serves the source instead.
- Built with `delegateEvents: false`: a Solid project's boards run their own Solid, and two
  runtimes must not share document-level handlers.
- The prebuilt canvas has no `import.meta.hot`: `virtual:pinup` exports `hot` for it.

## Multi-user

| Today                                  | Proposed                                                                                                                           |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| One `comments.json`, ids `c1, c2, ...` | One file per comment (`design/comments/<ulid>.json`), so two branches never conflict on the same file or id                        |
| No authors                             | `by` from `git config user.name`. Agents are authors too                                                                           |
| A comment is just open or resolved     | Whose turn it is: open, agent replied, **fixed but needs a human OK**, resolved. An agent can't close a human's comment on its own |
| No context                             | Each comment records its branch and commit. The panel shows this branch's comments, and a merged branch's resolved ones fold away  |
| None                                   | Presence: everyone on the same dev server sees cursors and avatars, and the agent shows up while it works a comment                |
| None                                   | Comments can be for the agent or between people. "Hand to agent" turns a conversation into a task                                  |

## Making variants

- **Matrix artboards**: `matrix(id, { rows: { variant: [...] }, cols: { state: [...] }, render })`
  makes a labelled grid from two prop axes, with one line per axis.
- **Duplicate as variant**: Alt-drag an artboard and say what should differ. That becomes a
  comment, and the agent adds the variant to the board file.
- **Explorations**: "try three directions" makes a board of options. People vote, one person
  picks, and the agent applies the pick and deletes the rest.

## No navigation by clicking

- No page tabs or header links. The board is one map.
- Getting around: the **outline** (groups, boards, artboards, comment counts, a dot on what
  changed), **⌘K** (boards, artboards, comments, components, actions) and the **minimap**.
- Links inside artboards never navigate. How screens connect is drawn as **flow arrows** on the
  board ("tap a post → Post").
