import GitBranch from 'lucide-solid/icons/git-branch'
import { For, type JSX, Show } from 'solid-js'
import { Avatar } from '../avatar/avatar.tsx'
import type { Option, ThreadView } from '../model.ts'
import { Pin } from '../pin/pin.tsx'
import styles from './comment-list.module.css'

/**
 * Every comment, filtered by whose turn it is, not by page. A click flies the board to it. The
 * empty state says how to leave one; the footnote says how agents pick them up.
 */
export function CommentList(props: {
  threads: ThreadView[]
  branch?: string
  filters?: Option[]
  filter?: string
  onFilter?: (id: string) => void
  current?: string | null | undefined
  onSelect?: (id: string) => void
  empty?: JSX.Element
  footnote?: JSX.Element
}) {
  return (
    <section data-ui="CommentList" class={styles.comments} aria-label="Comments">
      <header class={styles.head}>
        <h2>Comments</h2>
        <Show when={props.branch}>
          <span>
            <GitBranch size={12} stroke-width={1.75} aria-hidden="true" />
            {props.branch}
          </span>
        </Show>
      </header>
      <Show when={(props.filters ?? []).length > 0}>
        <div class={styles.filters}>
          <For each={props.filters}>
            {(filter) => (
              <button
                type="button"
                class={styles.filter}
                aria-pressed={props.filter === filter.id}
                onClick={() => props.onFilter?.(filter.id)}
              >
                {filter.label}
              </button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.threads.length > 0} fallback={<p class={styles.empty}>{props.empty}</p>}>
        <ol class={styles.list}>
          <For each={props.threads}>
            {(thread) => {
              const first = () => thread.messages[0]
              const replies = () => thread.messages.length - 1
              return (
                <li>
                  <button
                    type="button"
                    class={styles.item}
                    data-state={thread.state}
                    aria-current={props.current === thread.id ? 'true' : undefined}
                    onClick={() => props.onSelect?.(thread.id)}
                  >
                    <span class={styles.pin}>
                      <Pin state={thread.state} number={thread.number} />
                    </span>
                    <span class={styles.text}>
                      <span class={styles.where}>{thread.where.split(' › ').at(-1)}</span>
                      <span class={styles.body}>{first()?.body}</span>
                      <span class={styles.meta}>
                        <Show when={first()}>
                          {(message) => (
                            <>
                              <Avatar person={message().by} size={16} /> {message().by.name}
                            </>
                          )}
                        </Show>
                        {replies() > 0
                          ? ` · ${replies()} ${replies() === 1 ? 'reply' : 'replies'}`
                          : ''}
                        {thread.chips[0] ? ` · ${thread.chips[0].label}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              )
            }}
          </For>
        </ol>
      </Show>
      <Show when={props.footnote}>
        <footer class={styles.foot}>{props.footnote}</footer>
      </Show>
    </section>
  )
}
