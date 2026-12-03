// The canvas agents: `maxAgents` workers, given open comments one at a time each. A worker drives
// one backend (./backend.ts) at a time; a comment can be sent to another. The runner knows the
// comments file, the queue and the copies; it knows nothing about any one CLI.
//
//   tree       one worker, editing the project in place: the canvas hot-reloads as it works. One
//              session across comments (it remembers what it did), fresh every `rotate` comments.
//   worktree   each comment gets a copy of the project (./copies.ts), shown on the canvas as a
//              proposal. A session per comment, resumed when the reviewer replies. Approve merges.
//
// Approving stays with the reviewer: agents are told never to resolve.
import { delimiter, dirname, join, relative, sep } from 'node:path'
import {
  type AgentConfig,
  type AgentStatus,
  type AgentStep,
  type AgentWorker,
  addReply,
  agentSlots,
  awaitsAgent,
  type BackendInfo,
  type BackendName,
  backendName,
  type CommentFile,
  type DesignComment,
  type Proposal,
  setStatus,
} from '@zvirb/pinup-core'
import { load, sanitizeAgentPatch, save, writeAgentSettings } from '@zvirb/pinup-core/node'
import { type AgentBackend, type AgentSession, allCommands, type TurnResult } from './backend.ts'
import { brief, prompt } from './brief.ts'
import { createCopies, type MergeResult } from './copies.ts'
import { checkBackends, makeBackend } from './registry.ts'
import { clip } from './steps.ts'

interface Job {
  id: string
  /** How many replies the comment had when it was queued: one job per thing the reviewer said. */
  seen: number
  /** Sent to a backend other than the default. */
  backend?: string
  /** Why it came back without the reviewer saying anything: a merge conflict. */
  note?: string
}

interface Worker {
  id: string
  name: string
  backend: string
  /** Tree isolation: the session kept between comments, and whose it is. */
  session?: AgentSession | undefined
  sessionBackend?: string
  /** The session of the turn in progress, to stop it. */
  active?: AgentSession | undefined
  current?: (Job & { since: string; steps: AgentStep[]; source: string }) | undefined
  done: number
}

export interface AgentOptions {
  root: string
  commentsFile: string
  config: AgentConfig | undefined
  /** Save in-canvas configuration changes to `.pinup/agent.json`. */
  persist?: boolean
  onStatus: (status: AgentStatus) => void
  log: (line: string) => void
  /** Tests swap in their own backends. */
  backend?: (name: string) => AgentBackend | undefined
}

export function createAgent(options: AgentOptions) {
  const { root, commentsFile } = options
  // `agent: false` isn't a config, but a plain-JS one may say it: it means off, not the defaults.
  const initial = options.config || undefined
  const baseCommands = initial?.commands
  const baseBackends = initial?.backends
  const baseCustom = typeof initial?.backend === 'object' ? initial.backend : undefined
  const rotate = initial?.rotate ?? 12

  let active = initial !== undefined && initial.enabled !== false
  let { isolation, maxAgents } = agentSlots(initial)
  let send: 'new' | 'manual' = initial?.send ?? 'new'
  let fallback = backendName(initial)
  let model = initial?.model

  const commands = allCommands(baseCommands)
  const copies = createCopies(root, [relative(root, commentsFile).split(sep).join('/')])

  const effectiveConfig = (): AgentConfig => ({
    ...(baseBackends === undefined ? {} : { backends: baseBackends }),
    ...(baseCommands === undefined ? {} : { commands: baseCommands }),
    backend: baseCustom?.name === fallback ? baseCustom : (fallback as BackendName),
    ...(model === undefined || model === '' ? {} : { model }),
    send,
    isolation,
    maxAgents,
  })

  const backendFor = (name: string) =>
    options.backend?.(name) ?? makeBackend(effectiveConfig(), name)

  const workers: Worker[] = Array.from({ length: maxAgents }, (_, i) => ({
    id: `agent-${i + 1}`,
    name: maxAgents === 1 ? 'Agent' : `Agent ${i + 1}`,
    backend: fallback,
    done: 0,
  }))
  const queue: Job[] = []
  /** `<id>:<replies>` already given to an agent (or stopped): never auto-sent twice. */
  const handled = new Set<string>()
  let backends: BackendInfo[] = []
  let proposals: Proposal[] = []
  let error: string | undefined
  let closed = false

  const renameWorkers = () => {
    workers.forEach((w, i) => {
      w.id = `agent-${i + 1}`
      w.name = workers.length === 1 ? 'Agent' : `Agent ${i + 1}`
    })
  }

  const view = (worker: Worker): AgentWorker => ({
    id: worker.id,
    name: worker.name,
    backend: worker.backend,
    running: worker.session !== undefined || worker.active !== undefined,
    ...(worker.current === undefined
      ? {}
      : {
          current: {
            id: worker.current.id,
            since: worker.current.since,
            steps: worker.current.steps,
          },
        }),
  })

  const status = (): AgentStatus => ({
    enabled: active,
    send,
    isolation,
    maxAgents,
    backend: fallback,
    ...(model === undefined || model === '' ? {} : { model }),
    workers: workers.map(view),
    queue: queue.map((job) => job.id),
    backends,
    proposals,
    ...(error === undefined ? {} : { error }),
  })
  const report = () => {
    if (!closed) options.onStatus(status())
  }

  const refreshProposals = () => {
    if (isolation !== 'worktree') return
    proposals = copies.list().flatMap((id) => {
      const meta = copies.meta(id)
      if (meta === undefined) return []
      return [
        {
          comment: meta.comment,
          branch: id,
          label: meta.label,
          files: copies.changes(id).map((change) => change.path),
        },
      ]
    })
  }

  const busy = (id: string) => workers.some((w) => w.current?.id === id)
  const comments = (): CommentFile => load(commentsFile)
  const find = (id: string) => comments().comments.find((c) => c.id === id)

  function next() {
    if (closed) return
    for (const worker of workers) {
      if (worker.current !== undefined) continue
      // Two agents never work on one board at once: they would change the same component.
      const taken = new Set(workers.flatMap((w) => (w.current ? [w.current.source] : [])))
      const index = queue.findIndex((job) => {
        const comment = find(job.id)
        return comment !== undefined && !taken.has(comment.anchor.source)
      })
      if (index < 0) break
      const [job] = queue.splice(index, 1)
      if (job !== undefined) void take(worker, job)
    }
    // Resolved or deleted while queued.
    const open = new Set(
      comments()
        .comments.filter((c) => c.status === 'open')
        .map((c) => c.id),
    )
    for (let i = queue.length - 1; i >= 0; i--)
      if (!open.has(queue[i]?.id ?? '')) queue.splice(i, 1)
    report()
  }

  async function take(worker: Worker, job: Job) {
    const comment = find(job.id)
    if (comment === undefined || comment.status !== 'open') return next()
    const copy = isolation === 'worktree' ? copies.meta(comment.id) : undefined
    const name = job.backend ?? copy?.backend ?? fallback
    const backend = backendFor(name)
    if (backend === undefined) {
      error = `no backend "${name}"`
      return next()
    }
    worker.backend = name
    worker.current = {
      ...job,
      since: new Date().toISOString(),
      steps: [],
      source: comment.anchor.source,
    }
    // A conflict's message stays up while its agent works it out.
    if (job.note === undefined) error = undefined
    const signature = `${worker.name} · ${backend.label}`
    const cwd = isolation === 'tree' ? root : copies.dirOf(comment.id)
    const env = {
      PINUP_COMMENTS: commentsFile,
      PINUP_AGENT_NAME: signature,
      // The project's own `pinup` comes first: `npx pinup` would fetch an unrelated npm package.
      PATH: [
        join(cwd, 'node_modules/.bin'),
        join(root, 'node_modules/.bin'),
        process.env['PATH'] ?? '',
      ]
        .filter(Boolean)
        .join(delimiter),
    }
    let session: AgentSession
    try {
      if (isolation === 'tree') {
        // Sent to another backend: that one gets a session of its own.
        if (worker.session !== undefined && worker.sessionBackend !== name) {
          worker.session.close()
          worker.session = undefined
        }
        worker.session ??= backend.open({
          cwd: root,
          brief: brief({ tools: backend.tools, commands }),
          env,
          writable: [],
        })
        worker.sessionBackend = name
        session = worker.session
      } else {
        if (copy === undefined) {
          copies.create(comment.id, {
            label: `${worker.name} · ${backend.label} (#${comment.id.replace(/\D/g, '')})`,
            comment: comment.id,
            agent: worker.id,
            backend: name,
            createdAt: new Date().toISOString(),
          })
          refreshProposals()
        }
        const dir = copies.dirOf(comment.id)
        const resume = copy?.backend === name ? copy.session : undefined
        session = backend.open({
          cwd: dir,
          brief: brief({ tools: backend.tools, commands, copy: { dir } }),
          env,
          writable: [dirname(commentsFile)],
          ...(resume === undefined ? {} : { resume }),
        })
      }
    } catch (failure) {
      worker.current = undefined
      error = `${backend.label}: ${(failure as Error).message}`
      options.log(`agent: ${error}`)
      return next()
    }
    worker.active = session
    options.log(`agent: ${worker.name} (${backend.label}) on ${job.id}`)
    report()
    const result = await session.turn(prompt(comment, job.seen, job.note), (step) => {
      const current = worker.current
      if (current === undefined || step.text === '') return
      current.steps.push({ ...step, at: new Date().toISOString() })
      if (current.steps.length > 40) current.steps.splice(0, current.steps.length - 40)
      report()
    })
    worker.active = undefined
    finish(worker, job, session, result, signature)
  }

  /** The turn is over. If it never answered on the thread, its last words become the answer. */
  function finish(
    worker: Worker,
    job: Job,
    session: AgentSession,
    result: TurnResult,
    signature: string,
  ) {
    worker.current = undefined
    worker.done++
    if (closed) return
    if (result.stopped) {
      const current = find(job.id)
      handled.add(`${job.id}:${current?.replies.length ?? job.seen}`)
    } else {
      const file = comments()
      const comment = file.comments.find((c) => c.id === job.id)
      const answered = comment?.replies.slice(job.seen).some((r) => r.author === 'agent') ?? false
      if (comment !== undefined && !answered) {
        const text = result.text.trim()
        const body =
          result.error !== undefined || text === ''
            ? 'I stopped without an answer. Reply to have me try again.'
            : clip(text, 1200)
        const next = addReply(
          file,
          job.id,
          { author: 'agent', body, agent: signature },
          new Date().toISOString(),
        )
        // Its own reply must not queue the comment again.
        handled.add(`${job.id}:${next.comments.find((c) => c.id === job.id)?.replies.length ?? 0}`)
        save(commentsFile, next)
      }
    }
    error = result.error
    if (result.error !== undefined) options.log(`agent: ${result.error}`)
    if (isolation === 'tree') {
      // A session that failed or was stopped is gone; a healthy one is renewed every `rotate`.
      if (result.stopped || result.error !== undefined || worker.done % rotate === 0) {
        if (!result.stopped) session.close()
        worker.session = undefined
      }
    } else {
      const id = session.id()
      if (id !== undefined) copies.update(job.id, { session: id })
      session.close()
      refreshProposals()
    }
    next()
  }

  const enqueue = (comment: DesignComment, extra: Omit<Job, 'id' | 'seen'> = {}) => {
    const key = `${comment.id}:${comment.replies.length}`
    if (handled.has(key) && extra.note === undefined) return false
    if (busy(comment.id) || queue.some((job) => job.id === comment.id)) return false
    handled.add(key)
    queue.push({ id: comment.id, seen: comment.replies.length, ...extra })
    return true
  }

  const stopOn = (id: string) => {
    const worker = workers.find((w) => w.current?.id === id)
    worker?.active?.stop()
  }

  const refreshBackends = async () => {
    const infos = await checkBackends(effectiveConfig())
    if (closed) return
    backends = infos
    if (active) {
      const chosen = infos.find((info) => info.name === fallback)
      if (chosen !== undefined && !chosen.ok) {
        error = `${chosen.label}: ${chosen.problem ?? 'unavailable'}`
        options.log(`agent: ${error}`)
      }
    }
    report()
  }

  refreshProposals()
  if (active || options.backend === undefined) {
    void refreshBackends()
  }

  const sync = (file: CommentFile = comments()) => {
    if (!active) return
    if (send === 'new')
      for (const comment of file.comments) if (awaitsAgent(comment)) enqueue(comment)
    if (isolation === 'worktree') {
      // A copy whose comment was resolved or deleted elsewhere has nothing left to propose.
      const open = new Set(file.comments.filter((c) => c.status === 'open').map((c) => c.id))
      let pruned = false
      for (const id of copies.list())
        if (!open.has(id) && !busy(id)) {
          copies.discard(id)
          pruned = true
        }
      if (pruned) refreshProposals()
    }
    next()
  }

  return {
    status,
    sync,

    /** Updates personal agent settings live from the canvas, without touching `commands`. */
    async configure(raw: Record<string, unknown>) {
      const patch = sanitizeAgentPatch(raw)
      if (typeof raw['backend'] === 'string' && raw['backend'] === baseCustom?.name) {
        fallback = baseCustom.name
      }
      if (options.persist) writeAgentSettings(root, patch)
      const prevBackend = fallback
      const prevModel = model
      const prevIsolation = isolation

      if (patch.enabled !== undefined) active = patch.enabled
      if (patch.backend !== undefined) fallback = patch.backend
      if (patch.model !== undefined) model = patch.model === '' ? undefined : patch.model
      if (patch.send !== undefined) send = patch.send
      if (patch.isolation !== undefined) isolation = patch.isolation
      if (patch.maxAgents !== undefined) maxAgents = patch.maxAgents
      if (isolation === 'tree') maxAgents = 1
      else if (maxAgents > 1) isolation = 'worktree'

      error = undefined
      if (!active) {
        queue.length = 0
        for (const worker of workers) {
          worker.active?.stop()
          worker.session?.close()
          worker.session = undefined
        }
      } else if (fallback !== prevBackend || model !== prevModel || isolation !== prevIsolation) {
        for (const worker of workers) {
          if (worker.current === undefined) {
            worker.session?.close()
            worker.session = undefined
            worker.backend = fallback
          }
        }
      }

      while (workers.length > maxAgents) {
        const idle = workers.findLastIndex((w) => w.current === undefined)
        if (idle < 0) break
        workers[idle]?.session?.close()
        workers.splice(idle, 1)
      }
      while (workers.length < maxAgents) {
        workers.push({ id: '', name: '', backend: fallback, done: 0 })
      }
      renameWorkers()

      if (isolation === 'worktree') refreshProposals()
      else proposals = []

      if (options.backend === undefined) await refreshBackends()
      if (active) sync()
      else report()
    },

    /** "Send to agent": queue it now, whoever spoke last, on this backend or the default. */
    send(id: string, backend?: string) {
      if (!active) return
      const comment = find(id)
      if (comment === undefined || comment.status !== 'open') return
      handled.delete(`${comment.id}:${comment.replies.length}`)
      if (enqueue(comment, backend === undefined ? {} : { backend })) next()
    },

    /** Stops the comment it is on (or every agent). The queue carries on. */
    stop(id?: string) {
      if (id !== undefined) return stopOn(id)
      for (const worker of workers) worker.active?.stop()
    },

    /**
     * Worktree isolation: copies a comment's change into the project and resolves it. On a
     * conflict, nothing changes in the project and the comment goes back to its agent.
     */
    approve(id: string): MergeResult | { problem: string } {
      if (isolation !== 'worktree') return { problem: 'tree isolation: nothing to merge' }
      const meta = copies.meta(id)
      if (meta === undefined) return { problem: `no proposal for ${id}` }
      if (busy(id)) return { problem: `${id}: an agent is still working on it` }
      const result = copies.merge(id)
      const comment = find(id)
      if ('applied' in result) {
        copies.discard(id)
        if (comment !== undefined) save(commentsFile, setStatus(comments(), id, 'resolved'))
        error = undefined
      } else if (comment !== undefined) {
        const files = result.conflicts.join(', ')
        error = `${id}: ${files} changed in the project meanwhile; sent back to the agent`
        enqueue(comment, {
          backend: meta.backend,
          note: `Since you started, the project changed in ${files}. In your folder ${result.conflicts.length === 1 ? 'that file now holds' : 'those files now hold'} conflict markers (project / proposal) against the current version. Resolve them, keeping both the newer edits and your change, run the checks again, then reply.`,
        })
      }
      refreshProposals()
      next()
      return result
    },

    /** Worktree isolation: drops a comment's change. The comment stays open. */
    discard(id: string) {
      stopOn(id)
      copies.discard(id)
      refreshProposals()
      report()
    },

    close() {
      closed = true
      queue.length = 0
      for (const worker of workers) {
        worker.active?.stop()
        worker.session?.close()
      }
    },
  }
}

export type Agent = ReturnType<typeof createAgent>
