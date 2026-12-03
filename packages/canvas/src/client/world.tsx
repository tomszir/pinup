// The board's contents: every board file's artboards, by group (foldable), a section per board, a
// row per theme and language on show.

import { BoardRow, BoardSection, GroupTitle } from '@zvirb/pinup-chrome'
import type { Locale, Theme } from '@zvirb/pinup-core'
import { createMemo, createSignal, For, Show } from 'solid-js'
import { type BranchView, shownLocales, shownThemes } from './data.ts'
import { openInEditor } from './editor.ts'
import { LiveArtboard } from './live-artboard.tsx'
import type { LoadedBoard } from './mount.ts'
import { collapsed } from './state.ts'
import { live } from './use.ts'

export function groupsOf(list: LoadedBoard[]): [string, LoadedBoard[]][] {
  const groups = new Map<string, LoadedBoard[]>()
  for (const each of list) {
    const name = each.board.group ?? 'Boards'
    groups.set(name, [...(groups.get(name) ?? []), each])
  }
  for (const members of groups.values()) {
    members.sort(
      (a, b) =>
        (a.board.order ?? 0) - (b.board.order ?? 0) || a.board.title.localeCompare(b.board.title),
    )
  }
  return [...groups]
}

interface RowSpec {
  theme: Theme
  locale: Locale | undefined
  label: string
}

export const toggleGroup = (name: string) =>
  collapsed.set((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]))

/** One row of a board's artboards: the project's, or a worker branch's proposal for them. */
function Row(props: {
  loaded: LoadedBoard
  row: RowSpec
  branch?: BranchView
  baseline?: LoadedBoard
}) {
  const [comparing, setComparing] = createSignal(false)
  const [split, setSplit] = createSignal(50)
  const label = () =>
    [props.branch === undefined ? '' : `Proposed in ${props.branch.label}`, props.row.label]
      .filter(Boolean)
      .join(' · ')
  const canCompare = () => props.branch !== undefined && props.baseline !== undefined
  return (
    <BoardRow
      {...(label() ? { label: label() } : {})}
      {...(canCompare()
        ? { comparing: comparing(), onCompare: () => setComparing(!comparing()) }
        : {})}
    >
      <For each={props.loaded.board.artboards}>
        {(artboard) => (
          <LiveArtboard
            loaded={props.loaded}
            artboard={artboard}
            theme={props.row.theme}
            locale={props.row.locale}
            branch={props.branch?.id}
            baseline={comparing() ? props.baseline : undefined}
            split={comparing() ? split() : undefined}
            onSplit={setSplit}
          />
        )}
      </For>
    </BoardRow>
  )
}

/** Each branch's version of a board, if its changes touch that board. */
const proposals = (id: string): [BranchView, LoadedBoard][] =>
  (live.current().branches ?? []).flatMap((branch) => {
    const found = branch.boards.find((board) => board.id === id)
    return found === undefined ? [] : [[branch, found] as [BranchView, LoadedBoard]]
  })

export function World() {
  const groups = createMemo(() => groupsOf(live.current().boards))
  const rows = createMemo((): RowSpec[] => {
    // Tracked here; data.ts reads the same values untracked.
    live.current()
    live.view()
    live.language()
    const themes = shownThemes()
    const locales = shownLocales()
    return themes.flatMap((theme) =>
      locales.map((locale) => ({
        theme,
        locale,
        label: [
          themes.length > 1 ? theme.label : '',
          locales.length > 1 ? (locale?.label ?? '') : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    )
  })

  return (
    <>
      <For each={live.current().problems}>
        {(problem) => (
          <BoardSection title={problem.source}>
            <pre class="pu-error">{problem.message}</pre>
          </BoardSection>
        )}
      </For>
      <Show when={live.current().boards.length === 0}>
        <BoardSection
          title="No boards yet"
          note="Add a <name>.pinup.tsx next to a component in your UI package."
        >
          {null}
        </BoardSection>
      </Show>
      <For each={groups()}>
        {([name, members]) => {
          const folded = () => live.collapsed().includes(name)
          return (
            <div class="pu-group" data-group={name}>
              <GroupTitle name={name} folded={folded()} onToggle={() => toggleGroup(name)} />
              <Show when={!folded()}>
                <For each={members}>
                  {(loaded) => (
                    <BoardSection
                      id={loaded.id}
                      title={loaded.board.title}
                      source={loaded.source}
                      onSource={() => openInEditor(loaded.source)}
                      {...(loaded.board.note === undefined ? {} : { note: loaded.board.note })}
                    >
                      <For each={rows()}>
                        {(row) => (
                          <>
                            <Row loaded={loaded} row={row} />
                            <For each={proposals(loaded.id)}>
                              {([branch, proposed]) => (
                                <Row
                                  loaded={proposed}
                                  baseline={loaded}
                                  row={row}
                                  branch={branch}
                                />
                              )}
                            </For>
                          </>
                        )}
                      </For>
                    </BoardSection>
                  )}
                </For>
              </Show>
            </div>
          )
        }}
      </For>
    </>
  )
}
