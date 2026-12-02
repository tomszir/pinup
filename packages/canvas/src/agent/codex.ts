// OpenAI Codex: `codex exec --json`, one process per turn, `exec resume <thread>` to carry on.
// Codex can't allow single commands: its boundary is the sandbox (`workspace-write`: writes only
// inside the working folder and the `--add-dir`s, no network). The canvas says so.
import type { BackendOptions } from '@zvirb/pinup-core'
import {
  type AgentBackend,
  type AgentSession,
  once,
  parseLine,
  probeVersion,
  run,
  type SessionOptions,
  succeeds,
} from './backend.ts'
import { clip, commandStep, toolStep } from './steps.ts'

export function codexCommand(
  options: BackendOptions,
  session: Pick<SessionOptions, 'cwd' | 'writable'>,
  prompt: string,
  resume: string | undefined,
): string[] {
  const head = options.command ?? ['codex', 'exec']
  // Sandbox and folders belong to `exec`; `resume` takes the session and the prompt.
  const scope = [
    '--sandbox',
    'workspace-write',
    '--cd',
    session.cwd,
    ...session.writable.flatMap((dir) => ['--add-dir', dir]),
  ]
  const own = [
    '--json',
    '--skip-git-repo-check',
    ...(options.model === undefined ? [] : ['--model', options.model]),
    ...(options.args ?? []),
  ]
  return resume === undefined
    ? [...head, ...scope, ...own, prompt]
    : [...head, ...scope, 'resume', ...own, resume, prompt]
}

export function codex(options: BackendOptions): AgentBackend {
  const bin = options.command ?? ['codex']
  return {
    name: 'codex',
    label: options.model === undefined ? 'Codex' : `Codex · ${options.model}`,
    guard: 'Sandboxed to its folder, no network: may run any command there',
    tools:
      'Read and search with the shell (rg, sed -n, ls). You are sandboxed to this folder with no network: never install packages.',
    async check() {
      const version = await probeVersion(bin)
      if (!version.ok || options.command !== undefined) return version
      return (await succeeds(['codex', 'login', 'status']))
        ? version
        : { ...version, ok: false, problem: 'codex is not signed in: run `codex login`' }
    },
    open: (session) => codexSession(options, session),
  }
}

type Item = Record<string, unknown> & { type?: string }

function codexSession(options: BackendOptions, session: SessionOptions): AgentSession {
  let id = session.resume
  let briefed = id !== undefined
  let current: ReturnType<typeof run> | undefined
  let stopped = false

  return {
    turn(prompt, onStep) {
      return new Promise((resolve) => {
        const done = once(resolve)
        // Codex has no system-prompt flag: the brief leads the session's first message.
        const text = briefed ? prompt : `${session.brief}\n\n${prompt}`
        briefed = true
        let last = ''
        let failure: string | undefined
        const onItem = (item: Item, phase: string) => {
          switch (item.type) {
            case 'agent_message':
              if (phase === 'item.completed') {
                last = String(item['text'] ?? '')
                onStep({ kind: 'text', text: clip(last, 280) })
              }
              break
            case 'command_execution':
              if (phase === 'item.started')
                onStep({ kind: 'tool', text: commandStep(session.cwd, String(item['command'])) })
              break
            case 'file_change':
              if (phase === 'item.completed')
                for (const change of (item['changes'] ?? []) as { path?: string; kind?: string }[])
                  onStep({
                    kind: 'tool',
                    text: toolStep(
                      session.cwd,
                      change.kind === 'add' ? 'write' : 'edit',
                      change.path ?? '',
                    ),
                  })
              break
            case 'mcp_tool_call':
              if (phase === 'item.started')
                onStep({ kind: 'tool', text: `${item['server']}: ${item['tool']}` })
              break
            case 'web_search':
              if (phase === 'item.started')
                onStep({
                  kind: 'tool',
                  text: `Search the web "${clip(String(item['query']), 60)}"`,
                })
              break
          }
        }
        current = run(
          codexCommand(options, session, text, id),
          { cwd: session.cwd, env: session.env, stdin: 'ignore' },
          (line) => {
            const event = parseLine(line)
            if (event === undefined) return
            const type = String(event['type'] ?? '')
            if (type === 'thread.started' && typeof event['thread_id'] === 'string')
              id = event['thread_id']
            if (type.startsWith('item.')) onItem((event['item'] ?? {}) as Item, type)
            if (type === 'turn.failed')
              failure = String((event['error'] as { message?: string })?.message ?? 'turn failed')
            if (type === 'turn.completed') done({ text: last })
          },
        )
        const child = current
        child.proc.on('error', (error) =>
          done({ text: '', error: `${options.command?.[0] ?? 'codex'}: ${error.message}` }),
        )
        child.proc.on('exit', (code, signal) => {
          if (current === child) current = undefined
          if (stopped || signal === 'SIGTERM') return done({ text: last, stopped: true })
          if (failure !== undefined) return done({ text: last, error: clip(failure, 300) })
          done(
            code === 0
              ? { text: last }
              : { text: last, error: `codex exited (${code ?? signal}): ${child.stderr()}` },
          )
        })
      })
    },
    id: () => id,
    stop() {
      stopped = true
      current?.proc.kill('SIGTERM')
    },
    close() {
      current?.proc.kill('SIGTERM')
    },
  }
}
