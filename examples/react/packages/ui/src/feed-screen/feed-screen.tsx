import { Button } from '../button/button.tsx'
import type { I18n } from '../i18n.ts'
import { type Post, PostCard } from '../post-card/post-card.tsx'
import './feed-screen.css'

export interface FeedScreenProps {
  posts: Post[]
  i18n: I18n
  onLike?: (id: string) => void
  onCompose?: () => void
  onFindPeople?: () => void
}

/** The whole screen, still presentational: the app passes posts, strings and handlers. */
export function FeedScreen({ posts, i18n, onLike, onCompose, onFindPeople }: FeedScreenProps) {
  const { t } = i18n
  return (
    <div data-ui="Screen:Feed" className="chirp-feed">
      <div className="chirp-feed__layout">
        <aside className="chirp-feed__nav">
          <strong className="chirp-feed__logo" translate="no">
            chirp
          </strong>
          <Button onClick={onCompose}>{t.newPost}</Button>
        </aside>
        <main className="chirp-feed__list">
          <h1 className="chirp-feed__title">{t.home}</h1>
          {posts.length === 0 ? (
            <section data-ui="EmptyFeed" className="chirp-feed__empty">
              <h2>{t.emptyTitle}</h2>
              <p>{t.emptyBody}</p>
              <Button onClick={onFindPeople}>{t.findPeople}</Button>
            </section>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} i18n={i18n} {...(onLike ? { onLike } : {})} />
            ))
          )}
        </main>
      </div>
    </div>
  )
}
