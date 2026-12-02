import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PinupConfig } from '@zvirb/pinup-core'
import { afterEach, describe, expect, it } from 'vitest'
import { agents } from './agents.ts'

let root = ''
afterEach(() => rmSync(root, { recursive: true, force: true }))

const config: PinupConfig = {
  name: 'test',
  boundary: { ui: ['packages/ui/src'] },
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-mode': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-mode': 'dark' } },
  ],
}

describe('pinup agents', () => {
  it('fits a project with its own design system: no Pinup token rules, its own boards', () => {
    root = mkdtempSync(join(tmpdir(), 'pinup-'))
    mkdirSync(join(root, 'packages/ui/src/hero'), { recursive: true })
    writeFileSync(join(root, 'packages/ui/src/hero/hero.pinup.ts'), '')
    const text = agents({ config, root, path: join(root, 'pinup.config.ts') })
    expect(text).toContain('`<name>.pinup.ts` board')
    expect(text).toContain('`[data-mode="dark"]`')
    expect(text).not.toContain('## Design rules')
  })

  it('adds the design rules when the project uses Pinup tokens', () => {
    root = mkdtempSync(join(tmpdir(), 'pinup-'))
    const tokens = { source: 'design/tokens.json', css: 'design/tokens.css', prefix: 'ui' }
    const text = agents({
      config: { ...config, tokens },
      root,
      path: join(root, 'pinup.config.ts'),
    })
    expect(text).toContain('## Design rules')
    expect(text).toContain('`<name>.pinup.tsx` board')
  })
})
