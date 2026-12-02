import { defineBoard } from '@zvirb/pinup-react'
import { postsFor } from '../fixtures.ts'
import { i18n } from '../i18n.ts'
import { PostCard } from './post-card.tsx'

const post = (locale: string | undefined, index: number) => {
  const lang = i18n(locale)
  const found = postsFor(lang.locale)[index]
  return found && <PostCard post={found} i18n={lang} />
}

export default defineBoard({
  title: 'Post card',
  group: 'Components',
  artboards: [
    { id: 'default', title: 'Default', width: 560, render: ({ locale }) => post(locale?.id, 0) },
    { id: 'narrow', title: 'Narrow', width: 320, render: ({ locale }) => post(locale?.id, 2) },
  ],
})
