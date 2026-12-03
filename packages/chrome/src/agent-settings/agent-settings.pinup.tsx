import { defineBoard } from '@zvirb/pinup-solid'
import { createSignal } from 'solid-js'
import type { AgentSettingsView } from '../model.ts'
import { AgentSettings } from './agent-settings.tsx'

const card = {
  padding: 'var(--pu-space-4)',
  background: 'var(--pu-color-surface)',
  'border-radius': 'var(--pu-radius-lg)',
  'box-shadow': 'var(--pu-shadow-md)',
}

const sample: AgentSettingsView = {
  mode: 'auto',
  backend: 'claude',
  model: '',
  workflow: '2',
  summary: '2 agents (Claude) · Auto',
  guard: 'May edit files in its copy and run pnpm check',
  backends: [
    { name: 'claude', label: 'Claude', ok: true, detail: 'Ready' },
    { name: 'codex', label: 'Codex', ok: true, detail: 'Ready' },
    { name: 'antigravity', label: 'Antigravity', ok: true, detail: 'Ready' },
    { name: 'gemini', label: 'Gemini', ok: false, detail: 'not installed' },
  ],
}

function LiveSettings(props: { initialOpen: boolean }) {
  const [open, setOpen] = createSignal(props.initialOpen)
  const [view, setView] = createSignal(sample)
  return (
    <div style={{ padding: 'var(--pu-space-5)' }}>
      <div style={card}>
        <AgentSettings
          settings={view()}
          open={open()}
          onToggle={() => setOpen(!open())}
          onMode={(mode) => setView((v) => ({ ...v, mode }))}
          onBackend={(backend) => setView((v) => ({ ...v, backend }))}
          onWorkflow={(workflow) => setView((v) => ({ ...v, workflow }))}
          onModel={(model) => setView((v) => ({ ...v, model }))}
        />
      </div>
    </div>
  )
}

export default defineBoard({
  title: 'Agent settings',
  group: 'Multi-user',
  note: 'Pick the CLI, model, pickup mode and proposal copies straight from the canvas.',
  artboards: [
    {
      id: 'open',
      title: 'Expanded',
      width: 352,
      render: () => <LiveSettings initialOpen={true} />,
    },
    {
      id: 'closed',
      title: 'Collapsed footnote',
      width: 352,
      render: () => <LiveSettings initialOpen={false} />,
    },
  ],
})
