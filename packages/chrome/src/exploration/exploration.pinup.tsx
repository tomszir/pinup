import { defineBoard } from '@zvirb/pinup-solid'
import { Exploration } from './exploration.tsx'

export default defineBoard({
  title: 'Explorations',
  group: 'Making variants',
  note: '"Try three directions" in a comment becomes a board of options. Vote, pick one, the agent applies it.',
  artboards: [
    {
      id: 'voting',
      title: 'Voting',
      width: 840,
      render: () => (
        <div style={{ padding: '24px' }}>
          <Exploration />
        </div>
      ),
    },
    {
      id: 'picked',
      title: 'Picked',
      width: 840,
      render: () => (
        <div style={{ padding: '24px' }}>
          <Exploration picked="B" />
        </div>
      ),
    },
  ],
})
