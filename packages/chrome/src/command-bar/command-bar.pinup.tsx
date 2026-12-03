import { defineBoard } from '@zvirb/pinup-solid'
import { commandItems } from '../fixtures.ts'
import { CommandBar } from './command-bar.tsx'

const pad = { padding: 'var(--pu-space-6)' }

export default defineBoard({
  title: 'Command bar',
  group: 'Navigation',
  note: '⌘K: jump to boards, artboards, comments, components and canvas actions.',
  artboards: [
    {
      id: 'results',
      title: 'Filtered results',
      width: 608,
      render: () => (
        <div style={pad}>
          <CommandBar query="feed" items={commandItems} active={0} />
        </div>
      ),
    },
    {
      id: 'empty',
      title: 'No match',
      width: 608,
      render: () => (
        <div style={pad}>
          <CommandBar query="checkout" items={[]} />
        </div>
      ),
    },
  ],
})
