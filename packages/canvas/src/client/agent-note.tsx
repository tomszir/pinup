// The comments panel's agent footer: shows who takes comments and expands to configure the CLI,
// model, pickup mode and proposal copies live without editing pinup.local.ts.
import {
  type AgentMode,
  AgentSettings,
  type AgentSettingsView,
  type AgentWorkflow,
} from '@zvirb/pinup-chrome'
import type { AgentStatus, BackendName } from '@zvirb/pinup-core'
import { Show } from 'solid-js'
import { agentStatus } from './agent.ts'

function shortLabel(label: string): string {
  return label.split(' · ')[0] ?? label
}

function toView(s: AgentStatus): AgentSettingsView {
  const mode: AgentMode = !s.enabled ? 'off' : s.send === 'manual' ? 'manual' : 'auto'
  const workflow: AgentWorkflow =
    s.isolation === 'tree'
      ? 'tree'
      : (String(Math.min(3, Math.max(1, s.maxAgents))) as AgentWorkflow)
  const chosen = s.backends.find((b) => b.name === s.backend)
  const name = shortLabel(chosen?.label ?? s.backend)
  const summary = !s.enabled
    ? 'Agents off'
    : [
        s.maxAgents > 1 ? `${s.maxAgents} agents (${name})` : name,
        s.send === 'manual' ? 'Manual' : 'Auto',
        ...(s.isolation === 'worktree' ? ['Copies'] : []),
      ].join(' · ')

  return {
    mode,
    backend: s.backend,
    model: s.model ?? '',
    workflow,
    summary,
    backends: s.backends.map((b) => ({
      name: b.name,
      label: shortLabel(b.label),
      ok: b.ok,
      detail: b.ok ? 'Ready' : (b.problem ?? 'unavailable'),
      guard: b.guard,
    })),
    ...(chosen?.guard ? { guard: chosen.guard } : {}),
    ...(s.error === undefined ? {} : { error: s.error }),
  }
}

export function AgentNote() {
  return (
    <Show when={agentStatus.status()}>
      {(s) => (
        <AgentSettings
          settings={toView(s())}
          open={agentStatus.settingsOpen()}
          onToggle={agentStatus.toggleSettings}
          onMode={(mode) => {
            if (mode === 'off') agentStatus.configure({ enabled: false })
            else if (mode === 'manual') agentStatus.configure({ enabled: true, send: 'manual' })
            else agentStatus.configure({ enabled: true, send: 'new' })
          }}
          onBackend={(backend) => agentStatus.configure({ backend: backend as BackendName })}
          onModel={(model) => agentStatus.configure({ model })}
          onWorkflow={(workflow) => {
            if (workflow === 'tree') agentStatus.configure({ isolation: 'tree', maxAgents: 1 })
            else agentStatus.configure({ isolation: 'worktree', maxAgents: Number(workflow) })
          }}
        />
      )}
    </Show>
  )
}
