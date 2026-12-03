// Builds one package for npm: its TypeScript to dist/ as JS with .d.ts, plus the files that ship
// as they are (.astro pages). In the repo, packages run from src/ through Node's type stripping;
// Node won't strip types inside node_modules, so what's published is this build. `publishConfig`
// in each package.json points the published exports at dist/.
//
//   node ../../scripts/build-package.ts            (from a package, via its `prepack`)
import { spawnSync } from 'node:child_process'
import { cpSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const dir = process.cwd()
const repo = resolve(import.meta.dirname, '..')
const out = join(dir, 'dist')
// The canvas page is built into dist/ first (vite build): keep it.
const keep = process.argv.includes('--keep')
if (!keep) rmSync(out, { recursive: true, force: true })

const config = join(dir, 'tsconfig.build.tmp.json')
writeFileSync(
  config,
  JSON.stringify({
    extends: join(repo, 'tsconfig.build.json'),
    compilerOptions: { rootDir: 'src', outDir: 'dist', types: ['node', 'vite/client'] },
    include: ['src/**/*.ts'],
    exclude: ['src/**/*.test.ts', 'src/**/*.d.ts', 'src/client/**'],
  }),
)
const tsc = spawnSync(
  process.execPath,
  [join(repo, 'node_modules/typescript/bin/tsc'), '-p', config],
  {
    cwd: dir,
    stdio: 'inherit',
  },
)
rmSync(config)
if (tsc.status !== 0) process.exit(tsc.status ?? 1)

for (const file of globSync(['src/**/*.astro', 'src/**/*.d.ts'], { cwd: dir })) {
  const target = join(out, file.slice('src/'.length))
  mkdirSync(dirname(target), { recursive: true })
  cpSync(join(dir, file), target)
}

if (globSync('src/data-set.d.ts', { cwd: dir }).length > 0) {
  const indexDts = join(out, 'index.d.ts')
  writeFileSync(
    indexDts,
    `/// <reference path="./data-set.d.ts" />\n${readFileSync(indexDts, 'utf8')}`,
  )
}
