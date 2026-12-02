import Search from 'lucide-solid/icons/search'
import { For } from 'solid-js'
import styles from './command-bar.module.css'

const RESULTS = [
  { kind: 'Board', title: 'Feed', detail: 'Screens · 3 artboards · 2 comments' },
  { kind: 'Artboard', title: 'Feed / Empty', detail: 'Mobile 390 × 844' },
  {
    kind: 'Comment',
    title: '#5 Try three directions for the empty feed',
    detail: 'Toms · for agent',
  },
  { kind: 'Component', title: 'FeedScreen', detail: 'packages/ui/src/feed-screen/feed-screen.tsx' },
  {
    kind: 'Action',
    title: 'New exploration from selection',
    detail: 'Asks the agent for 3 directions',
  },
]

/** ⌘K: jump to anything by name, the alternative to clicking through tabs and links. */
export function CommandBar(props: { query?: string }) {
  return (
    <div data-ui="CommandBar" class={styles.command}>
      <div class={styles.input}>
        <Search size={18} stroke-width={1.75} aria-hidden="true" /> {props.query ?? 'feed'}
        <kbd>esc</kbd>
      </div>
      <ul class={styles.results}>
        <For each={RESULTS}>
          {(result, index) => (
            <li class={styles.result} data-active={index() === 0 ? '' : undefined}>
              <span class={styles.kind}>{result.kind}</span>
              <span class={styles.title}>{result.title}</span>
              <span class={styles.detail}>{result.detail}</span>
            </li>
          )}
        </For>
      </ul>
    </div>
  )
}
