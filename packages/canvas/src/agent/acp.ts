// The Agent Client Protocol (agentclientprotocol.com): JSON-RPC over stdio, spoken natively by
// Gemini CLI (`gemini --experimental-acp`) and by adapters for Claude Code and Codex. Pinup is the
// client, so it answers every permission request itself: reads and searches pass, edits pass
// inside the working folder, commands pass only when listed. The same rules for every agent.
import { isAbsolute, resolve, sep } from 'node:path'
import type { BackendOptions } from '@zvirb/pinup-core'
import {
  type AgentBackend,
  type AgentSession,
  allCommands,
  allowedCommand,
  parseLine,
  probeVersion,
  run,
  type SessionOptions,
  type Step,
  type TurnResult,
} from './backend.ts'
import { clip, commandStep, fromRoot } from './steps.ts'

const PROTOCOL_VERSION = 1

interface ToolCall {
  toolCallId?: string
  title?: string
  kind?: string
  rawInput?: Record<string, unknown>
  locations?: { path?: string }[]
}

interface PermissionOption {
  optionId: string
  kind: 'allow_once' | 'allow_always' | 'reject_once' | 'reject_always'
}

const inside = (dir: string, path: string) => {
  const full = resolve(dir, path)
  return full === dir || full.startsWith(dir + sep)
}

const commandOf = (call: ToolCall): string => {
  const raw = call.rawInput?.['command']
  if (Array.isArray(raw)) return raw.map(String).join(' ')
  return typeof raw === 'string' ? raw : (call.title ?? '')
}

/** Pinup's answer to "may I?": the same for every ACP agent. */
export function permits(
  call: ToolCall,
  cwd: string,
  writable: string[],
  commands: string[],
): boolean {
  switch (call.kind) {
    case 'read':
    case 'search':
    case 'think':
      return true
    case 'edit':
    case 'delete':
    case 'move': {
      const paths = (call.locations ?? []).map((l) => l.path ?? '')
      const roots = [cwd, ...writable]
      return (
        paths.length > 0 &&
        paths.every(
          (p) =>
            p !== '' && roots.some((root) => inside(root, isAbsolute(p) ? p : resolve(cwd, p))),
        )
      )
    }
    case 'execute':
      return allowedCommand(commandOf(call), commands)
    default:
      return false
  }
}

function describeCall(cwd: string, call: ToolCall): string {
  const path = call.locations?.[0]?.path
  switch (call.kind) {
    case 'execute':
      return commandStep(cwd, commandOf(call))
    case 'edit':
      return path ? `Edit ${fromRoot(cwd, path)}` : clip(call.title ?? 'Edit', 80)
    case 'read':
      return path ? `Read ${fromRoot(cwd, path)}` : clip(call.title ?? 'Read', 80)
    default:
      return clip(call.title ?? call.kind ?? 'tool', 80)
  }
}

export function acp(options: BackendOptions, commands: string[] | undefined): AgentBackend {
  const allowed = allCommands(commands)
  const command = options.command
  return {
    name: 'acp',
    label:
      options.model === undefined
        ? `ACP · ${command?.[0] ?? '?'}`
        : `ACP · ${command?.[0] ?? '?'} · ${options.model}`,
    guard: `Pinup approves each action: edits in its folder, runs only ${allowed.join(', ')}`,
    tools: 'Read and search with your own file tools. Pinup approves each action you take.',
    check: async () =>
      command === undefined
        ? {
            ok: false,
            problem:
              "set agent.backends.acp.command, e.g. ['gemini', '--experimental-acp'] or an ACP adapter",
          }
        : probeVersion(command),
    open: (session) => {
      if (command === undefined) throw new Error('agent.backends.acp.command is not set')
      return acpSession([...command, ...(options.args ?? [])], options, allowed, session)
    },
  }
}

/**
 * Google Antigravity's CLI (`agy`): an ACP agent of its own (`agy acp`), so Pinup drives it like
 * any other and answers its permission requests. `model` takes its ids: `gemini-4-neon-medium`.
 */
export function antigravity(options: BackendOptions, commands: string[] | undefined): AgentBackend {
  const backend = acp({ ...options, command: options.command ?? ['agy', 'acp'] }, commands)
  return {
    ...backend,
    name: 'antigravity',
    label: options.model === undefined ? 'Antigravity' : `Antigravity · ${options.model}`,
    check: () => probeVersion(options.command?.slice(0, 1) ?? ['agy']),
  }
}

function acpSession(
  command: string[],
  options: BackendOptions,
  commands: string[],
  session: SessionOptions,
): AgentSession {
  let nextId = 1
  const pending = new Map<number, (result: { result?: unknown; error?: unknown }) => void>()
  let sessionId: string | undefined
  let ready: Promise<string | undefined> | undefined
  let onStep: (step: Step) => void = () => {}
  let message = ''
  let last = ''
  let finish: ((result: TurnResult) => void) | undefined
  let stopped = false

  const child = run(command, { cwd: session.cwd, env: session.env, stdin: 'pipe' }, (line) =>
    receive(line),
  )
  const send = (value: Record<string, unknown>) =>
    child.proc.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', ...value })}\n`)
  const request = (method: string, params: unknown) =>
    new Promise<{ result?: unknown; error?: unknown }>((done) => {
      const id = nextId++
      pending.set(id, done)
      send({ id, method, params })
    })
  const flush = () => {
    if (message.trim() === '') return
    last = message.trim()
    onStep({ kind: 'text', text: clip(last, 280) })
    message = ''
  }

  function receive(line: string) {
    const data = parseLine(line)
    if (data === undefined) return
    const id = data['id']
    const method = data['method']
    if (typeof method !== 'string') {
      if (typeof id === 'number') {
        pending.get(id)?.(data as { result?: unknown; error?: unknown })
        pending.delete(id)
      }
      return
    }
    const params = (data['params'] ?? {}) as Record<string, unknown>
    if (method === 'session/update') {
      const update = (params['update'] ?? {}) as Record<string, unknown>
      const kind = update['sessionUpdate']
      if (kind === 'agent_message_chunk') {
        const content = update['content'] as { type?: string; text?: string } | undefined
        if (content?.type === 'text') message += content.text ?? ''
      } else if (kind === 'tool_call') {
        flush()
        onStep({ kind: 'tool', text: describeCall(session.cwd, update as ToolCall) })
      }
      return
    }
    if (method === 'session/request_permission' && id !== undefined) {
      const call = (params['toolCall'] ?? {}) as ToolCall
      const choices = (params['options'] ?? []) as PermissionOption[]
      const yes = permits(call, session.cwd, session.writable, commands)
      const pick =
        choices.find((o) => o.kind === (yes ? 'allow_once' : 'reject_once')) ??
        choices.find((o) => o.kind.startsWith(yes ? 'allow' : 'reject'))
      if (!yes) onStep({ kind: 'tool', text: `Refused: ${describeCall(session.cwd, call)}` })
      send({
        id,
        result: {
          outcome:
            pick === undefined
              ? { outcome: 'cancelled' }
              : { outcome: 'selected', optionId: pick.optionId },
        },
      })
      return
    }
    // Anything else asked of a client (files, terminals) wasn't offered: say so.
    if (id !== undefined) send({ id, error: { code: -32601, message: `${method} not supported` } })
  }

  child.proc.on('error', (failure) => {
    finish?.({ text: '', error: `${command[0]}: ${failure.message}` })
  })
  child.proc.on('exit', (code, signal) => {
    for (const done of pending.values()) done({ error: { message: 'agent exited' } })
    pending.clear()
    finish?.(
      stopped || signal === 'SIGTERM'
        ? { text: last, stopped: true }
        : { text: last, error: `${command[0]} exited (${code ?? signal}): ${child.stderr()}` },
    )
  })

  const start = async (): Promise<string | undefined> => {
    const init = await request('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false },
    })
    if (init.error !== undefined) return undefined
    const caps = (init.result as { agentCapabilities?: { loadSession?: boolean } } | undefined)
      ?.agentCapabilities
    const base = { cwd: session.cwd, mcpServers: [] }
    if (session.resume !== undefined && caps?.loadSession === true) {
      const loaded = await request('session/load', { ...base, sessionId: session.resume })
      if (loaded.error === undefined) return session.resume
    }
    const created = await request('session/new', base)
    const fresh = (created.result as { sessionId?: string } | undefined)?.sessionId
    // Choosing a model is still an unstable part of ACP: an agent may not answer, so don't wait long.
    if (fresh !== undefined && options.model !== undefined)
      await Promise.race([
        request('session/set_model', { sessionId: fresh, modelId: options.model }),
        new Promise((done) => setTimeout(done, 3000).unref()),
      ])
    return fresh
  }

  let briefed = session.resume !== undefined

  return {
    turn(prompt, step) {
      onStep = step
      message = ''
      return new Promise((resolve) => {
        let settled = false
        finish = (result) => {
          if (settled) return
          settled = true
          flush()
          finish = undefined
          resolve(result)
        }
        ready ??= start()
        void ready.then(async (id) => {
          sessionId = id
          if (id === undefined)
            return finish?.({ text: '', error: `${command[0]}: no ACP session` })
          const text = briefed ? prompt : `${session.brief}\n\n${prompt}`
          briefed = true
          const answer = await request('session/prompt', {
            sessionId: id,
            prompt: [{ type: 'text', text }],
          })
          flush()
          if (answer.error !== undefined) {
            const why = (answer.error as { message?: string }).message ?? 'prompt failed'
            return finish?.({ text: last, error: clip(why, 300) })
          }
          const reason = (answer.result as { stopReason?: string } | undefined)?.stopReason
          finish?.(reason === 'cancelled' ? { text: last, stopped: true } : { text: last })
        })
      })
    },
    id: () => sessionId,
    stop() {
      stopped = true
      if (sessionId !== undefined) send({ method: 'session/cancel', params: { sessionId } })
      setTimeout(() => child.proc.kill('SIGTERM'), 1500).unref()
    },
    close() {
      child.proc.stdin?.end()
      setTimeout(() => child.proc.kill('SIGTERM'), 1500).unref()
    },
  }
}
