import { defineBoard } from '@zvirb/pinup-solid'
import { createSignal } from 'solid-js'
import { CommandBar } from '../command-bar/command-bar.tsx'
import { commandItems, minimap, outline } from '../fixtures.ts'
import { Flow } from '../flow/flow.tsx'
import { Minimap } from '../minimap/minimap.tsx'
import { Outline } from './outline.tsx'

const pad = { padding: 'var(--pu-space-6)' }

/** The outline with its own state, so the board can be clicked through. */
function Live() {
  const [filter, setFilter] = createSignal('')
  const [active, setActive] = createSignal('feed')
  const [folded, setFolded] = createSignal<string[]>([])
  return (
    <Outline
      groups={outline.map((g) => ({ ...g, folded: folded().includes(g.name) }))}
      active={active()}
      filter={filter()}
      onFilter={setFilter}
      onBoard={setActive}
      onGroup={(name) =>
        setFolded((list) =>
          list.includes(name) ? list.filter((n) => n !== name) : [...list, name],
        )
      }
    />
  )
}

export default defineBoard({
  title: 'Finding things',
  group: 'Navigation',
  note: 'No page tabs and no links that navigate: an outline, ⌘K, a minimap and flow arrows on the board.',
  artboards: [
    {
      id: 'outline',
      title: 'Outline',
      width: 320,
      render: () => (
        <div style={pad}>
          <Live />
        </div>
      ),
    },
    {
      id: 'filtered',
      title: 'Filtered, nothing found',
      width: 320,
      render: () => (
        <div style={pad}>
          <Outline groups={outline} filter="settings" />
        </div>
      ),
    },
    {
      id: 'jump',
      title: '⌘K',
      width: 620,
      render: () => (
        <div style={pad}>
          <CommandBar query="feed" items={commandItems} />
        </div>
      ),
    },
    {
      id: 'minimap',
      title: 'Minimap',
      width: 280,
      render: () => (
        <div style={pad}>
          <Minimap {...minimap} />
        </div>
      ),
    },
    {
      id: 'flow',
      title: 'Flow arrow',
      width: 300,
      render: () => (
        <div style={{ display: 'grid', padding: '40px 24px', 'justify-items': 'center' }}>
          <Flow label="tap a post" length={200} />
        </div>
      ),
    },
  ],
})
