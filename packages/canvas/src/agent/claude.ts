// Claude Code: `claude -p` in stream-json mode. One process per session, kept up between turns so
// it remembers what it did; `--resume <session>` carries a session over a restart or into a
// comment's copy of the project. Permissions are enforced by Claude itself (`--allowedTools`).
import type { BackendOptions } from '@zvirb/pinup-core'
import {
  type AgentBackend,
  type AgentSession,
  allCommands,
  once,
  parseLine,
  probeVersion,
  run,
  type SessionOptions,
  type TurnResult,
} from './backend.ts'
import { clip, describeTool } from './steps.ts'

const TOOLS = ['Read', 'Edit', 'Write', 'Glob', 'Grep']

export function claudeAllow(commands: string[], options: BackendOptions): string[] {
  return [...TOOLS, ...commands.map((c) => `Bash(${c}:*)`), ...(options.allow ?? [])]
}

export function claudeCommand(
  options: BackendOptions,
  commands: string[],
  session: Pick<SessionOptions, 'brief' | 'resume' | 'writable'>,
): string[] {
  return [
    ...(options.command ?? [
      'claude',
      '-p',
      '--input-format',
      'stream-json',
      '--output-format',
      'stream-json',
      '--verbose',
      '--permission-mode',
      'acceptEdits',
    ]),
    ...(options.model === undefined ? [] : ['--model', options.model]),
    ...(session.resume === undefined ? [] : ['--resume', session.resume]),
    ...session.writable.flatMap((dir) => ['--add-dir', dir]),
    '--append-system-prompt',
    session.brief,
    '--allowedTools',
    claudeAllow(commands, options).join(','),
    ...(options.args ?? []),
  ]
}

export function claude(options: BackendOptions, commands: string[] | undefined): AgentBackend {
  const allowed = allCommands(commands)
  return {
    name: 'claude',
    label: options.model === undefined ? 'Claude' : `Claude · ${options.model}`,
    guard: `Edits files; runs only ${allowed.join(', ')}`,
    tools:
      'Read files with the Read tool and search with Grep and Glob, not the shell: only the commands listed run without asking, anything else is refused.',
    check: () => probeVersion(options.command ?? ['claude']),
    open: (session) => claudeSession(options, allowed, session),
  }
}

function claudeSession(
  options: BackendOptions,
  commands: string[],
  session: SessionOptions,
): AgentSession {
  let id = session.resume
  let settle: ((result: TurnResult) => void) | undefined
  let onStep: Parameters<AgentSession['turn']>[1] = () => {}
  let stopped = false

  const child = run(
    claudeCommand(options, commands, session),
    { cwd: session.cwd, env: session.env, stdin: 'pipe' },
    (line) => {
      const event = parseLine(line)
      if (event === undefined) return
      if (typeof event['session_id'] === 'string') id = event['session_id']
      if (event['type'] === 'assistant') {
        const message = event['message'] as { content?: Record<string, unknown>[] } | undefined
        for (const block of message?.content ?? []) {
          if (block['type'] === 'text')
            onStep({ kind: 'text', text: clip(String(block['text'] ?? ''), 280) })
          if (block['type'] === 'tool_use')
            onStep({
              kind: 'tool',
              text: describeTool(
                session.cwd,
                String(block['name'] ?? ''),
                (block['input'] ?? {}) as Record<string, unknown>,
              ),
            })
        }
      }
      if (event['type'] === 'result') {
        const text = String(event['result'] ?? '').trim()
        settle?.(
          event['is_error'] === true ? { text, error: clip(text || 'error', 300) } : { text },
        )
      }
    },
  )
  let exited = false
  child.proc.on('error', (failure) => {
    exited = true
    settle?.({ text: '', error: `${options.command?.[0] ?? 'claude'}: ${failure.message}` })
  })
  child.proc.on('exit', (code, signal) => {
    exited = true
    settle?.(
      stopped || signal === 'SIGTERM'
        ? { text: '', stopped: true }
        : { text: '', error: `claude exited (${code ?? signal}): ${child.stderr()}` },
    )
  })

  return {
    turn(prompt, step) {
      onStep = step
      return new Promise((done) => {
        settle = once((result) => {
          settle = undefined
          done(result)
        })
        if (exited) return settle({ text: '', error: 'claude is not running' })
        const message = { type: 'user', message: { role: 'user', content: prompt } }
        child.proc.stdin?.write(`${JSON.stringify(message)}\n`)
      })
    },
    id: () => id,
    stop() {
      stopped = true
      child.proc.kill('SIGTERM')
    },
    close() {
      child.proc.stdin?.end()
    },
  }
}
