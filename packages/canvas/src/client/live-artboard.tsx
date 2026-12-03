// One artboard on the live board: the chrome's Artboard, with a real page mounted in its frame and
// the comment layer over it.

import { Artboard, Compare } from '@zvirb/pinup-chrome'
import type { ArtboardDefinition, Device, Locale, Theme } from '@zvirb/pinup-core'
import { createSignal, onCleanup, Show } from 'solid-js'
import type { Where } from './anchor.ts'
import { Layer, raised } from './layer.tsx'
import { type LoadedBoard, mountPage, showError, size } from './mount.ts'
import { layerKey, playing } from './state.ts'
import { live } from './use.ts'
import { frameAttributes } from './where.ts'

function Underlay(props: {
  loaded: LoadedBoard
  artboard: ArtboardDefinition
  theme: Theme
  locale: Locale | undefined
  dims: Device
  key: string
  where: Where
}) {
  const page = mountPage(
    props.loaded,
    props.artboard,
    props.theme,
    props.locale,
    props.dims,
    `${props.key}|underlay`,
    props.where,
  )
  page.root.dataset['pinupUnderlay'] = ''
  onCleanup(page.dispose)
  return <>{page.root}</>
}

export function LiveArtboard(props: {
  loaded: LoadedBoard
  artboard: ArtboardDefinition
  theme: Theme
  locale: Locale | undefined
  /** Rendered from a worker's branch, next to the project's own. */
  branch?: string | undefined
  /** The project's own board, mounted underneath when split comparison is on. */
  baseline?: LoadedBoard | undefined
  split?: number | undefined
  onSplit?: ((split: number) => void) | undefined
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

  const baseArtboard = () =>
    props.baseline?.board.artboards.find((candidate) => candidate.id === artboard.id)

  return (
    <Artboard
      title={artboard.title ?? artboard.id}
      {...(artboard.note === undefined ? {} : { note: artboard.note })}
      size={`${dims.width} × ${height()}`}
      width={dims.width}
      raised={raised(key)}
      status={branch === undefined ? undefined : 'proposal'}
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
      {branch === undefined ? (
        page.root
      ) : (
        <Compare
          active={
            props.baseline !== undefined &&
            props.split !== undefined &&
            baseArtboard() !== undefined
          }
          before={
            <Show when={props.baseline !== undefined && baseArtboard() !== undefined}>
              <Underlay
                loaded={props.baseline as LoadedBoard}
                artboard={baseArtboard() as ArtboardDefinition}
                theme={theme}
                locale={locale}
                dims={dims}
                key={key}
                where={where}
              />
            </Show>
          }
          after={page.root}
          split={props.split ?? 50}
          beforeLabel="Current"
          afterLabel="Proposed"
          {...(props.onSplit === undefined ? {} : { onSplit: props.onSplit })}
        />
      )}
    </Artboard>
  )
}
