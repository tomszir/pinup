import { defineBoard } from '@zvirb/pinup-react'
import { postsFor } from '../fixtures.ts'
import { i18n } from '../i18n.ts'
import { FeedScreen } from './feed-screen.tsx'

export default defineBoard({
  title: 'Feed',
  group: 'Screens',
  note: 'Home timeline. One component, two devices: the layout switches by container width.',
  artboards: [
    {
      id: 'desktop',
      title: 'Desktop',
      device: 'desktop',
      render: ({ locale }) => (
        <FeedScreen i18n={i18n(locale?.id)} posts={postsFor(i18n(locale?.id).locale)} />
      ),
    },
    {
      id: 'mobile',
      title: 'Mobile',
      device: 'mobile',
      render: ({ locale }) => (
        <FeedScreen i18n={i18n(locale?.id)} posts={postsFor(i18n(locale?.id).locale)} />
      ),
    },
    {
      id: 'empty',
      title: 'Empty',
      device: 'mobile',
      render: ({ locale }) => <FeedScreen i18n={i18n(locale?.id)} posts={[]} />,
    },
  ],
})
