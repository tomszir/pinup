import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  type AgentConfig,
  type AgentStatus,
  addComment,
  emptyFile,
  setStatus,
} from '@zvirb/pinup-core'
import { load, save } from '@zvirb/pinup-core/node'
import { describe, expect, it } from 'vitest'
import type { AgentBackend, SessionOptions } from './backend.ts'
import { createAgent } from './runner.ts'

const anchor = (source = 'ui/b.pinup.tsx') => ({
  board: 'b',
  artboard: 'a',
  source,
  x: 1,
  y: 2,
  component: [],
  element: '',
  text: '',
  theme: 'light',
})

/** A stand-in backend: one tool step, an edit to ui/a.css in its folder, then its answer. */
function fake(name: string, options: { delay?: number; css?: string } = {}) {
  const opened: SessionOptions[] = []
  let running = 0
  let most = 0
  const backend: AgentBackend = {
    name,
    label: name === 'claude' ? 'Claude' : 'Codex',
    guard: 'test',
    tools: 'test',
    check: async () => ({ ok: true }),
    open(session) {
      opened.push(session)
      let stop: (() => void) | undefined
      return {
        turn(prompt, onStep) {
          const id = /(c\d+)/.exec(prompt)?.[1] ?? '?'
          running++
          most = Math.max(most, running)
          onStep({ kind: 'tool', text: 'Edit ui/a.css' })
          writeFileSync(join(session.cwd, 'ui/a.css'), options.css ?? `.a { color: ${id}; }\n`)
          return new Promise((done) => {
            const timer = setTimeout(() => {
              running--
              onStep({ kind: 'text', text: 'Made the label quieter.' })
              done({ text: `Done: ${id}` })
            }, options.delay ?? 30)
            stop = () => {
              clearTimeout(timer)
              running--
              done({ text: '', stopped: true })
            }
          })
        },
        id: () => `session-${opened.length}`,
        stop: () => stop?.(),
        close() {},
      }
    },
  }
  return { backend, opened, most: () => most }
}

function setup(config: AgentConfig, sources = ['ui/b.pinup.tsx', 'ui/b.pinup.tsx']) {
  const root = mkdtempSync(join(tmpdir(), 'pinup-agent-'))
  mkdirSync(join(root, 'ui'))
  writeFileSync(join(root, 'ui/a.css'), '.a { color: red; }\n')
  const commentsFile = join(root, 'design/comments.json')
  let file = emptyFile()
  for (const [i, source] of sources.entries())
    file = addComment(file, { body: `Comment ${i + 1}`, anchor: anchor(source) }, 't').file
  file = addComment(file, { body: 'Old', anchor: anchor() }, 't').file
  file = setStatus(file, `c${sources.length + 1}`, 'resolved')
  save(commentsFile, file)
  const claude = fake('claude')
  const codex = fake('codex')
  const statuses: AgentStatus[] = []
  const agent = createAgent({
    root,
    commentsFile,
    config,
    onStatus: (status) => statuses.push(status),
    log: () => {},
    backend: (name) =>
      name === 'claude' ? claude.backend : name === 'codex' ? codex.backend : undefined,
  })
  return { root, commentsFile, agent, statuses, claude, codex }
}

const settle = (check: () => boolean) =>
  new Promise<void>((done, fail) => {
    const started = Date.now()
    const tick = () =>
      check()
        ? done()
        : Date.now() - started > 4000
          ? fail(new Error('timed out'))
          : setTimeout(tick, 10)
    tick()
  })

const repliesOf = (file: string, i: number) => load(file).comments[i]?.replies ?? []

describe('the canvas agents, in the tree', () => {
  it('reads `agent: false` from a plain-JS config as off, not as the defaults', () => {
    const { agent } = setup(false as unknown as AgentConfig)
    agent.sync()
    expect(agent.status().enabled).toBe(false)
    expect(agent.status().workers.every((w) => w.current === undefined)).toBe(true)
    agent.close()
  })

  it('takes open comments one at a time, streams its steps, answers and never resolves', async () => {
    const { root, commentsFile, agent, statuses, claude } = setup({})
    agent.sync()
    expect(agent.status().workers[0]?.current?.id).toBe('c1')
    expect(agent.status().queue).toEqual(['c2'])
    await settle(() => repliesOf(commentsFile, 1).length === 1)
    const file = load(commentsFile)
    expect(
      file.comments.map((c) => [c.id, c.status, c.replies.map((r) => `${r.agent}: ${r.body}`)]),
    ).toEqual([
      ['c1', 'open', ['Agent · Claude: Done: c1']],
      ['c2', 'open', ['Agent · Claude: Done: c2']],
      ['c3', 'resolved', []],
    ])
    const steps = statuses.flatMap((s) => s.workers.flatMap((w) => w.current?.steps ?? []))
    expect(steps.map((step) => step.text)).toContain('Edit ui/a.css')
    // One session across both comments, in the project itself.
    expect(claude.opened.map((o) => o.cwd)).toHaveLength(1)
    expect(claude.opened[0]?.env['PINUP_COMMENTS']).toBe(commentsFile)
    // The project's own CLI first on its PATH, never one npx would fetch.
    expect(claude.opened[0]?.env['PATH']?.split(':')[0]).toBe(join(root, 'node_modules/.bin'))
    await settle(() => agent.status().workers[0]?.current === undefined)
    agent.sync()
    expect(agent.status().queue).toEqual([])
    agent.close()
  })

  it('takes a reviewer reply as the next thing to do', async () => {
    const { commentsFile, agent } = setup({})
    agent.sync()
    await settle(() => repliesOf(commentsFile, 1).length === 1)
    const file = load(commentsFile)
    file.comments[0]?.replies.push({ author: 'reviewer', body: 'Still too loud', at: 't' })
    save(commentsFile, file)
    agent.sync()
    await settle(() => repliesOf(commentsFile, 0).length === 3)
    expect(repliesOf(commentsFile, 0).at(-1)?.author).toBe('agent')
    agent.close()
  })

  it('sends one comment to another backend', async () => {
    const { commentsFile, agent, codex } = setup({ send: 'manual' })
    agent.sync()
    expect(agent.status().queue).toEqual([])
    agent.send('c2', 'codex')
    await settle(() => repliesOf(commentsFile, 1).length === 1)
    expect(repliesOf(commentsFile, 1)[0]?.agent).toBe('Agent · Codex')
    expect(codex.opened).toHaveLength(1)
    agent.close()
  })

  it('stops a comment without answering, and never sends that message again', async () => {
    const { commentsFile, agent } = setup({ send: 'manual' })
    agent.send('c1')
    agent.stop('c1')
    await settle(() => agent.status().workers[0]?.current === undefined)
    agent.sync()
    expect(repliesOf(commentsFile, 0)).toEqual([])
    expect(agent.status().queue).toEqual([])
    agent.close()
  })

  it('refuses several agents in one tree', () => {
    expect(() => setup({ maxAgents: 2, isolation: 'tree' })).toThrow(/worktree/)
  })
})

describe('the canvas agents, in copies', () => {
  it('works several comments at once, each in its own copy, one per board', async () => {
    const { root, commentsFile, agent, claude } = setup({ maxAgents: 3 }, [
      'ui/b.pinup.tsx',
      'ui/b.pinup.tsx',
      'ui/c.pinup.tsx',
    ])
    agent.sync()
    // c1 and c3 at once; c2 is on c1's board, so it waits.
    expect(agent.status().workers.map((w) => w.current?.id)).toEqual(['c1', 'c3', undefined])
    expect(agent.status().queue).toEqual(['c2'])
    await settle(() => [0, 1, 2].every((i) => repliesOf(commentsFile, i).length === 1))
    expect(claude.most()).toBe(2)
    expect(claude.opened.map((o) => o.cwd.slice(root.length))).toEqual([
      '/.pinup/branches/c1',
      '/.pinup/branches/c3',
      '/.pinup/branches/c2',
    ])
    // The comments file stays out of copies: agents reply to the real one.
    expect(existsSync(join(root, '.pinup/branches/c1/design/comments.json'))).toBe(false)
    // The project is untouched until Approve.
    expect(readFileSync(join(root, 'ui/a.css'), 'utf8')).toBe('.a { color: red; }\n')
    await settle(() => agent.status().proposals.length === 3)
    expect(agent.status().proposals[0]).toMatchObject({ comment: 'c1', files: ['ui/a.css'] })
    expect(repliesOf(commentsFile, 0)[0]?.agent).toBe('Agent 1 · Claude')

    expect(agent.approve('c1')).toEqual({ applied: ['ui/a.css'] })
    expect(readFileSync(join(root, 'ui/a.css'), 'utf8')).toBe('.a { color: c1; }\n')
    expect(load(commentsFile).comments[0]?.status).toBe('resolved')
    expect(agent.status().proposals.map((p) => p.comment)).toEqual(['c2', 'c3'])
    agent.close()
  })

  it('sends a conflicting proposal back to its agent, with markers in its copy', async () => {
    const { root, commentsFile, agent, claude } = setup({ maxAgents: 2 })
    agent.send('c1')
    await settle(() => repliesOf(commentsFile, 0).length === 1)
    await settle(() => agent.status().workers[0]?.current === undefined)
    // The reviewer edits the same line meanwhile.
    writeFileSync(join(root, 'ui/a.css'), '.a { color: blue; }\n')
    const result = agent.approve('c1')
    expect(result).toEqual({ conflicts: ['ui/a.css'] })
    expect(readFileSync(join(root, 'ui/a.css'), 'utf8')).toBe('.a { color: blue; }\n')
    expect(load(commentsFile).comments[0]?.status).toBe('open')
    expect(agent.status().error).toMatch(/sent back/)
    // Back to the agent, in the same copy, resuming its session.
    await settle(() => claude.opened.length === 2)
    expect(claude.opened[1]?.resume).toBe('session-1')
    agent.close()
  })

  it('drops a proposal when its comment is resolved elsewhere', async () => {
    const { commentsFile, agent } = setup({ maxAgents: 2, send: 'manual' })
    agent.send('c1')
    await settle(() => agent.status().proposals.length === 1)
    await settle(() => agent.status().workers[0]?.current === undefined)
    save(commentsFile, setStatus(load(commentsFile), 'c1', 'resolved'))
    agent.sync()
    expect(agent.status().proposals).toEqual([])
    agent.close()
  })

  it('reconfigures backend, mode, slots and enabled state live without restarting', async () => {
    const { commentsFile, agent, codex } = setup({ enabled: false })
    agent.sync()
    expect(agent.status().enabled).toBe(false)
    expect(agent.status().queue).toEqual([])

    await agent.configure({
      enabled: true,
      backend: 'codex',
      send: 'new',
      isolation: 'worktree',
      maxAgents: 2,
    })
    expect(agent.status()).toMatchObject({
      enabled: true,
      backend: 'codex',
      isolation: 'worktree',
      maxAgents: 2,
    })
    await settle(() => repliesOf(commentsFile, 0).length === 1)
    expect(repliesOf(commentsFile, 0)[0]?.agent).toBe('Agent 1 · Codex')
    expect(codex.opened.length).toBeGreaterThanOrEqual(1)

    await agent.configure({ enabled: false })
    expect(agent.status().enabled).toBe(false)
    agent.close()
  })
})
