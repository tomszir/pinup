# Contributing

```sh
mise run setup   # node, pnpm and lefthook; dependencies; git hooks
pnpm check       # what CI runs: Biome, tsc, Vitest, pinup check on every example
```

[AGENTS.md](AGENTS.md) has the layout, the rules the code keeps, and the design rules.

## Commits and PRs

- **Conventional Commits:** `type(scope): summary`, for example
  `fix(canvas): keep the thread open while an agent works`. Types: `feat`, `fix`, `perf`,
  `refactor`, `docs`, `test`, `build`, `ci`, `chore`, `revert`. `!` after the type, or a
  `BREAKING CHANGE:` footer, for a breaking change. Summary lowercase, no trailing period, header
  72 characters at most.
- **One change per PR.** Commits inside a PR can be anything: PRs are squash-merged under the PR
  title, so the title is what lands on `main`, and it's checked on every PR.
- **No AI attribution:** no `Co-Authored-By` bot trailers, no "Generated with …" lines.
- The commit-msg hook (`lefthook.yml`) checks the same rules locally:
  `node scripts/check-commit-msg.ts` does the work.

## Releases

The commit types on `main` decide the next version: release-please keeps a release PR open, and
merging it publishes to npm ([docs/publishing.md](docs/publishing.md)). Put `Release-As: x.y.z`
at the end of a PR description to choose the version yourself.
