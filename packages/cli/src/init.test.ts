import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { init } from './init.ts'

const project = (pkg?: object) => {
  const dir = mkdtempSync(join(tmpdir(), 'pinup-init-'))
  if (pkg !== undefined) writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg))
  return dir
}

describe('pinup init', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})

  it('writes pinup.config.ts in an ESM package', () => {
    const dir = project({ type: 'module' })
    expect(init('react', dir)).toBe(0)
    expect(existsSync(join(dir, 'pinup.config.ts'))).toBe(true)
  })

  it('writes pinup.config.mts where Node would read a .ts file as CommonJS', () => {
    for (const dir of [project({ type: 'commonjs' }), project({}), project()]) {
      expect(init('react', dir)).toBe(0)
      expect(existsSync(join(dir, 'pinup.config.mts'))).toBe(true)
      expect(existsSync(join(dir, 'pinup.config.ts'))).toBe(false)
    }
  })

  it('leaves an existing config of any kind alone', () => {
    const dir = project()
    writeFileSync(join(dir, 'pinup.config.mjs'), 'export default {}\n')
    expect(init('react', dir)).toBe(1)
    expect(existsSync(join(dir, 'pinup.config.mts'))).toBe(false)
  })
})

describe('pinup init, fitting the project', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  const config = (dir: string) =>
    readFileSync(
      join(dir, existsSync(join(dir, 'pinup.config.ts')) ? 'pinup.config.ts' : 'pinup.config.mts'),
      'utf8',
    )

  it('a single Vite app: src/components, npm scripts, a starter styles.css', () => {
    const dir = project({
      name: "@me/it's-an-app",
      type: 'module',
      scripts: { dev: 'vite', lint: 'oxlint', test: 'vitest' },
    })
    mkdirSync(join(dir, 'src'))
    expect(init('react', dir)).toBe(0)
    const text = config(dir)
    expect(text).toContain("boundary: { ui: ['src/components'] }")
    expect(text).toContain("setup: ['src/components/styles.css']")
    expect(text).toContain("commands: ['npm run lint', 'npm run test']")
    expect(text).toContain("name: 'it\\'s-an-app'")
    expect(readFileSync(join(dir, 'src/components/styles.css'), 'utf8')).toContain('[data-theme]')
  })

  it('a pnpm monorepo: packages/ui/src, pnpm scripts, its own styles.css kept', () => {
    const dir = project({ name: 'shop', type: 'module', scripts: { check: 'biome check' } })
    writeFileSync(join(dir, 'pnpm-lock.yaml'), '')
    mkdirSync(join(dir, 'packages/ui/src'), { recursive: true })
    writeFileSync(join(dir, 'packages/ui/src/styles.css'), '/* mine */\n')
    expect(init('react', dir)).toBe(0)
    expect(config(dir)).toContain("boundary: { ui: ['packages/ui/src'] }")
    expect(config(dir)).toContain("commands: ['pnpm check']")
    expect(readFileSync(join(dir, 'packages/ui/src/styles.css'), 'utf8')).toBe('/* mine */\n')
  })

  it('--existing skips tokens.json and starter styles.css, wiring an existing global sheet', () => {
    const dir = project({ name: 'tailwind-app', type: 'module', scripts: { test: 'vitest' } })
    mkdirSync(join(dir, 'src'), { recursive: true })
    writeFileSync(join(dir, 'src/index.css'), '@import "tailwindcss";\n')
    expect(init('react', dir, { existing: true })).toBe(0)
    const text = config(dir)
    expect(text).toContain("setup: ['src/index.css']")
    expect(text).not.toContain('tokens:')
    expect(existsSync(join(dir, 'design/tokens.json'))).toBe(false)
    expect(existsSync(join(dir, 'design/comments.json'))).toBe(true)
    expect(existsSync(join(dir, 'src/components/styles.css'))).toBe(false)
  })

  it('--existing comments out setup when no global stylesheet exists yet', () => {
    const dir = project({ name: 'headless-ui', type: 'module' })
    mkdirSync(join(dir, 'packages/ui/src'), { recursive: true })
    expect(init('solid', dir, { existing: true })).toBe(0)
    const text = config(dir)
    expect(text).toContain("// setup: ['src/index.css']")
    expect(text).not.toContain('tokens:')
    expect(existsSync(join(dir, 'design/tokens.json'))).toBe(false)
  })
})
