import { defineBoard } from '@zvirb/pinup-solid'
import Plus from 'lucide-solid/icons/plus'
import SendHorizontal from 'lucide-solid/icons/send-horizontal'
import X from 'lucide-solid/icons/x'
import { For } from 'solid-js'
import { IconButton } from '../icon-button/icon-button.tsx'
import { Button, type ButtonKind } from './button.tsx'

const KINDS: ButtonKind[] = ['primary', 'secondary', 'quiet', 'danger']
const LABEL: Record<ButtonKind, string> = {
  primary: 'Resolve',
  secondary: 'Reopen',
  quiet: 'Ask again',
  danger: 'Delete',
}

const grid = {
  display: 'grid',
  'grid-template-columns': 'repeat(5, max-content)',
  gap: 'var(--pu-space-4) var(--pu-space-6)',
  'align-items': 'center',
  padding: 'var(--pu-space-6)',
} as const
const head = { color: 'var(--pu-color-ink-2)', font: 'var(--pu-font-caption)' }

export default defineBoard({
  title: 'Buttons',
  group: 'Basics',
  note: 'The one button every chrome surface uses: four kinds, two sizes. One primary per surface.',
  order: -1,
  artboards: [
    {
      id: 'kinds',
      title: 'Kinds and states',
      width: 640,
      render: () => (
        <div style={grid}>
          <span />
          <span style={head}>Default</span>
          <span style={head}>Small</span>
          <span style={head}>With icon</span>
          <span style={head}>Disabled</span>
          <For each={KINDS}>
            {(kind) => (
              <>
                <span style={head}>{kind}</span>
                <Button kind={kind}>{LABEL[kind]}</Button>
                <Button kind={kind} size="sm">
                  {LABEL[kind]}
                </Button>
                <Button kind={kind} icon={<Plus aria-hidden="true" />}>
                  {LABEL[kind]}
                </Button>
                <Button kind={kind} disabled>
                  {LABEL[kind]}
                </Button>
              </>
            )}
          </For>
        </div>
      ),
    },
    {
      id: 'toggles',
      title: 'Toggles, sending, icon only',
      width: 520,
      render: () => (
        <div style={{ ...grid, 'grid-template-columns': 'repeat(3, max-content)' }}>
          <Button size="sm" pressed={false}>
            Pick
          </Button>
          <Button size="sm" pressed>
            Picked
          </Button>
          <Button size="sm" pressed disabled>
            Picked
          </Button>
          <Button kind="primary" trailing={<SendHorizontal aria-hidden="true" />}>
            Reply
          </Button>
          <Button kind="primary" disabled trailing={<SendHorizontal aria-hidden="true" />}>
            Reply
          </Button>
          <span style={{ display: 'flex', gap: 'var(--pu-space-2)' }}>
            <IconButton label="Close">
              <X stroke-width={1.75} aria-hidden="true" />
            </IconButton>
            <IconButton label="Close" size="md">
              <X stroke-width={1.75} aria-hidden="true" />
            </IconButton>
          </span>
        </div>
      ),
    },
  ],
})
