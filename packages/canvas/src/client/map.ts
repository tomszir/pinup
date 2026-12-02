// The minimap's picture of the board: each group's box and every open comment's spot, measured
// from the world, and the part on screen, from the camera. All as fractions of one map space.
import type { MapBox } from '@zvirb/pinup-chrome'
import type { CommentFile } from '@zvirb/pinup-core'
import type { Camera } from './state.ts'

export interface Picture {
  groups: (MapBox & { label: string })[]
  pins: { x: number; y: number }[]
  view: MapBox
  /** Map fractions -> world pixels. */
  toWorld: (fx: number, fy: number) => { x: number; y: number }
}

export function measure(
  world: HTMLElement,
  viewport: HTMLElement,
  camera: Camera,
  file: CommentFile,
  /** The minimap's width over its height. */
  aspect: number,
): Picture {
  const zoom = camera.zoom
  const origin = world.getBoundingClientRect()
  // The scale the world is drawn at right now, which may lag the camera by a frame.
  const drawn = origin.width / (world.offsetWidth || 1) || zoom
  const inWorld = (element: Element) => {
    const rect = element.getBoundingClientRect()
    return {
      x: (rect.left - origin.left) / drawn,
      y: (rect.top - origin.top) / drawn,
      width: rect.width / drawn,
      height: rect.height / drawn,
    }
  }
  const view = {
    x: -camera.x / zoom,
    y: -camera.y / zoom,
    width: viewport.clientWidth / zoom,
    height: viewport.clientHeight / zoom,
  }
  // The map space holds the whole board and the view, so the view box never leaves the map, in the
  // minimap's own proportions, so nothing on it is stretched.
  const left = Math.min(0, view.x)
  const top = Math.min(0, view.y)
  const spanX = Math.max(world.offsetWidth, view.x + view.width) - left || 1
  const spanY = Math.max(world.offsetHeight, view.y + view.height) - top || 1
  const width = Math.max(spanX, spanY * aspect)
  const height = Math.max(spanY, spanX / aspect)
  const fraction = (box: { x: number; y: number; width: number; height: number }): MapBox => ({
    x: (box.x - left) / width,
    y: (box.y - top) / height,
    width: box.width / width,
    height: box.height / height,
  })

  const groups = [...world.querySelectorAll<HTMLElement>('[data-group]')].map((group) => ({
    label: group.dataset['group'] ?? '',
    ...fraction(inWorld(group)),
  }))
  const pins: { x: number; y: number }[] = []
  for (const comment of file.comments) {
    if (comment.status !== 'open') continue
    const { board, artboard, theme, x, y } = comment.anchor
    const frames = [
      ...world.querySelectorAll<HTMLElement>(`[data-artboard="${board}/${artboard}"]`),
    ]
    const frame = frames.find((f) => f.dataset['artboardTheme'] === theme) ?? frames[0]
    if (frame === undefined) continue
    const box = inWorld(frame)
    pins.push({ x: (box.x + x - left) / width, y: (box.y + y - top) / height })
  }
  return {
    groups,
    pins,
    view: fraction(view),
    toWorld: (fx, fy) => ({ x: left + fx * width, y: top + fy * height }),
  }
}
