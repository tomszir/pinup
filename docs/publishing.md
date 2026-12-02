# Releasing

Every package is published under the `@zvirb` npm organisation, and they all share one version.
Releases are automatic: [release-please](https://github.com/googleapis/release-please) reads the
commits on `main` and publishes when you merge its release PR.

## How a release happens

1. Commits land on `main` with [Conventional Commits](https://www.conventionalcommits.org)
   messages: `feat: …`, `fix: …`, `feat!: …` or a `BREAKING CHANGE:` footer.
2. `.github/workflows/release.yml` keeps a release PR open: the next version, `CHANGELOG.md`, and
   the version in the root and in every published package.json.
3. Merging that PR tags `vX.Y.Z` and makes the GitHub release. The same job then runs
   `pnpm check` and publishes every package to npm at that version, with provenance.

| Commit                      | Before 1.0          | From 1.0 |
| --------------------------- | ------------------- | -------- |
| `fix:`                      | patch (0.1.0→0.1.1) | patch    |
| `feat:`                     | patch (0.1.0→0.1.1) | minor    |
| `feat!:`, `BREAKING CHANGE` | minor (0.1.0→0.2.0) | major    |

`docs:` commits show in the changelog. `refactor:` and `chore:` don't. None of the three makes a
release on its own.

| File                            | What                                                          |
| ------------------------------- | ------------------------------------------------------------- |
| `release-please-config.json`    | One release for the repo, and the package.json files it bumps |
| `.release-please-manifest.json` | The current version: release-please updates it, don't edit it |
| `.github/workflows/release.yml` | The release PR, then the publish                              |
| `.github/workflows/check.yml`   | `pnpm check` and the tarballs, on every push and PR           |

## Setting it up once

1. **An npm token.** On npmjs.com, a granular access token: Packages and scopes "Read and write
   (publish and stage)" on the `@zvirb` scope, and "Bypass two-factor authentication" ticked, or
   npm refuses a publish from CI. Save it as the repository secret `NPM_TOKEN`.
2. **Workflow permissions.** In the repo's Settings → Actions → General, allow GitHub Actions to
   create pull requests, so release-please can open its PR.
3. **Squash merging only**, with the PR title as the commit message: release-please reads the
   commits on `main`, and the `pr-title` check keeps titles in its format.

A release PR made with the default `GITHUB_TOKEN` doesn't trigger `check.yml` itself. The publish
runs `pnpm check` before publishing anyway. For checks on the PR too, give release-please a
personal access token (`token:` in release.yml).

Once every package exists on npm, you can drop the token for
[trusted publishing](https://docs.npmjs.com/trusted-publishers): link each package to the
workflow on npmjs.com, then remove `NPM_TOKEN`.

## What gets published

In the repo, every package runs from its TypeScript source (Node type stripping). Node won't strip
types inside `node_modules`, so npm gets a build:

- `scripts/build-package.ts` compiles a package's `src/` to `dist/` (JS, `.d.ts`, source maps) and
  copies what ships as is (`.astro` pages). Each package runs it as `prepack`.
- `@zvirb/pinup-canvas` builds its canvas page first (`vite build`), into the same `dist/`.
- `publishConfig` in each package.json swaps `exports` and `bin` to `dist/` at pack time, and pnpm
  turns `workspace:*` into the version. The repo itself keeps using `src/`.

| Package                                                   | What                                    |
| --------------------------------------------------------- | --------------------------------------- |
| `@zvirb/pinup-cli`                                        | `pinup`                                 |
| `@zvirb/pinup-core`                                       | Models, config, `loadConfig` (`/node`)  |
| `@zvirb/pinup-canvas`                                     | The canvas, the Vite plugin, the agents |
| `@zvirb/pinup-tokens`                                     | The token contract                      |
| `@zvirb/pinup-vite`                                       | The canvas in an app's own Vite server  |
| `@zvirb/pinup-react`, `-solid`, `-react-native`, `-astro` | Adapters                                |

`@zvirb/pinup-chrome` is private: the canvas page bundles it.

## By hand

0.1.0 was published this way, while GitHub Actions was down. Afterwards, tag the commit
(`vX.Y.Z`), make its GitHub release and set `.release-please-manifest.json` to the version, so
release-please carries on from it.

```sh
pnpm check
pnpm run pack              # builds and packs to .pack/: look inside a tarball or two
pnpm -r --filter './packages/*' --filter '!@zvirb/pinup-chrome' publish --access public
```

To try a build in another project before publishing, install the tarballs from `.pack/`
([install.md](install.md)).
