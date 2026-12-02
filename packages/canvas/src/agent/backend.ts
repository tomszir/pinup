// The contract every agent CLI is driven through. The runner (./runner.ts) knows comments, queues
// and copies of the project; a backend knows one CLI: how to start it, what its events mean, and
// how to tell it what it may do. Adding a CLI is one file with an `AgentBackend`.
import { type ChildProcess, spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import type { AgentStep, BackendInfo } from '@zvirb/pinup-core'
import { clip } from './steps.ts'

export type Step = Omit<AgentStep, 'at'>

export interface TurnResult {
  /** The agent's last words: posted as its reply when it didn't answer on the thread itself. */
  text: string
  /** Set when the turn failed or was stopped. */
  error?: string
  stopped?: boolean
}

export interface SessionOptions {
  /** Where it works: the project, or the comment's copy of it. */
  cwd: string
  /** Pinup's instructions: given once per session, as the backend allows. */
  brief: string
  /** A session id from an earlier turn, to carry on where it left off. */
  resume?: string
  /** For `pinup reply` inside the agent: the comments file and the name to sign with. */
  env: Record<string, string>
  /** Folders outside `cwd` it must be able to write: the comments file's, in a copy. */
  writable: string[]
}

export interface AgentSession {
  /** One comment's worth of work: streams steps, settles with its answer. Never rejects. */
  turn(prompt: string, onStep: (step: Step) => void): Promise<TurnResult>
  /** The id to resume this session with, once the CLI has said it. */
  id(): string | undefined
  /** Stops the turn in progress. The session is over after it. */
  stop(): void
  /** Ends the session between turns. */
  close(): void
}

export interface AgentBackend {
  name: string
  /** For people: `Claude`, `Codex · gpt-5.5`. */
  label: string
  /** What it may do without asking, as the canvas shows it. */
  guard: string
  /** Which tools to tell it to read and search with: they differ per CLI. */
  tools: string
  /** Installed, signed in, configured? Cheap: run at startup. */
  check(): Promise<Omit<BackendInfo, 'name' | 'label' | 'guard'>>
  open(options: SessionOptions): AgentSession
}

/** Pinup's own commands, always allowed. `pinup` is the project's install (on the agent's PATH). */
export const BASE_COMMANDS = ['pinup', 'git status', 'git diff', 'git log', 'ls']

export const allCommands = (commands: string[] | undefined): string[] => [
  ...new Set([...BASE_COMMANDS, ...(commands ?? [])]),
]

/** Whether a command line starts with one of the allowed prefixes, as a whole word. */
export function allowedCommand(command: string, allowed: string[]): boolean {
  const line = command.trim()
  if (/[;&|`$<>]|\n/.test(line.replace(/\s2>&1$/, ''))) return false
  return allowed.some((prefix) => line === prefix || line.startsWith(`${prefix} `))
}

/** A child process with its stdout as lines and the tail of its stderr kept for errors. */
export function run(
  command: string[],
  options: { cwd: string; env: Record<string, string>; stdin: 'pipe' | 'ignore' },
  onLine: (line: string) => void,
): { proc: ChildProcess; stderr: () => string } {
  const [bin = '', ...args] = command
  const env: NodeJS.ProcessEnv = { ...process.env, ...options.env }
  // Started from inside an agent's own shell, a child would think it is nested.
  delete env['CLAUDECODE']
  const proc = spawn(bin, args, {
    cwd: options.cwd,
    env,
    stdio: [options.stdin, 'pipe', 'pipe'],
  })
  const tail: string[] = []
  proc.stderr?.on('data', (chunk: Buffer) => {
    tail.push(chunk.toString('utf8'))
    if (tail.length > 20) tail.shift()
  })
  if (proc.stdout !== null) createInterface({ input: proc.stdout }).on('line', onLine)
  return { proc, stderr: () => clip(tail.join(''), 300) }
}

export function parseLine(line: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : undefined
  } catch {
    return undefined
  }
}

/** `<bin> --version`, and the first line it prints. */
export function probeVersion(
  command: string[],
): Promise<{ ok: boolean; version?: string; problem?: string }> {
  const [bin = ''] = command
  return new Promise((done) => {
    let out = ''
    let proc: ChildProcess
    try {
      proc = spawn(bin, ['--version'], { stdio: ['ignore', 'pipe', 'ignore'] })
    } catch (error) {
      done({ ok: false, problem: `${bin}: ${(error as Error).message}` })
      return
    }
    const timer = setTimeout(() => proc.kill('SIGKILL'), 5000)
    proc.stdout?.on('data', (chunk: Buffer) => {
      out += chunk.toString('utf8')
    })
    proc.on('error', () => {
      clearTimeout(timer)
      done({ ok: false, problem: `${bin} is not installed (or not on PATH)` })
    })
    proc.on('exit', (code) => {
      clearTimeout(timer)
      const version = out.trim().split('\n')[0]
      done(
        code === 0
          ? { ok: true, ...(version ? { version } : {}) }
          : { ok: false, problem: `${bin} --version exited ${code}` },
      )
    })
  })
}

/** Runs a command and reports whether it exited 0: for `codex login status` and the like. */
export function succeeds(command: string[], cwd?: string): Promise<boolean> {
  const [bin = '', ...args] = command
  return new Promise((done) => {
    try {
      const proc = spawn(bin, args, { cwd, stdio: 'ignore' })
      const timer = setTimeout(() => proc.kill('SIGKILL'), 5000)
      proc.on('error', () => {
        clearTimeout(timer)
        done(false)
      })
      proc.on('exit', (code) => {
        clearTimeout(timer)
        done(code === 0)
      })
    } catch {
      done(false)
    }
  })
}

/** Settles a turn once, whichever of result, exit or stop comes first. */
export function once(done: (result: TurnResult) => void): (result: TurnResult) => void {
  let settled = false
  return (result) => {
    if (settled) return
    settled = true
    done(result)
  }
}
