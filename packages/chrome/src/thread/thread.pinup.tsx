import { defineBoard } from '@zvirb/pinup-solid'
import { threads, work } from '../fixtures.ts'
import { Thread } from './thread.tsx'

const [review, forAgent, people, resolved] = threads
const pad = { padding: '24px' }

export default defineBoard({
  title: 'Threads: whose turn is it',
  group: 'Multi-user',
  note: 'Comments have authors, can be for the agent or between people, and an agent fix waits for a human OK.',
  artboards: [
    {
      id: 'review',
      title: 'Agent fixed it, needs your OK',
      width: 380,
      render: () => (
        <div style={pad}>
          {review && (
            <Thread
              thread={review}
              actions={[{ label: 'Approve', kind: 'primary' }]}
              onReply={() => {}}
            />
          )}
        </div>
      ),
    },
    {
      id: 'for-agent',
      title: 'Open, for the agent',
      width: 380,
      render: () => <div style={pad}>{forAgent && <Thread thread={forAgent} />}</div>,
    },
    {
      id: 'working',
      title: 'The canvas agent on it, live',
      width: 380,
      render: () => (
        <div style={pad}>
          {forAgent && (
            <Thread
              thread={{ ...forAgent, state: 'working' }}
              work={{ steps: work, who: 'Agent 2 · Codex', onStop: () => {} }}
              onReply={() => {}}
            />
          )}
        </div>
      ),
    },
    {
      id: 'people',
      title: 'Agent asked a person',
      width: 380,
      render: () => <div style={pad}>{people && <Thread thread={people} />}</div>,
    },
    {
      id: 'resolved',
      title: 'Resolved',
      width: 380,
      render: () => <div style={pad}>{resolved && <Thread thread={resolved} />}</div>,
    },
  ],
})
