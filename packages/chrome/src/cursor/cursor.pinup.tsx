import { defineBoard } from '@zvirb/pinup-solid'
import { Avatar } from '../avatar/avatar.tsx'
import { CommentList } from '../comment-list/comment-list.tsx'
import { commentFilters, people, threads } from '../fixtures.ts'
import { Cursor } from './cursor.tsx'

export default defineBoard({
  title: 'Presence',
  group: 'Multi-user',
  note: 'Everyone on the same dev server sees each other live; the agent shows up while it works a comment.',
  artboards: [
    {
      id: 'cursors',
      title: 'Cursors and avatars',
      width: 420,
      height: 220,
      render: () => (
        <div style={{ position: 'relative', height: '220px', padding: '24px' }}>
          <div style={{ display: 'flex' }}>
            <Avatar person={people.toms} size={32} live />
            <Avatar person={people.ieva} size={32} live />
            <Avatar person={people.agent} size={32} live />
          </div>
          <span style={{ position: 'absolute', left: '60px', top: '90px' }}>
            <Cursor person={people.ieva} />
          </span>
          <span style={{ position: 'absolute', left: '200px', top: '130px' }}>
            <Cursor person={people.agent} note="fixing #4" />
          </span>
        </div>
      ),
    },
    {
      id: 'list',
      title: 'Comments, by whose turn',
      width: 380,
      render: () => (
        <div style={{ padding: '24px' }}>
          <CommentList
            threads={threads}
            branch="feat/feed"
            filters={commentFilters}
            filter="open"
          />
        </div>
      ),
    },
  ],
})
