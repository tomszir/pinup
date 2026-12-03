import ChevronDown from 'lucide-solid/icons/chevron-down'
import ChevronRight from 'lucide-solid/icons/chevron-right'
import Columns2 from 'lucide-solid/icons/columns-2'
import FileCode from 'lucide-solid/icons/file-code'
import { type JSX, Show } from 'solid-js'
import styles from './board-section.module.css'

/**
 * How boards sit on the board: a group title (folds), a section per board (title, where it
 * lives), a row per theme and language on show. Text is in board units: `--pc-board-scale`
 * enlarges it on the live canvas, where it is read zoomed out.
 */
export function GroupTitle(props: { name: string; folded?: boolean; onToggle?: () => void }) {
  return (
    <h2 data-ui="GroupTitle" class={styles.groupTitle}>
      <button type="button" aria-expanded={!props.folded} onClick={() => props.onToggle?.()}>
        <Show when={props.folded} fallback={<ChevronDown aria-hidden="true" />}>
          <ChevronRight aria-hidden="true" />
        </Show>
        {props.name}
      </button>
    </h2>
  )
}

/**
 * A board: its title, the file it lives in, then what it is for. With `onSource` the file is a
 * button that opens it in your editor.
 */
export function BoardSection(props: {
  title: string
  note?: string
  source?: string
  onSource?: () => void
  id?: string
  children: JSX.Element
}) {
  return (
    <section data-ui="BoardSection" class={styles.board} data-board={props.id}>
      <header class={styles.head}>
        <h3>{props.title}</h3>
        <Show when={props.source}>
          {(source) => (
            <Show
              when={props.onSource}
              fallback={
                <span class={styles.source}>
                  <FileCode aria-hidden="true" />
                  <code>{source()}</code>
                </span>
              }
            >
              <button
                type="button"
                class={styles.source}
                title="Open in your editor"
                onClick={() => props.onSource?.()}
              >
                <FileCode aria-hidden="true" />
                <code>{source()}</code>
              </button>
            </Show>
          )}
        </Show>
        <Show when={props.note}>
          <p class={styles.note}>{props.note}</p>
        </Show>
      </header>
      {props.children}
    </section>
  )
}

export function BoardRow(props: {
  label?: string
  comparing?: boolean
  onCompare?: () => void
  children: JSX.Element
}) {
  return (
    <div data-ui="BoardRow" class={styles.row}>
      <Show when={props.label || props.onCompare}>
        <div class={styles.rowHead}>
          <Show when={props.label}>
            <span class={styles.rowLabel}>{props.label}</span>
          </Show>
          <Show when={props.onCompare}>
            <button
              type="button"
              class={styles.compare}
              aria-pressed={props.comparing ?? false}
              title="Split current vs proposed"
              onClick={() => props.onCompare?.()}
            >
              <Columns2 aria-hidden="true" />
              Compare
            </button>
          </Show>
        </div>
      </Show>
      <div class={styles.artboards}>{props.children}</div>
    </div>
  )
}
