# Working in this repo

Pinup is a design-review canvas: a project's UI packages on an infinite board, with comments
pinned for agents. This repo holds the tool (`packages/`) and one example monorepo per framework
(`examples/`). Start with [README.md](README.md) and [docs/architecture.md](docs/architecture.md).

## Style

- Short bullets and tables, never semicolon-chained paragraphs.
- Comments say why. File headers say what the file is for.
- No section-divider comments (`// --- Group ---`, `/* ==== */`). A file that needs them is
  several files.
- UI follows [packages/cli/design-rules.md](packages/cli/design-rules.md) (`pinup rules`). The
  chrome's values come only from `packages/chrome/tokens.json`.

## Layout

| Path                          | Rule                                                                                                                                                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/core`               | Framework-free and browser-safe, except `src/node.ts`, `store.ts`, `ports.ts` and `load-config.ts`.                                                                                                                                                 |
| `packages/canvas/src/client`  | A Solid app built from `@zvirb/pinup-chrome`, nothing drawn by hand. Logic in plain `.ts` (state, board, anchor, api, audit); `canvas.css` keeps only what the board itself needs, inside its `@scope`. Shipped prebuilt to `dist/` (`pnpm build`). |
| `packages/chrome`             | The canvas's interface as Solid components: props in, events out, no state or fetching. Each has a board. Styles in `x.module.css`. Icons from `lucide-solid` only.                                                                                 |
| `packages/tokens`             | The token contract (`contract.ts`): roles, scales, type, contrast thresholds. Pure, except `src/node.ts`.                                                                                                                                           |
| `packages/canvas/src/vite.ts` | The only place that knows about board discovery and `virtual:pinup`.                                                                                                                                                                                |
| `packages/canvas/src/agent`   | The canvas agents. `runner.ts` knows comments, queues and copies, never a CLI; each CLI is one backend file behind `backend.ts`.                                                                                                                    |
| `packages/vite`               | `pinup()` for an app's vite.config: loads the config, nothing else. Board discovery stays in the canvas.                                                                                                                                            |
| `packages/<framework>`        | Adapters: a `Renderer`, `defineBoard`, `useArtboard`. Nothing else.                                                                                                                                                                                 |
| `examples/<framework>`        | Laid out the way Pinup tells users to: `apps/*` shells, `packages/ui` with boards. Each passes `pinup check`.                                                                                                                                       |

## Commits

Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `!` for breaking): they
decide the next version and the changelog ([docs/publishing.md](docs/publishing.md)). PRs are
squash-merged, so the PR title is the commit on main and must follow the same format. No AI
attribution: no `Co-Authored-By` bot trailers or "Generated with …" lines. `scripts/commit-message.ts`
checks both, in the commit-msg hook and on every PR ([CONTRIBUTING.md](CONTRIBUTING.md)).

## Invariants

- **No iframes.** Artboards mount into the canvas document. Isolation comes from the rules in
  `docs/architecture.md`, not from frames.
- **The comment file format is a contract** (`packages/core/src/comments.ts`). Changing it means a
  `version` bump and a migration.
- **Anchors must be enough for an agent**: board file, artboard, `data-ui` chain, element path,
  text and theme.
- Packages run from TypeScript source with erasable syntax only (Node type stripping): no enums,
  namespaces or parameter properties. npm gets a build (`pnpm run pack`, docs/publishing.md): a
  runtime path to a sibling file must work as `.ts` and `.js`.
- **Every token pairing is contrast-checked.** Never loosen `MIN_TEXT`, `MIN_EDGE` or
  `MIN_SURFACE_STEP` to make a palette pass: fix the palette.
- **Done means** `pnpm check` passes. For canvas changes, also look at an example canvas in light and
  dark, with "All themes" and "All languages" on, and Checks (R) at zero.
- **Ask first** before adding a dependency.
