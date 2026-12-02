// An artboard, played: the chrome's Player over the whole canvas, a second mount of the same render
// at 100%, with its own theme, language and size. Links and anchors work (./mount.ts); comment mode
// pins on it as on the board, in the same comment file.

import { Player, type PlayerDevice } from '@zvirb/pinup-chrome'
import { createEffect, createMemo, createSignal, onCleanup, Show, untrack } from 'solid-js'
import type { Where } from './anchor.ts'
import { Layer } from './layer.tsx'
import { type LoadedBoard, mountPage, showError, size } from './mount.ts'
import { commenting, layerKey, type Playing, playing } from './state.ts'
import { live } from './use.ts'

/** The board as it is now: a board file's edit, or a worker branch's proposal. */
function find(at: Playing): LoadedBoard | undefined {
  const { boards, branches } = live.current()
  const list =
    at.branch === undefined ? boards : (branches ?? []).find((b) => b.id === at.branch)?.boards
  return list?.find((board) => board.id === at.board)
}

const label = (id: string) => id.charAt(0).toUpperCase() + id.slice(1)

export function Play(props: { at: Playing }) {
  const config = () => live.current().config
  const loaded = createMemo(() => find(props.at))
  const artboard = createMemo(() =>
    loaded()?.board.artboards.find((a) => a.id === props.at.artboard),
  )
  const start = (() => {
    const found = artboard()
    try {
      return found === undefined ? undefined : size(found, config().devices)
    } catch {
      return undefined
    }
  })()
  const [width, setWidth] = createSignal(start?.width ?? 1280)
  const [height, setHeight] = createSignal(start?.height ?? 0)
  const [theme, setTheme] = createSignal(props.at.theme)
  const [locale, setLocale] = createSignal(props.at.locale)

  const devices = (): PlayerDevice[] =>
    Object.entries(config().devices).map(([id, d]) => ({ id, label: label(id), ...d }))

  // A new theme, language or board file mounts it afresh; a new size only resizes it.
  const page = createMemo(() => {
    const board = loaded()
    const shown = artboard()
    const themed = config().themes.find((t) => t.id === theme()) ?? config().themes[0]
    if (board === undefined || shown === undefined || themed === undefined) return undefined
    const lang = config().locales.find((l) => l.id === locale())
    const id = props.at.branch === undefined ? shown.id : `${shown.id}@${props.at.branch}`
    const key = `${layerKey(board.id, id, themed.id, lang?.id)}|play`
    const where: Where = {
      board: board.id,
      artboard: shown.id,
      source: board.source,
      theme: themed.id,
      ...(lang === undefined ? {} : { locale: lang.id }),
    }
    const dims = untrack(() => ({ width: width(), height: height() }))
    const mounted = mountPage(board, shown, themed, lang, dims, key, where, {
      branch: props.at.branch,
      played: true,
    })
    if (start === undefined) showError(mounted.root, new Error('this artboard has no size'))
    onCleanup(mounted.dispose)
    return { ...mounted, key }
  })
  createEffect(() => page()?.resize({ width: width(), height: height() }))

  return (
    <Show
      when={page()}
      fallback={
        <Player
          board={loaded()?.board.title ?? props.at.board}
          title="This artboard is gone"
          devices={devices()}
          width={width()}
          height={0}
          themes={[]}
          theme=""
          languages={[]}
          language=""
          onClose={() => playing.set(null)}
          autofocus
        >
          <pre class="pu-error">It was renamed or removed from its board file.</pre>
        </Player>
      }
    >
      {(shown) => (
        <Player
          board={loaded()?.board.title ?? props.at.board}
          title={artboard()?.title ?? props.at.artboard}
          devices={devices()}
          width={width()}
          height={height()}
          onSize={(w, h) => {
            setWidth(w)
            setHeight(h)
          }}
          themes={config().themes.map((t) => ({ id: t.id, label: t.label }))}
          theme={theme()}
          onTheme={setTheme}
          languages={config().locales.map((l) => ({ id: l.id, label: l.label, lang: l.id }))}
          language={locale() ?? ''}
          onLanguage={setLocale}
          commenting={live.commenting()}
          onComment={() => commenting.set(!commenting.get())}
          onClose={() => playing.set(null)}
          autofocus
          overlay={<Layer layer={shown().key} />}
        >
          {shown().root}
        </Player>
      )}
    </Show>
  )
}
