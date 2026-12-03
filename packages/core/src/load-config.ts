// Finds and loads pinup.config.ts (Node only): the nearest one at or above a directory, with
// smart defaults filled in, `.pinup/agent.json` (in-canvas agent settings) and optional
// pinup.local.ts applied over it, and PINUP_AGENT over all.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { type AgentConfig, type AgentSettingsPatch, BACKENDS, type BackendName } from './agent.ts'
import { DEFAULT_THEMES, type PinupConfig, type PinupConfigInput } from './config.ts'

const NAMES = ['pinup.config.ts', 'pinup.config.mts', 'pinup.config.js', 'pinup.config.mjs']
const LOCAL = ['pinup.local.ts', 'pinup.local.mts', 'pinup.local.js', 'pinup.local.mjs']
export const AGENT_SETTINGS_FILE = '.pinup/agent.json'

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

function defaultProjectName(root: string): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { name?: string }
    const cleaned = pkg.name?.replace(/^@[^/]+\//, '').trim()
    if (cleaned) return cleaned
  } catch {}
  return basename(root) || 'Pinup'
}

function defaultUiDirs(root: string): string[] {
  if (existsSync(resolve(root, 'packages/ui'))) return ['packages/ui/src']
  return ['src/components']
}

/** Fills in omitted `name`, `themes` and `boundary.ui` from the project directory. */
export function resolveDefaults(input: PinupConfigInput, root: string): PinupConfig {
  const { name, themes, boundary, ...rest } = input
  return {
    ...rest,
    name: name ?? defaultProjectName(root),
    themes: themes && themes.length > 0 ? themes : DEFAULT_THEMES,
    boundary: {
      ...boundary,
      ui: boundary?.ui && boundary.ui.length > 0 ? boundary.ui : defaultUiDirs(root),
    },
  }
}

/** Reads `.pinup/agent.json` saved by the canvas's Agent settings, ignoring corrupt or unknown fields. */
export function readAgentSettings(root: string): AgentSettingsPatch | undefined {
  const path = resolve(root, AGENT_SETTINGS_FILE)
  if (!existsSync(path)) return undefined
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
    return sanitizeAgentPatch(raw)
  } catch {
    return undefined
  }
}

/** Validates an untrusted settings payload: never accepts `commands` or shell overrides. */
export function sanitizeAgentPatch(raw: Record<string, unknown>): AgentSettingsPatch {
  const out: AgentSettingsPatch = {}
  if (typeof raw['enabled'] === 'boolean') out.enabled = raw['enabled']
  if (typeof raw['backend'] === 'string' && BACKENDS.includes(raw['backend'] as BackendName)) {
    out.backend = raw['backend'] as BackendName
  }
  if (typeof raw['model'] === 'string') out.model = raw['model'].trim()
  if (raw['send'] === 'new' || raw['send'] === 'manual') out.send = raw['send']
  if (raw['isolation'] === 'tree' || raw['isolation'] === 'worktree') {
    out.isolation = raw['isolation']
  }
  if (typeof raw['maxAgents'] === 'number' && Number.isFinite(raw['maxAgents'])) {
    out.maxAgents = Math.min(6, Math.max(1, Math.floor(raw['maxAgents'])))
  }
  if (out.maxAgents !== undefined && out.maxAgents > 1 && out.isolation === undefined) {
    out.isolation = 'worktree'
  }
  if (out.isolation === 'tree') out.maxAgents = 1
  return out
}

export function writeAgentSettings(root: string, patch: AgentSettingsPatch): AgentSettingsPatch {
  const next = { ...readAgentSettings(root), ...patch }
  if (next.isolation === 'tree') next.maxAgents = 1
  else if ((next.maxAgents ?? 1) > 1) next.isolation = 'worktree'
  const path = resolve(root, AGENT_SETTINGS_FILE)
  mkdirSync(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`)
  renameSync(temp, path)
  return next
}

/** Overlays `.pinup/agent.json` onto `config` while keeping committed `commands` and `backends` locked. */
export function mergeAgentSettings(
  config: PinupConfig,
  patch: AgentSettingsPatch | undefined,
): PinupConfig {
  if (patch === undefined) return config
  const base: AgentConfig = { ...config.agent }
  if (patch.enabled !== undefined) base.enabled = patch.enabled
  if (patch.backend !== undefined) base.backend = patch.backend
  if (patch.model !== undefined) {
    if (patch.model === '') delete base.model
    else base.model = patch.model
  }
  if (patch.send !== undefined) base.send = patch.send
  if (patch.isolation !== undefined) base.isolation = patch.isolation
  if (patch.maxAgents !== undefined) base.maxAgents = patch.maxAgents
  if (base.isolation === 'tree' && (base.maxAgents ?? 1) > 1) base.maxAgents = 1
  return { ...config, agent: base }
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

/** The committed config with the local one over it. `agent: false` locally keeps `commands` but turns agents off. */
export function mergeLocal(config: PinupConfig, local: LocalConfig | undefined): PinupConfig {
  if (local === undefined) return config
  const { agent, ...rest } = local
  const merged: PinupConfig = { ...config, ...rest }
  if (agent === false) {
    if (merged.agent !== undefined) merged.agent = { ...merged.agent, enabled: false }
  } else if (agent !== undefined) {
    merged.agent = {
      ...config.agent,
      ...agent,
      backends: { ...config.agent?.backends, ...agent.backends },
    }
  }
  return merged
}

/** `PINUP_AGENT=codex` (or `codex:gpt-5.5`) picks the backend for one run. */
export function applyEnv(config: PinupConfig, env = process.env): PinupConfig {
  const value = env['PINUP_AGENT']
  if (!value) return config
  if (value === 'off') {
    return config.agent === undefined
      ? config
      : { ...config, agent: { ...config.agent, enabled: false } }
  }
  const [name = '', model] = value.split(':')
  if (!BACKENDS.includes(name as BackendName)) {
    throw new Error(`PINUP_AGENT=${value}: the backend is one of ${BACKENDS.join(', ')} (or off)`)
  }
  const agent: AgentConfig = { ...config.agent, enabled: true, backend: name as BackendName }
  if (model) agent.model = model
  else delete agent.model
  return { ...config, agent }
}

export async function loadConfig(from?: string, fresh = false): Promise<Loaded> {
  const path = findConfig(from)
  if (path === undefined) {
    throw new Error('No pinup.config.ts here or above. Run `pinup init` at the monorepo root.')
  }
  const input = await importDefault<PinupConfigInput>(path, fresh)
  if (input === undefined) throw new Error(`${path} has no default export`)
  const root = dirname(path)
  const resolved = resolveDefaults(input, root)
  const localPath = LOCAL.map((name) => resolve(root, name)).find((p) => existsSync(p))
  const local =
    localPath === undefined ? undefined : await importDefault<LocalConfig>(localPath, fresh)
  const saved = readAgentSettings(root)
  return {
    config: applyEnv(mergeAgentSettings(mergeLocal(resolved, local), saved)),
    root,
    path,
    ...(localPath === undefined ? {} : { localPath }),
  }
}
