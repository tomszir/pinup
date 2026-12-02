// One artboard on the live board: the chrome's Artboard, with a real page mounted in its frame and
// the comment layer over it.

import { Artboard } from '@zvirb/pinup-chrome'
import type { ArtboardDefinition, Device, Locale, Theme } from '@zvirb/pinup-core'
import { createSignal, onCleanup } from 'solid-js'
import type { Where } from './anchor.ts'
import { Layer, raised } from './layer.tsx'
import { type LoadedBoard, mountPage, showError, size } from './mount.ts'
import { layerKey, playing } from './state.ts'
import { live } from './use.ts'
import { frameAttributes } from './where.ts'

export function LiveArtboard(props: {
  loaded: LoadedBoard
  artboard: ArtboardDefinition
  theme: Theme
  locale: Locale | undefined
  /** Rendered from a worker's branch, next to the project's own. */
  branch?: string | undefined
}) {
  const { loaded, artboard, theme, locale, branch } = props
  let dims: Device = { width: 640, height: 0 }
  let failure: unknown
  try {
    dims = size(artboard, live.current().config.devices)
  } catch (error) {
    failure = error
  }
  const key = layerKey(
    loaded.id,
    branch === undefined ? artboard.id : `${artboard.id}@${branch}`,
    theme.id,
    locale?.id,
  )
  const where: Where = {
    board: loaded.id,
    artboard: artboard.id,
    source: loaded.source,
    theme: theme.id,
    ...(locale === undefined ? {} : { locale: locale.id }),
  }
  const page = mountPage(loaded, artboard, theme, locale, dims, key, where, { branch })
  if (failure !== undefined) showError(page.root, failure)
  onCleanup(page.dispose)

  const [height, setHeight] = createSignal(dims.height)
  const observer = new ResizeObserver(() => setHeight(Math.round(page.root.offsetHeight)))
  observer.observe(page.root)
  onCleanup(() => observer.disconnect())

  return (
    <Artboard
      title={artboard.title ?? artboard.id}
      {...(artboard.note === undefined ? {} : { note: artboard.note })}
      size={`${dims.width} × ${height()}`}
      width={dims.width}
      raised={raised(key)}
      frame={{ ...frameAttributes(where, key, theme.label), 'data-branch': branch }}
      overlay={<Layer layer={key} />}
      onPlay={() =>
        playing.set({
          board: loaded.id,
          artboard: artboard.id,
          theme: theme.id,
          locale: locale?.id,
          branch,
        })
      }
    >
      {page.root}
    </Artboard>
  )
}
