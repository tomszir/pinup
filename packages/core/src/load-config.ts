// Finds and loads pinup.config.ts (Node only): the nearest one at or above a directory, with the
// person's own pinup.local.ts over it and PINUP_AGENT over both. The CLI, `pinup dev` and the
// Vite plugin all load it here, so they agree on what the project is.
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type AgentConfig, BACKENDS, type BackendName } from './agent.ts'
import type { PinupConfig } from './config.ts'

const NAMES = ['pinup.config.ts', 'pinup.config.mts', 'pinup.config.js', 'pinup.config.mjs']
const LOCAL = ['pinup.local.ts', 'pinup.local.mts', 'pinup.local.js', 'pinup.local.mjs']

/** What `pinup.local.ts` may set: one person's choices, never committed. */
export interface LocalConfig {
  agent?: AgentConfig | false
  port?: number
}

export const defineLocalConfig = (config: LocalConfig): LocalConfig => config

export interface Loaded {
  config: PinupConfig
  /** The directory holding the config: the project root everything resolves from. */
  root: string
  path: string
  /** The local override file, when there is one. */
  localPath?: string
}

export function findConfig(from = process.cwd()): string | undefined {
  const override = process.env['PINUP_CONFIG']
  if (override) return resolve(override)
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    for (const name of NAMES) {
      const candidate = resolve(dir, name)
      if (existsSync(candidate)) return candidate
    }
    if (dirname(dir) === dir) return undefined
  }
}

// Node's own import(), even when this file runs inside a bundler's module runner (Astro loads
// astro.config, and so the integration, through Vite's): the config is loaded by Node, which
// strips its types, and never by a runner that may already be closed.
const nativeImport = new Function('specifier', 'return import(specifier)') as (
  specifier: string,
) => Promise<unknown>

async function importDefault<T>(path: string, fresh: boolean): Promise<T | undefined> {
  const url = pathToFileURL(path)
  if (fresh) url.searchParams.set('t', String(Date.now()))
  return ((await nativeImport(url.href)) as { default?: T }).default
}

/** The committed config with the local one over it. `agent: false` locally turns agents off. */
export function mergeLocal(config: PinupConfig, local: LocalConfig | undefined): PinupConfig {
  if (local === undefined) return config
  const { agent, ...rest } = local
  const merged: PinupConfig = { ...config, ...rest }
  if (agent === false) delete merged.agent
  else if (agent !== undefined)
    merged.agent = {
      ...config.agent,
      ...agent,
      backends: { ...config.agent?.backends, ...agent.backends },
    }
  return merged
}

/** `PINUP_AGENT=codex` (or `codex:gpt-5.5`) picks the backend for one run. */
export function applyEnv(config: PinupConfig, env = process.env): PinupConfig {
  const value = env['PINUP_AGENT']
  if (!value) return config
  if (value === 'off') {
    const { agent: _off, ...rest } = config
    return rest
  }
  const [name = '', model] = value.split(':')
  if (!BACKENDS.includes(name as BackendName)) {
    throw new Error(`PINUP_AGENT=${value}: the backend is one of ${BACKENDS.join(', ')} (or off)`)
  }
  const agent: AgentConfig = { ...config.agent, backend: name as BackendName }
  if (model) agent.model = model
  else delete agent.model
  return { ...config, agent }
}

export async function loadConfig(from?: string, fresh = false): Promise<Loaded> {
  const path = findConfig(from)
  if (path === undefined) {
    throw new Error('No pinup.config.ts here or above. Run `pinup init` at the monorepo root.')
  }
  const config = await importDefault<PinupConfig>(path, fresh)
  if (config === undefined) throw new Error(`${path} has no default export`)
  const root = dirname(path)
  const localPath = LOCAL.map((name) => resolve(root, name)).find((p) => existsSync(p))
  const local =
    localPath === undefined ? undefined : await importDefault<LocalConfig>(localPath, fresh)
  return {
    config: applyEnv(mergeLocal(config, local)),
    root,
    path,
    ...(localPath === undefined ? {} : { localPath }),
  }
}
