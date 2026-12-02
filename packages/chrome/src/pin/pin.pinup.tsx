import { defineBoard } from '@zvirb/pinup-solid'
import { For } from 'solid-js'
import type { PinState } from '../model.ts'
import { Pin } from './pin.tsx'

const STATES: [PinState, string][] = [
  ['open', 'Open: waiting on someone'],
  ['queued', 'Queued for the agent'],
  ['working', 'Agent working on it'],
  ['agent', 'Agent replied'],
  ['review', 'Fixed, needs a human OK'],
  ['resolved', 'Resolved (hidden by default)'],
  ['draft', 'Being written'],
]

export default defineBoard({
  title: 'Pins',
  group: 'Multi-user',
  artboards: [
    {
      id: 'states',
      title: 'States',
      width: 1040,
      render: () => (
        <div style={{ display: 'flex', gap: '36px', padding: '56px 32px 24px' }}>
          <For each={STATES}>
            {([state, label], i) => (
              <div style={{ display: 'grid', gap: '14px', width: '120px' }}>
                <Pin state={state} number={i() + 3} />
                <span style={{ color: 'var(--pu-color-ink-2)', 'font-size': '12px' }}>{label}</span>
              </div>
            )}
          </For>
        </div>
      ),
    },
  ],
})
