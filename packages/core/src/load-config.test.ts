import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  mergeAgentSettings,
  readAgentSettings,
  resolveDefaults,
  sanitizeAgentPatch,
  writeAgentSettings,
} from './load-config.ts'

describe('resolveDefaults', () => {
  it('fills name, themes and boundary.ui for a zero-field defineConfig({})', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pinup-cfg-'))
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@acme/studio' }))
    mkdirSync(join(dir, 'packages/ui'), { recursive: true })
    const resolved = resolveDefaults({}, dir)
    expect(resolved.name).toBe('studio')
    expect(resolved.boundary.ui).toEqual(['packages/ui/src'])
    expect(resolved.themes.map((t) => t.id)).toEqual(['light', 'dark'])
  })
})

describe('agent settings persistence', () => {
  it('strips untrusted commands and enforces tree -> 1 agent and >1 -> worktree', () => {
    expect(
      sanitizeAgentPatch({
        enabled: true,
        backend: 'codex',
        model: ' gpt-5.5 ',
        maxAgents: 3,
        commands: ['rm -rf /'],
      }),
    ).toEqual({
      enabled: true,
      backend: 'codex',
      model: 'gpt-5.5',
      isolation: 'worktree',
      maxAgents: 3,
    })

    expect(sanitizeAgentPatch({ isolation: 'tree', maxAgents: 4 })).toEqual({
      isolation: 'tree',
      maxAgents: 1,
    })
  })

  it('writes .pinup/agent.json and merges over committed config while keeping commands', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pinup-agent-json-'))
    const base = resolveDefaults({ agent: { commands: ['pnpm check'] } }, dir)
    writeAgentSettings(dir, { enabled: false, backend: 'gemini', model: 'gemini-2.5-pro' })
    const saved = readAgentSettings(dir)
    const merged = mergeAgentSettings(base, saved)
    expect(merged.agent).toEqual({
      commands: ['pnpm check'],
      enabled: false,
      backend: 'gemini',
      model: 'gemini-2.5-pro',
    })
  })
})
