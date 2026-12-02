// One artboard's page: a board's render function mounted straight into the canvas by its framework
// adapter. No iframe: the artboard root is a themed size container (`container: pinup`), the
// containing block for `position: fixed`, and carries `--pinup-vh`. In comment mode a click inside
// pins a comment instead of using the component.
import type {
  ArtboardContext,
  ArtboardDefinition,
  Board,
  Device,
  Locale,
  Theme,
  Unmount,
} from '@zvirb/pinup-core'
import { anchorFor, artboardBox, pickable, pickLabel, type Where } from './anchor.ts'
import { camera, commenting, draft, hover, openId } from './state.ts'

export interface LoadedBoard {
  id: string
  source: string
  board: Board
}

export function size(artboard: ArtboardDefinition, devices: Record<string, Device>): Device {
  const device = artboard.device === undefined ? undefined : devices[artboard.device]
  if (artboard.device !== undefined && device === undefined) {
    throw new Error(
      `unknown device "${artboard.device}" (config.devices has ${Object.keys(devices).join(', ')})`,
    )
  }
  return {
    width: artboard.width ?? device?.width ?? 640,
    height: artboard.height ?? device?.height ?? 0,
  }
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

export interface Page {
  root: HTMLElement
  /** Unmounts the framework's render; safe to call before the mount has finished. */
  dispose: () => void
}

/** The artboard root, its framework render mounted in it, and comment mode wired over it. */
export function mountPage(
  loaded: LoadedBoard,
  artboard: ArtboardDefinition,
  theme: Theme,
  locale: Locale | undefined,
  dims: Device,
  key: string,
  where: Where,
  /** A worker's branch: its stylesheets apply only under this attribute (../branch-css.ts). */
  branch?: string,
): Page {
  const root = document.createElement('div')
  root.dataset['pinupRoot'] = ''
  if (branch !== undefined) root.dataset['pinupBranch'] = branch
  for (const [attribute, value] of Object.entries(theme.attributes))
    root.setAttribute(attribute, value)
  if (theme.background !== undefined) root.style.background = theme.background
  if (locale !== undefined) {
    root.lang = locale.id
    root.dir = locale.dir ?? 'ltr'
  }
  root.style.width = `${dims.width}px`
  root.style.setProperty('--pinup-vh', `${dims.height}px`)
  const content = document.createElement('div')
  content.dataset['pinupContent'] = ''
  const portal = document.createElement('div')
  portal.dataset['pinupPortal'] = ''
  root.append(content, portal)

  const context: ArtboardContext = {
    root,
    portal,
    theme,
    locale,
    width: dims.width,
    height: dims.height,
  }
  let unmount: Unmount | undefined
  let disposed = false
  const safely = (fn: Unmount) => {
    try {
      fn()
    } catch (error) {
      console.error('[pinup] unmount failed', error)
    }
  }
  void (async () => {
    try {
      const done = await loaded.board.renderer.mount(content, artboard.render, context)
      if (disposed) safely(done)
      else unmount = done
    } catch (error) {
      showError(content, error)
    }
  })()
  wireComments(root, key, where)
  return {
    root,
    dispose: () => {
      disposed = true
      if (unmount !== undefined) safely(unmount)
    },
  }
}

export function showError(target: HTMLElement, error: unknown): void {
  console.error('[pinup]', error)
  const pre = document.createElement('pre')
  pre.className = 'pu-error'
  pre.textContent = error instanceof Error ? (error.stack ?? error.message) : String(error)
  target.replaceChildren(pre)
}

/** Comment mode: hover outlines the component under the pointer, a click opens a draft there. */
function wireComments(root: HTMLElement, layer: string, where: Where): void {
  const pick = (event: MouseEvent): Element | null => {
    const target = event.target instanceof Element ? event.target : null
    if (target === null || target === root || !root.contains(target)) return target
    return event.altKey ? target : pickable(target, root)
  }

  // Capture, so the component never sees the click while commenting.
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup'] as const) {
    root.addEventListener(
      type,
      (event) => {
        if (!commenting.get()) return
        event.preventDefault()
        event.stopPropagation()
      },
      true,
    )
  }
  root.addEventListener(
    'click',
    (event) => {
      const target = commenting.get()
        ? pick(event)
        : event.target instanceof Element
          ? event.target
          : null
      if (commenting.get() && target !== null) {
        event.preventDefault()
        event.stopPropagation()
        openId.set(null)
        const zoom = camera.get().zoom
        const origin = root.getBoundingClientRect()
        const point = {
          x: (event.clientX - origin.left) / zoom,
          y: (event.clientY - origin.top) / zoom,
        }
        draft.set({ ...anchorFor(target, point, where), key: layer })
        return
      }
      // Artboards stay put: links never navigate the canvas away.
      if (target?.closest('a[href]') !== null) event.preventDefault()
    },
    true,
  )
  root.addEventListener('submit', (event) => event.preventDefault(), true)
  root.addEventListener('keydown', (event) => {
    if (!typing(event.target)) return
    event.stopPropagation()
  })
  root.addEventListener('pointermove', (event) => {
    if (!commenting.get()) return
    const target = pick(event)
    if (target === null) return
    hover.set({
      key: layer,
      box: artboardBox(target, root, camera.get().zoom),
      label: pickLabel(target),
    })
  })
  root.addEventListener('pointerleave', () => {
    if (hover.get()?.key === layer) hover.set(null)
  })
}
