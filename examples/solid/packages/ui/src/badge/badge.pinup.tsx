import { defineBoard } from '@zvirb/pinup-solid'
import { Badge } from './badge.tsx'

export default defineBoard({
  title: 'Badge',
  group: 'Components',
  artboards: [
    {
      id: 'tones',
      title: 'Tones (click to count)',
      width: 360,
      render: () => (
        <div style={{ display: 'flex', gap: '8px', padding: '24px' }}>
          <Badge>Plain</Badge>
          <Badge tone="accent">Accent</Badge>
        </div>
      ),
    },
  ],
})
