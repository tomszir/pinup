import { Avatar } from '../avatar/avatar.tsx'
import { Button } from '../button/button.tsx'
import { ago, count, type I18n } from '../i18n.ts'
import './post-card.css'

export interface Post {
  id: string
  author: string
  handle: string
  minutesAgo: number
  body: string
  likes: number
}

/** Props in, events out: the app decides what liking does. */
export function PostCard({
  post,
  i18n: { locale, t },
  onLike,
}: {
  post: Post
  i18n: I18n
  onLike?: (id: string) => void
}) {
  const likes = count(post.likes, locale)
  return (
    <article data-ui="PostCard" className="chirp-post">
      <Avatar name={post.author} />
      <div className="chirp-post__main">
        <header className="chirp-post__head">
          <strong translate="no">{post.author}</strong>
          <span translate="no">@{post.handle}</span>
          <span aria-hidden="true">·</span>
          <time>{ago(post.minutesAgo, locale)}</time>
        </header>
        <p className="chirp-post__body">{post.body}</p>
        <footer>
          <Button variant="quiet" aria-label={t.like(likes)} onClick={() => onLike?.(post.id)}>
            <span aria-hidden="true">♥</span> {likes}
          </Button>
        </footer>
      </div>
    </article>
  )
}
