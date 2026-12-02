import { defineBoard } from '@zvirb/pinup-react'
import { Button } from './button.tsx'

export default defineBoard({
  title: 'Button',
  group: 'Components',
  artboards: [
    {
      id: 'variants',
      title: 'Variants',
      width: 420,
      render: () => (
        <div style={{ display: 'flex', gap: 12, padding: 24 }}>
          <Button>Post</Button>
          <Button variant="quiet">Cancel</Button>
          <Button disabled>Posting…</Button>
        </div>
      ),
    },
  ],
})
