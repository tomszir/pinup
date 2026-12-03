// The canvas agents' status, as the dev server reports it (../agent/runner.ts): which comment
// each is on, what it has done, what is queued, which backends can run, which changes wait for
// Approve. Pushed over HMR as it changes, fetched once on load.
import { hot } from 'virtual:pinup'
import {
  AGENT_EVENT,
  AGENT_PATH,
  type AgentSettingsPatch,
  type AgentStatus,
} from '@zvirb/pinup-core'
import { createRoot, createSignal } from 'solid-js'

export const agentStatus = createRoot(() => {
  const [status, setStatus] = createSignal<AgentStatus | undefined>()
  const [settingsOpen, setSettingsOpen] = createSignal(false)
  const call = async (method: string, path = '', body?: unknown) => {
    try {
      const init: RequestInit =
        body === undefined
          ? { method }
          : {
              method,
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body),
            }
      const response = await fetch(`${AGENT_PATH}${path}`, init)
      if (response.ok) setStatus((await response.json()) as AgentStatus)
    } catch {
      setStatus(undefined)
    }
  }
  void call('GET')
  hot?.on(AGENT_EVENT, (next: AgentStatus) => setStatus(next))
  const workerOn = (id: string) => status()?.workers.find((w) => w.current?.id === id)
  const backend = (name: string) => status()?.backends.find((b) => b.name === name)
  return {
    status,
    reachable: () => status() !== undefined,
    enabled: () => status()?.enabled === true,
    settingsOpen,
    openSettings: () => setSettingsOpen(true),
    toggleSettings: () => setSettingsOpen(!settingsOpen()),
    configure: (patch: AgentSettingsPatch) => void call('POST', '/config', patch),
    /** `working`, `queued`, or nothing: where a comment stands with the agents. */
    of: (id: string): 'working' | 'queued' | undefined => {
      if (workerOn(id) !== undefined) return 'working'
      return status()?.queue.includes(id) ? 'queued' : undefined
    },
    workerOn,
    /** The worker's signature: `Agent 2 · Codex`. */
    who: (worker: { name: string; backend: string }) =>
      `${worker.name} · ${backend(worker.backend)?.label ?? worker.backend}`,
    running: () => status()?.workers.filter((w) => w.running) ?? [],
    proposal: (id: string) => status()?.proposals.find((p) => p.comment === id),
    /** Backends that can run, the default first. */
    available: () => {
      const s = status()
      if (s === undefined) return []
      const ok = s.backends.filter((b) => b.ok)
      return [...ok.filter((b) => b.name === s.backend), ...ok.filter((b) => b.name !== s.backend)]
    },
    send: (id: string, backend?: string) =>
      void call('POST', `/send/${id}${backend === undefined ? '' : `?backend=${backend}`}`),
    stop: (id: string) => void call('POST', `/stop/${id}`),
    approve: (id: string) => void call('POST', `/approve/${id}`),
    discard: (id: string) => void call('POST', `/discard/${id}`),
  }
})
