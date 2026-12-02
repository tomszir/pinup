import { existsSync, mkdtempSync, writeFileSync } from 'node:fs'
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
