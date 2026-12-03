import Search from 'lucide-solid/icons/search'
import { createEffect, For, type JSX, onMount, Show } from 'solid-js'
import type { CommandItem } from '../model.ts'
import styles from './command-bar.module.css'

/** ⌘K: jump to any board, artboard, comment, component or action by name. */
export function CommandBar(props: {
  query?: string
  placeholder?: string
  items: CommandItem[]
  active?: number
  empty?: JSX.Element
  autofocus?: boolean
  onQuery?: (query: string) => void
  onActive?: (index: number) => void
  onPick?: (id: string) => void
  onClose?: () => void
}) {
  let input: HTMLInputElement | undefined
  let list: HTMLUListElement | undefined
  const active = () => props.active ?? 0

  onMount(() => {
    if (props.autofocus && input !== undefined) {
      input.focus({ preventScroll: true })
      input.select()
    }
  })

  createEffect(() => {
    const index = active()
    const row = list?.children[index]
    if (row instanceof HTMLElement) row.scrollIntoView({ block: 'nearest' })
  })

  const move = (delta: number) => {
    const total = props.items.length
    if (total === 0) return
    props.onActive?.((active() + delta + total) % total)
  }

  return (
    <div
      data-ui="CommandBar"
      class={styles.command}
      role="dialog"
      aria-label="Jump to board, artboard, comment or action"
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          props.onClose?.()
        } else if (event.key === 'ArrowDown') {
          event.preventDefault()
          move(1)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          move(-1)
        } else if (event.key === 'Enter') {
          const picked = props.items[active()]
          if (picked !== undefined) {
            event.preventDefault()
            props.onPick?.(picked.id)
          }
        }
      }}
    >
      <label class={styles.input}>
        <Search size={18} stroke-width={1.75} aria-hidden="true" />
        <input
          ref={input}
          type="text"
          spellcheck={false}
          autocomplete="off"
          aria-label="Jump to board, artboard, comment or action"
          placeholder={props.placeholder ?? 'Jump to board, artboard, comment, component…'}
          value={props.query ?? ''}
          onInput={(event) => props.onQuery?.(event.currentTarget.value)}
        />
        <kbd>esc</kbd>
      </label>
      <Show
        when={props.items.length > 0}
        fallback={<p class={styles.empty}>{props.empty ?? 'Nothing matches.'}</p>}
      >
        <ul ref={list} class={styles.results}>
          <For each={props.items}>
            {(result, index) => (
              <li>
                <button
                  type="button"
                  class={styles.result}
                  data-active={index() === active() ? '' : undefined}
                  onPointerMove={() => {
                    if (index() !== active()) props.onActive?.(index())
                  }}
                  onClick={() => props.onPick?.(result.id)}
                >
                  <span class={styles.kind}>{result.kind}</span>
                  <span class={styles.main}>
                    <span class={styles.title}>{result.title}</span>
                    <Show when={result.detail}>
                      <span class={styles.detail}>{result.detail}</span>
                    </Show>
                  </span>
                  <Show when={result.shortcut}>
                    {(key) => <kbd class={styles.shortcut}>{key()}</kbd>}
                  </Show>
                </button>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </div>
  )
}
