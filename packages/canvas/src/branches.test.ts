import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { scopeAwayFrom, scopeToBranch } from './branch-css.ts'
import { branchFiles } from './branch-graph.ts'

describe('branch CSS', () => {
  const css = `@import "./tokens.css";\n:root { --x: 1px; }\n.card { padding: 4px; }\n@keyframes in { from { opacity: 0 } }\n@media (prefers-reduced-motion: reduce) { .card { transition: none; } }\n`

  it("scopes a branch's copy to its artboards, globals hoisted", () => {
    const out = scopeToBranch(css, 'c5')
    expect(out.startsWith('@import "./tokens.css";')).toBe(true)
    expect(out).toContain('@keyframes in')
    expect(out.indexOf('@keyframes')).toBeLessThan(out.indexOf('@scope'))
    expect(out).toContain('@scope ([data-pinup-branch="c5"]) {')
    expect(out).toContain(':scope { --x: 1px; }')
    expect(out).toContain('@media (prefers-reduced-motion')
  })

  it("keeps the project's copy out of the branches that changed it", () => {
    expect(scopeAwayFrom('.card { padding: 4px; }', ['c5', 'c6'])).toContain(
      '@scope (:root) to ([data-pinup-branch="c5"], [data-pinup-branch="c6"]) {',
    )
  })
})

describe('branch files', () => {
  const tree = (base: string, files: Record<string, string>) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(base, path)), { recursive: true })
      writeFileSync(join(base, path), text)
    }
  }
  const project = {
    'ui/card/card.tsx': "import '../button/button.tsx'\nimport './card.css'\n",
    'ui/card/card.css': '.card {}',
    'ui/card/card.pinup.tsx': "import './card.tsx'\n",
    'ui/button/button.tsx': '',
    'ui/button/button.pinup.tsx': "import './button.tsx'\n",
    'ui/data.ts': "import type { Card } from './card/card.tsx'\n",
  }

  it('loads what changed and its importers from the branch, and nothing else', async () => {
    const root = mkdtempSync(join(tmpdir(), 'pinup-root-'))
    const branch = mkdtempSync(join(tmpdir(), 'pinup-branch-'))
    tree(root, project)
    tree(branch, { ...project, 'ui/card/card.css': '.card { padding: 8px }' })
    const files = await branchFiles(root, branch, ['ui'], async () => undefined)
    expect([...files.changed]).toEqual(['ui/card/card.css'])
    expect([...files.dirty].sort()).toEqual([
      'ui/card/card.css',
      'ui/card/card.pinup.tsx',
      'ui/card/card.tsx',
    ])
    expect(files.boards).toEqual(['ui/card/card.pinup.tsx'])
  })

  it("compares a copy with its starting point: the project's later edits aren't its change", async () => {
    const root = mkdtempSync(join(tmpdir(), 'pinup-root-'))
    const branch = mkdtempSync(join(tmpdir(), 'pinup-branch-'))
    const start = mkdtempSync(join(tmpdir(), 'pinup-start-'))
    tree(start, project)
    tree(branch, { ...project, 'ui/card/card.css': '.card { padding: 8px }' })
    // The reviewer edited the button after the copy was made.
    tree(root, { ...project, 'ui/button/button.tsx': 'export {}' })
    const files = await branchFiles(root, branch, ['ui'], async () => undefined, start)
    expect([...files.changed]).toEqual(['ui/card/card.css'])
  })
})
