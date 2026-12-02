import ChevronDown from 'lucide-solid/icons/chevron-down'
import ChevronRight from 'lucide-solid/icons/chevron-right'
import Search from 'lucide-solid/icons/search'
import { For, Show } from 'solid-js'
import type { OutlineGroup } from '../model.ts'
import styles from './outline.module.css'

/**
 * The map of the board, instead of page tabs or header links: groups, boards, artboards, with
 * comment counts and a dot on what changed. Click flies there; the filter narrows by name.
 */
export function Outline(props: {
  groups: OutlineGroup[]
  /** The board id in view: it opens to show its artboards. */
  active?: string | undefined
  filter?: string
  onFilter?: (text: string) => void
  onBoard?: (id: string) => void
  onArtboard?: (board: string, artboard: string) => void
  onGroup?: (name: string) => void
}) {
  const shown = () => {
    const query = (props.filter ?? '').trim().toLowerCase()
    if (query === '') return props.groups
    return props.groups
      .map((group) => ({
        ...group,
        folded: false,
        boards: group.boards.filter(
          (board) =>
            board.title.toLowerCase().includes(query) ||
            board.artboards.some((a) => a.title.toLowerCase().includes(query)),
        ),
      }))
      .filter((group) => group.boards.length > 0)
  }
  return (
    <nav data-ui="Outline" class={styles.outline} aria-label="Boards">
      <label class={styles.search}>
        <Search size={14} stroke-width={1.75} aria-hidden="true" />
        <input
          type="search"
          placeholder="Filter boards…"
          aria-label="Filter boards"
          value={props.filter ?? ''}
          onInput={(event) => props.onFilter?.(event.currentTarget.value)}
          onKeyDown={(event) => event.stopPropagation()}
        />
      </label>
      <For each={shown()} fallback={<p class={styles.empty}>No board matches.</p>}>
        {(group) => (
          <section class={styles.group}>
            <h3>
              <button
                type="button"
                class={styles.groupTitle}
                aria-expanded={!group.folded}
                onClick={() => props.onGroup?.(group.name)}
              >
                <Show
                  when={group.folded}
                  fallback={<ChevronDown size={14} stroke-width={1.75} aria-hidden="true" />}
                >
                  <ChevronRight size={14} stroke-width={1.75} aria-hidden="true" />
                </Show>
                {group.name}
              </button>
            </h3>
            <Show when={!group.folded}>
              <For each={group.boards}>
                {(board) => (
                  <div
                    class={styles.entry}
                    data-active={props.active === board.id ? '' : undefined}
                  >
                    <button
                      type="button"
                      class={styles.board}
                      onClick={() => props.onBoard?.(board.id)}
                    >
                      <span class={styles.boardTitle}>
                        <Show when={board.changed}>
                          <span class={styles.changed} title="Changed since you last looked" />
                        </Show>
                        {board.title}
                      </span>
                      <Show when={board.comments > 0}>
                        <span class={styles.count} title={`${board.comments} open comments`}>
                          {board.comments}
                        </span>
                      </Show>
                    </button>
                    <Show when={props.active === board.id && board.artboards.length > 1}>
                      <ul class={styles.artboards}>
                        <For each={board.artboards}>
                          {(artboard) => (
                            <li>
                              <button
                                type="button"
                                onClick={() => props.onArtboard?.(board.id, artboard.id)}
                              >
                                {artboard.title}
                              </button>
                            </li>
                          )}
                        </For>
                      </ul>
                    </Show>
                  </div>
                )}
              </For>
            </Show>
          </section>
        )}
      </For>
    </nav>
  )
}
