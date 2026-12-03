// The canvas agents: agent processes run by the dev server, given open comments one at a time.
// These are the config, the shapes the dev server reports and the canvas shows. The processes
// themselves are run by @zvirb/pinup-canvas (src/agent/).

/** The agent CLIs Pinup knows how to drive. Each speaks its own event stream. */
export type BackendName = 'claude' | 'codex' | 'gemini' | 'antigravity' | 'acp'

export const BACKENDS: readonly BackendName[] = ['claude', 'codex', 'gemini', 'antigravity', 'acp']

export interface BackendOptions {
  /** `--model` (or the CLI's equivalent). */
  model?: string
  /**
   * Replaces the CLI and its fixed flags. The command must speak this backend's stream. For
   * `acp` it is required: `['gemini', '--experimental-acp']`, or an ACP adapter for another CLI.
   */
  command?: string[]
  /** Extra arguments appended to the backend's own. */
  args?: string[]
  /** Claude only: raw `--allowedTools` entries on top of `commands`, e.g. `mcp__figma__*`. */
  allow?: string[]
}

/** A CLI Pinup doesn't know by name, speaking one of the known streams. */
export interface CustomBackend extends BackendOptions {
  name: string
  protocol: BackendName
  command: string[]
}

export interface AgentConfig {
  /** False keeps `commands` and `backends` ready while leaving canvas agents off until turned on. */
  enabled?: boolean
  /** Which CLI does the work. Default `claude`. Changeable live in the canvas or via `PINUP_AGENT`. */
  backend?: BackendName | CustomBackend
  /** The model for the chosen backend. Per-backend models go in `backends`. */
  model?: string
  /**
   * `new` (default): every open comment whose last word is the reviewer's goes to an agent, new
   * comments and replies alike. `manual`: only what you send with "Send to agent".
   */
  send?: 'new' | 'manual'
  /** How many agents work at once. Default 1. More than 1 needs `isolation: 'worktree'`. */
  maxAgents?: number
  /**
   * `tree`: the agent edits your files, and Approve resolves. `worktree`: each comment gets its
   * own copy of the project under `.pinup/branches/`, shown as a proposal next to yours, and
   * Approve copies the change in. Default: `tree` for one agent, `worktree` for more.
   */
  isolation?: 'tree' | 'worktree'
  /**
   * Shell commands an agent may run without asking, as prefixes: `pnpm check`, `pnpm test`.
   * Pinup's own (`pinup`, read-only git, `ls`) are always included. How strictly this holds
   * depends on the backend: the canvas says, per backend.
   */
  commands?: string[]
  /** Tree isolation: start a fresh session after this many comments. Default 12. */
  rotate?: number
  /** Settings per backend, used when that backend runs (by default or sent to). */
  backends?: Partial<Record<BackendName, BackendOptions>>
}

/** One thing an agent did: said something, or used a tool. */
export interface AgentStep {
  kind: 'text' | 'tool'
  text: string
  at: string
}

/** One agent slot: `maxAgents` of them. */
export interface AgentWorker {
  /** `agent-1`, `agent-2`, … */
  id: string
  /** What replies are signed with: `Agent`, or `Agent 2` when there are several. */
  name: string
  /** The backend it is running now (a comment can be sent to another). */
  backend: string
  /** A session is up. */
  running: boolean
  /** The comment it is on, and what it has done so far. */
  current?: { id: string; since: string; steps: AgentStep[] }
}

/** A backend, as the canvas offers it: whether it can run, and what it may do. */
export interface BackendInfo {
  name: string
  /** `Claude`, `Codex · gpt-5.5`. */
  label: string
  ok: boolean
  version?: string
  /** Why it can't run: not installed, not signed in, no command. */
  problem?: string
  /** What it may do without asking, in a phrase. Backends differ, so this is per backend. */
  guard: string
}

/** A comment's change waiting in its own copy of the project (worktree isolation). */
export interface Proposal {
  comment: string
  /** The `.pinup/branches/<id>` folder. */
  branch: string
  label: string
  /** Project-relative files it changes. */
  files: string[]
}

export interface AgentSettingsPatch {
  enabled?: boolean | undefined
  backend?: BackendName | undefined
  model?: string | undefined
  send?: 'new' | 'manual' | undefined
  isolation?: 'tree' | 'worktree' | undefined
  maxAgents?: number | undefined
}

export interface AgentStatus {
  /** Canvas agents are active and ready to take comments. */
  enabled: boolean
  send: 'new' | 'manual'
  isolation: 'tree' | 'worktree'
  maxAgents: number
  /** The default backend's name. */
  backend: string
  /** Optional model override on the active backend. */
  model?: string
  workers: AgentWorker[]
  /** Comment ids, in the order they will be taken. */
  queue: string[]
  backends: BackendInfo[]
  proposals: Proposal[]
  /** The last thing that went wrong: a process exited, a CLI is missing, a merge conflicted. */
  error?: string
}

export const AGENT_PATH = '/__pinup/agent'
export const AGENT_EVENT = 'pinup:agent'

/** Whether a comment is waiting on an agent: open, and the reviewer spoke last. */
export const awaitsAgent = (comment: { status: string; replies: { author: string }[] }): boolean =>
  comment.status === 'open' && (comment.replies.at(-1)?.author ?? 'reviewer') === 'reviewer'

/** The backend a config runs by default, as a name. */
export const backendName = (config: AgentConfig | undefined): string => {
  const backend = config?.backend ?? 'claude'
  return typeof backend === 'string' ? backend : backend.name
}

/** Isolation and slots, with the defaults and the one hard rule: several agents need copies. */
export function agentSlots(config: AgentConfig | undefined): {
  isolation: 'tree' | 'worktree'
  maxAgents: number
} {
  const maxAgents = Math.max(1, Math.floor(config?.maxAgents ?? 1))
  const isolation = config?.isolation ?? (maxAgents > 1 ? 'worktree' : 'tree')
  if (isolation === 'tree' && maxAgents > 1) {
    throw new Error(
      "pinup.config: agent.maxAgents > 1 needs agent.isolation: 'worktree' (agents in one tree would edit the same files)",
    )
  }
  return { isolation, maxAgents }
}
