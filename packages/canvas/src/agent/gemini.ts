// Google Gemini CLI: `gemini -p … --output-format stream-json`, one process per turn, `--resume
// <session>` to carry on. `--approval-mode auto_edit` lets it edit files; shell commands run only
// when listed in `--allowed-tools`, anything else is refused (there is no one to ask).
//
// Written against Gemini CLI's documented headless mode; it isn't installed where this was built,
// so the event names are the documented ones and the tests replay them, not a live run.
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
} from './backend.ts'
import { clip, describeGeminiTool } from './steps.ts'

export function geminiCommand(
  options: BackendOptions,
  commands: string[],
  session: Pick<SessionOptions, 'writable'>,
  prompt: string,
  resume: string | undefined,
): string[] {
  return [
    ...(options.command ?? ['gemini']),
    '--output-format',
    'stream-json',
    '--approval-mode',
    'auto_edit',
    ...(options.model === undefined ? [] : ['--model', options.model]),
    ...(resume === undefined ? [] : ['--resume', resume]),
    ...session.writable.flatMap((dir) => ['--include-directories', dir]),
    '--allowed-tools',
    commands.map((c) => `run_shell_command(${c})`).join(','),
    ...(options.args ?? []),
    '--prompt',
    prompt,
  ]
}

export function gemini(options: BackendOptions, commands: string[] | undefined): AgentBackend {
  const allowed = allCommands(commands)
  return {
    name: 'gemini',
    label: options.model === undefined ? 'Gemini' : `Gemini · ${options.model}`,
    guard: `Edits files; runs only ${allowed.join(', ')}`,
    tools:
      'Read and search with your file tools (read_file, glob, search_file_content), not the shell: only the commands listed run, anything else is refused.',
    check: () => probeVersion(options.command ?? ['gemini']),
    open: (session) => geminiSession(options, allowed, session),
  }
}

function geminiSession(
  options: BackendOptions,
  commands: string[],
  session: SessionOptions,
): AgentSession {
  let id = session.resume
  let briefed = id !== undefined
  let current: ReturnType<typeof run> | undefined
  let stopped = false

  return {
    turn(prompt, onStep) {
      return new Promise((resolve) => {
        const done = once(resolve)
        const text = briefed ? prompt : `${session.brief}\n\n${prompt}`
        briefed = true
        // Assistant text streams in deltas: one step per message, said when the next thing starts.
        let message = ''
        let last = ''
        const flush = () => {
          if (message.trim() === '') return
          last = message.trim()
          onStep({ kind: 'text', text: clip(last, 280) })
          message = ''
        }
        let failure: string | undefined
        current = run(
          geminiCommand(options, commands, session, text, id),
          { cwd: session.cwd, env: session.env, stdin: 'ignore' },
          (line) => {
            const event = parseLine(line)
            if (event === undefined) return
            switch (event['type']) {
              case 'init':
                if (typeof event['session_id'] === 'string') id = event['session_id']
                break
              case 'message':
                if (event['role'] === 'assistant') {
                  if (event['delta'] !== true) flush()
                  message += String(event['content'] ?? '')
                  if (event['delta'] !== true) flush()
                }
                break
              case 'tool_use':
                flush()
                onStep({
                  kind: 'tool',
                  text: describeGeminiTool(
                    session.cwd,
                    String(event['tool_name'] ?? ''),
                    (event['parameters'] ?? {}) as Record<string, unknown>,
                  ),
                })
                break
              case 'error':
                failure = String(event['message'] ?? 'error')
                break
              case 'result':
                flush()
                if (event['status'] === 'error') {
                  const error = event['error'] as { message?: string } | undefined
                  failure = error?.message ?? failure ?? 'error'
                }
                break
            }
          },
        )
        const child = current
        child.proc.on('error', (error) =>
          done({ text: '', error: `${options.command?.[0] ?? 'gemini'}: ${error.message}` }),
        )
        child.proc.on('exit', (code, signal) => {
          if (current === child) current = undefined
          flush()
          if (stopped || signal === 'SIGTERM') return done({ text: last, stopped: true })
          if (failure !== undefined) return done({ text: last, error: clip(failure, 300) })
          done(
            code === 0
              ? { text: last }
              : { text: last, error: `gemini exited (${code ?? signal}): ${child.stderr()}` },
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
