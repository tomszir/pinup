// `pinup init`: a starter pinup.config.ts, design/tokens.json (the Pinup token contract, ready to
// make your own) and design/comments.json at the monorepo root, and the .gitignore lines for what
// stays on one machine: agents' copies (.pinup/) and each person's pinup.local.ts.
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

export function init(framework = 'react', cwd = process.cwd()): number {
  const path = resolve(cwd, 'pinup.config.ts')
  if (existsSync(path)) {
    console.error('pinup.config.ts already exists.')
    return 1
  }
  if (framework === 'astro') {
    console.log(
      "Astro: add `pinup(config)` from '@zvirb/pinup-astro' to your site's astro.config integrations.",
    )
  }
  const template = TEMPLATES[framework] ?? TEMPLATES['react']
  if (template === undefined) return 1
  writeFileSync(
    path,
    `import { defineConfig } from '@zvirb/pinup-core'
${framework === 'astro' ? '' : template.imports}
export default defineConfig({
  name: 'My project',
  boundary: { ui: ['packages/ui/src'] },
  setup: ['packages/ui/src/styles.css'],
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
  ],
  // design/tokens.json -> packages/ui/src/tokens.css. Import it from styles.css.
  tokens: { source: 'design/tokens.json', css: 'packages/ui/src/tokens.css', prefix: 'ui' },
  locales: [{ id: 'en', label: 'English' }],
  // Canvas agents: open comments go to them, and they answer on the thread. The backend is each
  // person's choice: pinup.local.ts, or PINUP_AGENT=codex. \`pinup doctor\` says what can run.
  agent: {
    backend: 'claude', // 'claude' | 'codex' | 'gemini' | 'antigravity' | 'acp'
    commands: ['pnpm check'], // what an agent may run without asking
    // maxAgents: 3, // several at once, each in its own copy, approved into the project
  },${framework === 'astro' ? '' : `\n  vite: { plugins: [${template.plugins}] },`}
})
`,
  )
  mkdirSync(resolve(cwd, 'design'), { recursive: true })
  const comments = resolve(cwd, 'design/comments.json')
  if (!existsSync(comments)) writeFileSync(comments, '{\n  "version": 1,\n  "comments": []\n}\n')
  const tokens = resolve(cwd, 'design/tokens.json')
  if (!existsSync(tokens)) copyFileSync(STARTER, tokens)
  ignore(cwd, ['.pinup/', 'pinup.local.*'])
  console.log(
    'Wrote pinup.config.ts, design/tokens.json and design/comments.json.\nNext: `pinup tokens`, then `pinup agents >> AGENTS.md`.',
  )
  return 0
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
