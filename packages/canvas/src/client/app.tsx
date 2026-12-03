// The live canvas, built from the same @zvirb/pinup-chrome components its own boards show: edit one and
// both the board and this page change.

import {
  Button,
  CommandBar,
  CommentList,
  Minimap,
  Outline,
  type OutlineGroup,
  Readability,
  Shell,
  Toolbar,
} from '@zvirb/pinup-chrome'
import type { DesignComment } from '@zvirb/pinup-core'
import { createEffect, createMemo, createSignal, on, onCleanup, onMount, Show } from 'solid-js'
import { agentStatus } from './agent.ts'
import { AgentNote } from './agent-note.tsx'
import { type Board, createBoard } from './board.ts'
import { checks } from './checks.ts'
import { buildCommands, type ComponentHit, filterCommands, scanComponents } from './commands.ts'
import { ALL, current, cycleLanguage, ensureView, type Loaded, themeLabels } from './data.ts'
import { measure, type Picture } from './map.ts'
import { Play } from './play.tsx'
import {
  collapsed,
  commenting,
  draft,
  hadCamera,
  hover,
  language,
  mode,
  openId,
  panelOpen,
  playing,
  showResolved,
  view,
} from './state.ts'
import { agentNamed, toThread } from './thread-view.ts'
import { live } from './use.ts'
import { groupsOf, toggleGroup, World } from './world.tsx'

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

const inPage = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[data-pinup-root]') !== null
const modified = (event: KeyboardEvent) => event.metaKey || event.ctrlKey || event.altKey

export function App() {
  let viewport!: HTMLDivElement
  let world!: HTMLDivElement
  const [board, setBoard] = createSignal<Board>()
  const [filter, setFilter] = createSignal('')
  const [active, setActive] = createSignal<string>()
  const [layout, setLayout] = createSignal(0)
  const [jumpOpen, setJumpOpen] = createSignal(false)
  const [jumpQuery, setJumpQuery] = createSignal('')
  const [jumpActive, setJumpActive] = createSignal(0)
  const [components, setComponents] = createSignal<ComponentHit[]>([])

  const config = () => live.current().config
  const open = () => live.file().comments.filter((c) => c.status === 'open')
  const resolvedCount = () => live.file().comments.filter((c) => c.status === 'resolved').length

  const unfoldBoard = (boardId: string) => {
    const found = live.current().boards.find((b) => b.id === boardId)
    const group = found?.board.group ?? 'Boards'
    if (collapsed.get().includes(group)) {
      collapsed.set((list) => list.filter((name) => name !== group))
      return true
    }
    return false
  }

  const fly = (comment: DesignComment) => {
    const { board: id, artboard, theme, x, y } = comment.anchor
    const unfolded = unfoldBoard(id)
    const go = () => {
      const frames = [...world.querySelectorAll<HTMLElement>(`[data-artboard="${id}/${artboard}"]`)]
      const frame = frames.find((f) => f.dataset['artboardTheme'] === theme) ?? frames[0]
      if (frame !== undefined) board()?.focus(frame, x, y)
    }
    if (unfolded) requestAnimationFrame(go)
    else go()
  }
  const reveal = (selector: string) => {
    const element = world.querySelector<HTMLElement>(selector)
    if (element !== null) board()?.reveal(element)
  }

  const openJump = () => {
    setComponents(scanComponents(world, live.current().boards))
    setJumpQuery('')
    setJumpActive(0)
    setJumpOpen(true)
  }
  const closeJump = () => setJumpOpen(false)

  const commandItems = createMemo(() =>
    filterCommands(
      buildCommands({
        config: config(),
        boards: live.current().boards,
        comments: live.file().comments,
        components: components(),
        mode: live.mode(),
      }),
      jumpQuery(),
    ),
  )

  const runCommand = (id: string) => {
    closeJump()
    const [kind, rest = ''] = id.split(':', 2)
    if (kind === 'board') {
      setActive(rest)
      const unfolded = unfoldBoard(rest)
      const go = () => reveal(`[data-board="${rest}"]`)
      if (unfolded) requestAnimationFrame(go)
      else go()
    } else if (kind === 'artboard') {
      const boardId = rest.split('/')[0] ?? rest
      setActive(boardId)
      const unfolded = unfoldBoard(boardId)
      const go = () => reveal(`[data-artboard="${rest}"]`)
      if (unfolded) requestAnimationFrame(go)
      else go()
    } else if (kind === 'comment') {
      const comment = live.file().comments.find((c) => c.id === rest)
      if (comment === undefined) return
      if (comment.status === 'resolved') showResolved.set(true)
      panelOpen.set(true)
      openId.set(rest)
      fly(comment)
    } else if (kind === 'component') {
      const hit = components().find((c) => c.name === rest)
      if (hit !== undefined) reveal(hit.selector)
    } else if (kind === 'theme') {
      view.set(rest)
    } else if (kind === 'locale') {
      language.set(rest)
    } else if (id === 'action:fit') {
      board()?.fit()
    } else if (id === 'action:comment') {
      commenting.set(!commenting.get())
    } else if (id === 'action:checks') {
      checks.toggle()
    } else if (id === 'action:mode') {
      mode.set(mode.get() === 'light' ? 'dark' : 'light')
    } else if (id === 'action:panel') {
      panelOpen.set(!panelOpen.get())
    } else if (id === 'action:agent') {
      panelOpen.set(true)
      agentStatus.openSettings()
    }
  }

  const outline = createMemo((): OutlineGroup[] =>
    groupsOf(live.current().boards).map(([name, members]) => ({
      name,
      folded: live.collapsed().includes(name),
      boards: members.map((loaded) => ({
        id: loaded.id,
        title: loaded.board.title,
        artboards: loaded.board.artboards.map((a) => ({ id: a.id, title: a.title ?? a.id })),
        comments: open().filter((c) => c.anchor.board === loaded.id).length,
      })),
    })),
  )

  const picture = createMemo((): Picture | undefined => {
    layout()
    const cam = live.camera()
    const file = live.file()
    return board() === undefined ? undefined : measure(world, viewport, cam, file, 220 / 140)
  })

  onMount(() => {
    const created = createBoard(viewport, world, () => ({
      left: 300,
      right: panelOpen.get() ? 356 : 32,
      top: 100,
    }))
    setBoard(created)
    checks.watch(world, created)
    const resized = new ResizeObserver(() => setLayout((n) => n + 1))
    resized.observe(world)
    resized.observe(viewport)
    onCleanup(() => resized.disconnect())

    const keydown = (event: KeyboardEvent) => {
      if (
        playing.get() === null &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        if (jumpOpen()) closeJump()
        else openJump()
        return
      }
      if (jumpOpen()) {
        if (event.key === 'Escape') {
          event.preventDefault()
          closeJump()
        }
        return
      }
      if (typing(event.target)) return
      // Played, the page has the keyboard: only Esc (and C, outside it) are the canvas's.
      if (playing.get() !== null) {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          if (draft.get() !== null) draft.set(null)
          else if (openId.get() !== null) openId.set(null)
          else if (commenting.get()) commenting.set(false)
          else playing.set(null)
        } else if (event.key === 'c' && !inPage(event.target) && !modified(event)) {
          commenting.set(!commenting.get())
        }
        return
      }
      if (event.code === 'Space') {
        event.preventDefault()
        created.setSpace(true)
        return
      }
      if (modified(event)) return
      if (event.key === 'c') commenting.set(!commenting.get())
      else if (event.key === '1') created.fit()
      else if (event.key === 'l') cycleLanguage()
      else if (event.key === 'r') checks.toggle()
      else if (event.key === '=' || event.key === '+') created.zoomBy(1.25)
      else if (event.key === '-') created.zoomBy(1 / 1.25)
      else if (event.key === 'Escape') {
        if (draft.get() !== null) draft.set(null)
        else if (openId.get() !== null) openId.set(null)
        else if (commenting.get()) commenting.set(false)
        else checks.close()
      }
    }
    const keyup = (event: KeyboardEvent) => {
      if (event.code === 'Space') created.setSpace(false)
    }
    const blur = () => created.setSpace(false)
    // A board file changed: `virtual:pinup` re-ran and hands over the new list.
    const boards = (event: Event) => {
      const next = (event as CustomEvent<Loaded>).detail
      current.set({ ...next })
      checks.setTokens(next.tokenProblems)
      ensureView()
    }
    window.addEventListener('keydown', keydown)
    window.addEventListener('keyup', keyup)
    window.addEventListener('blur', blur)
    window.addEventListener('pinup:boards', boards)
    onCleanup(() => {
      window.removeEventListener('keydown', keydown)
      window.removeEventListener('keyup', keyup)
      window.removeEventListener('blur', blur)
      window.removeEventListener('pinup:boards', boards)
    })
    if (!hadCamera) setTimeout(() => created.fit(), 300)
  })

  ensureView()
  createEffect(() => {
    document.title = `${config().name} · Pinup`
  })
  // The project's logo is the tab's icon too; without one, the page's own Pinup icon stays.
  createEffect(() => {
    const logo = config().logo
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (logo === undefined || link === null) return
    link.removeAttribute('type')
    link.href = logo
  })
  createEffect(
    on(
      [live.view, live.language],
      () => {
        draft.set(null)
        hover.set(null)
        requestAnimationFrame(() => board()?.fit())
      },
      { defer: true },
    ),
  )
  createEffect(() => {
    if (!live.commenting()) {
      hover.set(null)
      draft.set(null)
    }
  })

  return (
    <div
      class="pu-app"
      data-pu-theme={live.mode()}
      data-commenting={live.commenting() ? '' : undefined}
    >
      <div class="pu-behind" inert={live.playing() !== null}>
        <Shell
          commenting={live.commenting()}
          onDismiss={closeJump}
          scrim={
            jumpOpen() ? (
              <CommandBar
                query={jumpQuery()}
                items={commandItems()}
                active={jumpActive()}
                autofocus
                onQuery={(q) => {
                  setJumpQuery(q)
                  setJumpActive(0)
                }}
                onActive={setJumpActive}
                onPick={runCommand}
                onClose={closeJump}
              />
            ) : undefined
          }
          toolbar={
            <Toolbar
              name={config().name}
              logo={config().logo}
              themes={[
                ...config().themes.map((t) => ({
                  id: t.id,
                  label: t.label,
                  ...(t.description === undefined ? {} : { title: t.description }),
                })),
                { id: ALL, label: 'All themes', title: 'Every artboard in every theme' },
              ]}
              theme={live.view()}
              onTheme={(id) => view.set(id)}
              languages={[
                ...config().locales.map((l) => ({ id: l.id, label: l.label, lang: l.id })),
                ...(config().locales.length > 1 ? [{ id: ALL, label: 'All languages' }] : []),
              ]}
              language={live.language()}
              onLanguage={(id) => language.set(id)}
              people={agentStatus.running().map((w) => agentNamed(agentStatus.who(w), w.id))}
              failing={checks.failing()}
              checking={checks.open()}
              onChecks={checks.toggle}
              onJump={openJump}
              zoom={live.camera().zoom}
              onZoomIn={() => board()?.zoomBy(1.25)}
              onZoomOut={() => board()?.zoomBy(1 / 1.25)}
              onFit={() => board()?.fit()}
              mode={live.mode()}
              onMode={() => mode.set(mode.get() === 'light' ? 'dark' : 'light')}
              commenting={live.commenting()}
              onComment={() => commenting.set(!commenting.get())}
              open={open().length}
              panelOpen={live.panelOpen()}
              onPanel={() => panelOpen.set(!panelOpen.get())}
            />
          }
          left={
            checks.open() ? (
              <Readability
                tokens={checks.tokens()}
                issues={checks.views()}
                checked={checks.checked()}
                onGo={checks.go}
                onPin={(key) => void checks.pin(key)}
                onClose={checks.close}
              />
            ) : (
              <Outline
                groups={outline()}
                active={active()}
                filter={filter()}
                onFilter={setFilter}
                onBoard={(id) => {
                  setActive(id)
                  reveal(`[data-board="${id}"]`)
                }}
                onArtboard={(id, artboard) => reveal(`[data-artboard="${id}/${artboard}"]`)}
                onGroup={toggleGroup}
              />
            )
          }
          right={
            live.panelOpen() ? (
              <CommentList
                threads={live
                  .file()
                  .comments.filter((c) => live.showResolved() || c.status === 'open')
                  .map((c) => toThread(c, themeLabels()))}
                filters={[
                  { id: 'open', label: 'Open' },
                  { id: 'all', label: 'All' },
                ]}
                filter={live.showResolved() ? 'all' : 'open'}
                onFilter={(id) => showResolved.set(id === 'all')}
                current={live.openId()}
                onSelect={(id) => {
                  const comment = live.file().comments.find((c) => c.id === id)
                  if (comment === undefined) return
                  openId.set(id)
                  fly(comment)
                }}
                empty={
                  live.available() && !live.showResolved() && resolvedCount() > 0 ? (
                    <>
                      Nothing open. {resolvedCount()} resolved{' '}
                      {resolvedCount() === 1 ? 'comment is' : 'comments are'} hidden, pins too.{' '}
                      <Button size="sm" kind="quiet" onClick={() => showResolved.set(true)}>
                        Show resolved
                      </Button>
                    </>
                  ) : live.available() ? (
                    <>
                      Press <kbd>C</kbd> (or Comment), then click anything on an artboard. Hold{' '}
                      <kbd>Alt</kbd> to pick an exact element instead of its component.
                    </>
                  ) : (
                    <>
                      Comments need the dev server: run <code>pinup dev</code>.
                    </>
                  )
                }
                footnote={
                  agentStatus.reachable() ? (
                    <AgentNote />
                  ) : (
                    <>
                      Agents read these with <code>{config().agentHint}</code>, then{' '}
                      <code>pinup resolve &lt;id&gt; "what changed"</code>.
                    </>
                  )
                }
              />
            ) : undefined
          }
          minimap={
            <Show when={picture()}>
              {(p) => (
                <Minimap
                  groups={p().groups}
                  pins={p().pins}
                  view={p().view}
                  onJump={(fx, fy) => {
                    const at = p().toWorld(fx, fy)
                    board()?.centre(at.x, at.y)
                  }}
                />
              )}
            </Show>
          }
        >
          <div class="pu-viewport" ref={viewport}>
            <div class="pu-world" ref={world}>
              <World />
            </div>
          </div>
        </Shell>
      </div>
      <Show when={live.playing()} keyed>
        {(at) => <Play at={at} />}
      </Show>
    </div>
  )
}
