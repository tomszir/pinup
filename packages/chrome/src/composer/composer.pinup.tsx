import { defineBoard } from '@zvirb/pinup-solid'
import { Composer } from './composer.tsx'

const pad = { padding: 'var(--pu-space-6)' }

export default defineBoard({
  title: 'New comment',
  group: 'Multi-user',
  note: 'Enter sends, Shift+Enter is a new line, Escape cancels. Failing to send keeps the text.',
  artboards: [
    {
      id: 'default',
      title: 'Where you clicked',
      width: 380,
      render: () => (
        <div style={pad}>
          <Composer where="Screen:Feed › PostCard › Button" />
        </div>
      ),
    },
    {
      id: 'failing',
      title: 'Sending failed',
      width: 380,
      render: () => (
        <div style={pad}>
          <Composer
            where="Screen:Feed › PostCard"
            onSend={() =>
              Promise.reject(new Error('The dev server is not running: start pinup dev.'))
            }
          />
        </div>
      ),
    },
  ],
})
