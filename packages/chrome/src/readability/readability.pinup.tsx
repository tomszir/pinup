import { defineBoard } from '@zvirb/pinup-solid'
import { checked, issues, tokenIssues } from '../fixtures.ts'
import { Readability } from './readability.tsx'

const frame = {
  padding: 'var(--pu-space-6)',
  height: '520px',
  display: 'flex',
  'flex-direction': 'column',
} as const

export default defineBoard({
  title: 'Readability checks',
  group: 'Checks',
  note: 'What only rendering reveals: contrast on the real background, sizes, clipping, names.',
  artboards: [
    {
      id: 'failing',
      title: 'Failing',
      width: 380,
      render: () => (
        <div style={frame}>
          <Readability tokens={[]} issues={issues} onClose={() => {}} />
        </div>
      ),
    },
    {
      id: 'tokens',
      title: 'tokens.json problems',
      width: 380,
      render: () => (
        <div style={frame}>
          <Readability tokens={tokenIssues} issues={[]} onClose={() => {}} />
        </div>
      ),
    },
    {
      id: 'passing',
      title: 'All passing',
      width: 380,
      render: () => (
        <div style={frame}>
          <Readability tokens={[]} issues={[]} checked={checked} onClose={() => {}} />
        </div>
      ),
    },
  ],
})
