// `pinup init`: a starter pinup.config.ts, design/tokens.json (the Pinup token contract, ready to
// make your own) and design/comments.json at the monorepo root, and the .gitignore lines for what
// stays on one machine: agents' copies (.pinup/) and each person's pinup.local.ts.
//
// With `--existing` (or `--no-tokens`), projects that already have a design system (Tailwind,
// Shadcn, Radix, CSS variables) keep their own styles and skip tokens.json.
//
// It fits the project it's run in: the UI in packages/ui/src (a monorepo) or src/components (a
// single app), the agent's commands from the package.json scripts in the project's own package
// manager, and a starter styles.css when there isn't one. The config is ESM: Node reads a .ts
// file as ESM only under `"type": "module"`, so anywhere else it's pinup.config.mts.
import {
  appendFileSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const STARTER = fileURLToPath(import.meta.resolve('@zvirb/pinup-tokens/starter/tokens.json'))

const TEMPLATES: Record<string, { imports: string; plugins: string }> = {
  react: { imports: "import react from '@vitejs/plugin-react'\n", plugins: 'react()' },
  solid: { imports: "import solid from 'vite-plugin-solid'\n", plugins: 'solid()' },
  'react-native': {
    imports:
      "import react from '@vitejs/plugin-react'\nimport { reactNative } from '@zvirb/pinup-react-native/vite'\n",
    plugins: 'react(), reactNative()',
  },
}

export interface InitOptions {
  /** Skip Pinup's starter tokens.json and styles.css for projects with an existing design system. */
  existing?: boolean | undefined
}

export function init(framework = 'react', cwd = process.cwd(), options: InitOptions = {}): number {
  const hasConfig = CONFIG_NAMES.find((name) => existsSync(resolve(cwd, name)))
  if (hasConfig !== undefined) {
    console.error(`${hasConfig} already exists.`)
    return 1
  }
  const pkg = readPackage(cwd)
  const name = pkg?.type === 'module' ? 'pinup.config.ts' : 'pinup.config.mts'
  const path = resolve(cwd, name)
  const ui = uiDir(cwd)
  const commands = agentCommands(cwd, pkg)
  const existing = options.existing === true
  if (framework === 'astro') {
    console.log(
      "Astro: add `pinup(config)` from '@zvirb/pinup-astro' to your site's astro.config integrations.",
    )
  }
  const template = TEMPLATES[framework] ?? TEMPLATES['react']
  if (template === undefined) return 1
  const sheet = existing ? existingStylesheet(cwd, ui) : `${ui}/styles.css`
  const setupLine =
    sheet !== undefined
      ? `  setup: ['${sheet}'],\n`
      : `  // setup: ['src/index.css'], // global CSS, fonts or theme sheets loaded once for every board\n`
  const tokensBlock = existing
    ? ''
    : `  // design/tokens.json -> ${ui}/tokens.css, imported by styles.css.\n  tokens: { source: 'design/tokens.json', css: '${ui}/tokens.css', prefix: 'ui' },\n`
  writeFileSync(
    path,
    `import { defineConfig } from '@zvirb/pinup-core'
${framework === 'astro' ? '' : template.imports}
export default defineConfig({
  name: '${projectName(pkg).replace(/[\\']/g, '\\$&')}',
  // Where the UI lives: components that take props and raise events, and their *.pinup.tsx boards.
  boundary: { ui: ['${ui}'] },
${setupLine}  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
  ],
${tokensBlock}  locales: [{ id: 'en', label: 'English' }],
  // Canvas agents: pick your CLI, model and mode right in the canvas (Comments -> Agent).
  agent: {
    commands: [${commands.map((c) => `'${c}'`).join(', ')}], // what an agent may run without asking
  },${framework === 'astro' ? '' : `\n  vite: { plugins: [${template.plugins}] },`}
})
`,
  )
  mkdirSync(resolve(cwd, 'design'), { recursive: true })
  const comments = resolve(cwd, 'design/comments.json')
  if (!existsSync(comments)) writeFileSync(comments, '{\n  "version": 1,\n  "comments": []\n}\n')
  let wroteStyles = false
  if (!existing) {
    const tokens = resolve(cwd, 'design/tokens.json')
    if (!existsSync(tokens)) copyFileSync(STARTER, tokens)
    const styles = resolve(cwd, ui, 'styles.css')
    wroteStyles = !existsSync(styles)
    if (wroteStyles) {
      mkdirSync(resolve(cwd, ui), { recursive: true })
      writeFileSync(styles, STYLES)
    }
  }
  ignore(cwd, ['.pinup/', 'pinup.local.*'])
  const wrote = [
    name,
    ...(existing ? [] : ['design/tokens.json']),
    'design/comments.json',
    ...(wroteStyles ? [`${ui}/styles.css`] : []),
  ]
  const next = existing
    ? 'a board next to a component, then `pinup dev`.'
    : '`pinup tokens`, then a board next to a component, then `pinup dev`.'
  console.log(`Wrote ${wrote.join(', ')}.\nNext: ${next}`)
  return 0
}

/** The base styles, on the theme attribute: an artboard is themed by it, not by <body>. */
const STYLES = `@import './tokens.css';

[data-theme] {
  background: var(--ui-color-bg);
  color: var(--ui-color-ink);
  font: var(--ui-font-body);
}
[data-theme='light'] {
  color-scheme: light;
}
[data-theme='dark'] {
  color-scheme: dark;
}
`

const CONFIG_NAMES = ['pinup.config.ts', 'pinup.config.mts', 'pinup.config.js', 'pinup.config.mjs']

interface PackageJson {
  name?: string
  type?: string
  scripts?: Record<string, string>
}

function readPackage(cwd: string): PackageJson | undefined {
  try {
    return JSON.parse(readFileSync(resolve(cwd, 'package.json'), 'utf8')) as PackageJson
  } catch {
    return undefined
  }
}

/** A monorepo's UI package if there is one, else the app's own components folder. */
function uiDir(cwd: string): string {
  if (existsSync(resolve(cwd, 'packages/ui'))) return 'packages/ui/src'
  if (existsSync(resolve(cwd, 'src'))) return 'src/components'
  return 'packages/ui/src'
}

/** A global stylesheet the project already has, for `--existing` projects. */
function existingStylesheet(cwd: string, ui: string): string | undefined {
  const candidates = [
    `${ui}/styles.css`,
    `${ui}/index.css`,
    'src/index.css',
    'src/app.css',
    'src/globals.css',
    'src/styles.css',
    'app/globals.css',
  ]
  return candidates.find((candidate) => existsSync(resolve(cwd, candidate)))
}

/** The project's own checks, as its package manager runs them. */
function agentCommands(cwd: string, pkg: PackageJson | undefined): string[] {
  const manager = existsSync(resolve(cwd, 'pnpm-lock.yaml'))
    ? 'pnpm'
    : existsSync(resolve(cwd, 'yarn.lock'))
      ? 'yarn'
      : existsSync(resolve(cwd, 'bun.lock')) || existsSync(resolve(cwd, 'bun.lockb'))
        ? 'bun'
        : 'npm'
  const scripts = ['check', 'lint', 'typecheck', 'test'].filter(
    (s) => pkg?.scripts?.[s] !== undefined,
  )
  return scripts.map((s) =>
    manager === 'npm' || manager === 'bun' ? `${manager} run ${s}` : `${manager} ${s}`,
  )
}

/** `@scope/my-app` -> `my-app`. */
function projectName(pkg: PackageJson | undefined): string {
  return pkg?.name?.replace(/^@[^/]+\//, '') || 'My project'
}

function ignore(cwd: string, lines: string[]) {
  const path = resolve(cwd, '.gitignore')
  const current = existsSync(path) ? readFileSync(path, 'utf8') : ''
  const have = new Set(current.split('\n').map((line) => line.trim()))
  const missing = lines.filter((line) => !have.has(line))
  if (missing.length === 0) return
  const lead = current === '' || current.endsWith('\n') ? '' : '\n'
  appendFileSync(
    path,
    `${lead}# Pinup: agents' copies, and each person's own settings\n${missing.join('\n')}\n`,
  )
}
