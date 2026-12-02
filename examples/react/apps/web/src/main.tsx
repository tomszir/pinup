// The app shell: state, data and handlers. Everything visible comes from @chirp/ui, the same
// components the canvas shows.
import { FeedScreen, i18n, type Post } from '@chirp/ui'
import '@chirp/ui/styles.css'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'

const initial: Post[] = [
  {
    id: 'a',
    author: 'You',
    handle: 'you',
    minutesAgo: 0,
    body: 'Hello from the real app.',
    likes: 0,
  },
]

function App() {
  const [posts, setPosts] = useState(initial)
  const like = (id: string) =>
    setPosts((list) => list.map((p) => (p.id === id ? { ...p, likes: p.likes + 1 } : p)))
  const compose = () =>
    setPosts((list) => [
      {
        id: String(Date.now()),
        author: 'You',
        handle: 'you',
        minutesAgo: 0,
        body: 'Another one.',
        likes: 0,
      },
      ...list,
    ])
  // The app's own language choice; the canvas shows every language side by side.
  const lang = i18n(navigator.language.slice(0, 2))
  return <FeedScreen posts={posts} i18n={lang} onLike={like} onCompose={compose} />
}

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
