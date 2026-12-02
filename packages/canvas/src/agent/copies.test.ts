import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createCopies } from './copies.ts'

function project() {
  const root = mkdtempSync(join(tmpdir(), 'pinup-copies-'))
  mkdirSync(join(root, 'ui'), { recursive: true })
  mkdirSync(join(root, 'node_modules/pkg'), { recursive: true })
  writeFileSync(join(root, 'node_modules/pkg/index.js'), 'export default 1\n')
  writeFileSync(join(root, 'ui/a.css'), 'one\ntwo\nthree\nfour\nfive\n')
  writeFileSync(join(root, 'ui/gone.ts'), 'export {}\n')
  const copies = createCopies(root)
  const meta = {
    label: 'Agent',
    comment: 'c1',
    agent: 'agent-1',
    backend: 'claude',
    createdAt: 't',
  }
  const dir = copies.create('c1', meta)
  return { root, copies, dir }
}

describe('copies of the project', () => {
  it('copies the files and links the packages', () => {
    const { root, dir, copies } = project()
    expect(readFileSync(join(dir, 'ui/a.css'), 'utf8')).toContain('three')
    expect(lstatSync(join(dir, 'node_modules')).isSymbolicLink()).toBe(true)
    expect(copies.list()).toEqual(['c1'])
    expect(copies.changes('c1')).toEqual([])
    copies.discard('c1')
    expect(existsSync(dir)).toBe(false)
    // The link went, the packages stayed.
    expect(existsSync(join(root, 'node_modules/pkg/index.js'))).toBe(true)
  })

  it('merges a change into a file the reviewer edited elsewhere, and applies deletions', () => {
    const { root, dir, copies } = project()
    writeFileSync(join(dir, 'ui/a.css'), 'ONE\ntwo\nthree\nfour\nfive\n')
    rmSync(join(dir, 'ui/gone.ts'))
    writeFileSync(join(dir, 'ui/new.ts'), 'export const x = 1\n')
    writeFileSync(join(root, 'ui/a.css'), 'one\ntwo\nthree\nfour\nFIVE\n')
    expect(copies.changes('c1').map((c) => `${c.kind} ${c.path}`)).toEqual([
      'modified ui/a.css',
      'deleted ui/gone.ts',
      'added ui/new.ts',
    ])
    expect(copies.merge('c1')).toEqual({ applied: ['ui/a.css', 'ui/gone.ts', 'ui/new.ts'] })
    expect(readFileSync(join(root, 'ui/a.css'), 'utf8')).toBe('ONE\ntwo\nthree\nfour\nFIVE\n')
    expect(existsSync(join(root, 'ui/gone.ts'))).toBe(false)
    expect(readFileSync(join(root, 'ui/new.ts'), 'utf8')).toBe('export const x = 1\n')
  })

  it('applies nothing on a conflict, and leaves markers for the agent over the current file', () => {
    const { root, dir, copies } = project()
    writeFileSync(join(dir, 'ui/a.css'), 'one\nTWO\nthree\nfour\nfive\n')
    writeFileSync(join(dir, 'ui/new.ts'), 'export const x = 1\n')
    writeFileSync(join(root, 'ui/a.css'), 'one\n2\nthree\nfour\nfive\n')
    expect(copies.merge('c1')).toEqual({ conflicts: ['ui/a.css'] })
    expect(existsSync(join(root, 'ui/new.ts'))).toBe(false)
    const marked = readFileSync(join(dir, 'ui/a.css'), 'utf8')
    expect(marked).toContain('<<<<<<< project')
    expect(marked).toContain('>>>>>>> proposal')
    // Resolved in the copy, it applies over the reviewer's version as is.
    writeFileSync(join(dir, 'ui/a.css'), 'one\n2 TWO\nthree\nfour\nfive\n')
    expect(copies.merge('c1')).toEqual({ applied: ['ui/a.css', 'ui/new.ts'] })
    expect(readFileSync(join(root, 'ui/a.css'), 'utf8')).toBe('one\n2 TWO\nthree\nfour\nfive\n')
  })
})
