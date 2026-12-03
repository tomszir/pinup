import { defineBoard } from '@zvirb/pinup-solid'
import { createSignal } from 'solid-js'
import { Artboard } from '../artboard/artboard.tsx'
import { MiniScreen } from '../mini-screen/mini-screen.tsx'
import { Compare } from './compare.tsx'

const pad = { padding: 'var(--pu-space-6)' }

function InteractiveCompare(props: { initial: number }) {
  const [split, setSplit] = createSignal(props.initial)
  return (
    <div style={pad}>
      <Artboard title="Empty" size="260 × 320" width={260} height={320} status="proposal">
        <Compare
          before={<MiniScreen kind="empty-a" />}
          after={<MiniScreen kind="empty-b" />}
          split={split()}
          beforeLabel="Current"
          afterLabel="Proposed"
          onSplit={setSplit}
        />
      </Artboard>
    </div>
  )
}

export default defineBoard({
  title: 'Compare',
  group: 'Review',
  note: 'Split curtain over a proposed artboard: drag across to check spacing and contrast shifts without dimming.',
  artboards: [
    {
      id: 'half',
      title: '50 / 50 split',
      width: 312,
      render: () => <InteractiveCompare initial={50} />,
    },
    {
      id: 'mostly-proposed',
      title: 'Mostly proposed',
      width: 312,
      render: () => <InteractiveCompare initial={25} />,
    },
  ],
})
