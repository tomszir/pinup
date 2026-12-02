// Which backend runs: the config's default, any it has settings for, and the CLIs Pinup knows that
// are installed, so a comment can be sent to another one from the canvas.
import {
  type AgentConfig,
  BACKENDS,
  type BackendInfo,
  type BackendName,
  type BackendOptions,
  backendName,
} from '@zvirb/pinup-core'
import { acp, antigravity } from './acp.ts'
import type { AgentBackend } from './backend.ts'
import { claude } from './claude.ts'
import { codex } from './codex.ts'
import { gemini } from './gemini.ts'

const FACTORIES: Record<
  BackendName,
  (options: BackendOptions, commands: string[] | undefined) => AgentBackend
> = { claude, codex, gemini, antigravity, acp }

/** The backend by this name, with its settings: the default's model applies to the default only. */
export function makeBackend(config: AgentConfig, name: string): AgentBackend | undefined {
  const chosen = config.backend
  if (typeof chosen === 'object' && chosen.name === name) {
    const { name: _name, protocol, ...options } = chosen
    return { ...FACTORIES[protocol](options, config.commands), name }
  }
  if (!BACKENDS.includes(name as BackendName)) return undefined
  const options: BackendOptions = { ...config.backends?.[name as BackendName] }
  if (name === backendName(config) && config.model !== undefined) options.model = config.model
  return FACTORIES[name as BackendName](options, config.commands)
}

/** Every backend worth offering: the default, configured ones, and known CLIs that turn out installed. */
export function candidateNames(config: AgentConfig): string[] {
  const configured = Object.keys(config.backends ?? {})
  const known = BACKENDS.filter((name) => name !== 'acp')
  return [...new Set([backendName(config), ...configured, ...known])]
}

/** Checks each candidate. The default is always listed; others only when they can run. */
export async function checkBackends(config: AgentConfig): Promise<BackendInfo[]> {
  const fallback = backendName(config)
  const names = candidateNames(config)
  const infos = await Promise.all(
    names.map(async (name): Promise<BackendInfo | undefined> => {
      const backend = makeBackend(config, name)
      if (backend === undefined)
        return { name, label: name, ok: false, guard: '', problem: `unknown backend "${name}"` }
      const result = await backend.check()
      return { name, label: backend.label, guard: backend.guard, ...result }
    }),
  )
  return infos.filter(
    (info): info is BackendInfo =>
      info !== undefined &&
      (info.ok || info.name === fallback || Object.hasOwn(config.backends ?? {}, info.name)),
  )
}
