# Branches on the canvas (prototype)

A worker's changes, rendered next to yours on the one canvas, live, without merging.

## Using it

- A branch is a folder under `.pinup/branches/<id>/` that mirrors the project (a `git worktree`
  has this shape). Optional `branch.json`: `{ "label": "Agent 2 (#5)" }`.
- `pinup dev` finds it. Every board its changes reach gets a **Proposed in <label>** row under
  the board, framed in the agent colour.
- Edits inside the branch hot-reload that row only. Your edits update your rows only.

## How it works

| Step    | Where                 | What                                                                                                                                                                                                                            |
| ------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Changed | `src/branch-graph.ts` | UI files that differ from the project's copy, or exist only in the branch.                                                                                                                                                      |
| Dirty   | `src/branch-graph.ts` | Changed files plus everything that imports them, up to the boards. `import type` doesn't count.                                                                                                                                 |
| Load    | `src/branches.ts`     | Imports from a branch file: dirty targets load from the branch, everything else from the project. One React, one Solid, shared unchanged components.                                                                            |
| Styles  | `src/branch-css.ts`   | The branch's copy of a changed stylesheet is wrapped in `@scope ([data-pinup-branch="<id>"])`. The project's copy is wrapped in `@scope (:root) to (...)`, so it stays out of that branch's artboards. Unchanged CSS is shared. |
| Boards  | `virtual:pinup`       | `branches`: each branch's dirty boards, imported from the branch.                                                                                                                                                               |
| Reload  | `src/vite.ts`         | When the set of changed files moves, the page reloads, because what loads from where changed. Edits within the set are ordinary HMR.                                                                                            |

CSS Modules need nothing extra: their class names are hashed by file path, so a branch's copy of a
`.module.css` gets its own names and the two never meet.

## Known limits

- `@keyframes`, `@font-face` and `@property` stay global (hoisted out of the scope).
- Scoped rules win ties against unscoped ones at equal specificity (scope proximity), so a
  changed stylesheet can reorder a cascade that relied on source order.
- A new dependency installed only in the branch can't load: the project resolves packages.
- Only UI packages are mirrored. Changes to app shells or server code don't show.
- Comments on a proposed artboard are anchored to `<artboard>@<branch>` and don't show on yours.
- Canvas agents with `isolation: 'worktree'` make their copies here and approve-to-merge them
  ([agent.md](agent.md)). A branch with a starting point under `.pinup/base/<id>` is compared
  with it rather than with the project.
