// One artboard's page: a board's render function mounted straight into the canvas by its framework
// adapter. No iframe: the artboard root is a themed size container (`container: pinup`), the
// containing block for `position: fixed`, and carries `--pinup-vh`. In comment mode a click inside
// pins a comment instead of using the component. Played (./play.tsx), links and anchors work.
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
  /** A new device size, without a remount: container queries and `--pinup-vh` follow. */
  resize: (dims: Device) => void
  /** Unmounts the framework's render; safe to call before the mount has finished. */
  dispose: () => void
}

export interface MountOptions {
  /** A worker's branch: its stylesheets apply only under this attribute (../branch-css.ts). */
  branch?: string | undefined
  /** Played: at 100%, links and in-page anchors work. On the board, nothing navigates. */
  played?: boolean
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
  { branch, played = false }: MountOptions = {},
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
  const resize = (next: Device) => {
    root.style.width = `${next.width}px`
    root.style.setProperty('--pinup-vh', `${next.height}px`)
  }
  resize(dims)
  // Asked for by the artboard itself; a device's height alone never pads it.
  if (artboard.height !== undefined) root.style.minHeight = `${artboard.height}px`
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
  wireComments(root, key, where, played ? () => 1 : () => camera.get().zoom)
  if (played) wireLinks(root)
  return {
    root,
    resize,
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
function wireComments(root: HTMLElement, layer: string, where: Where, zoom: () => number): void {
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
        const scale = zoom()
        const origin = root.getBoundingClientRect()
        const point = {
          x: (event.clientX - origin.left) / scale,
          y: (event.clientY - origin.top) / scale,
        }
        draft.set({ ...anchorFor(target, point, where), key: layer })
        return
      }
      // Artboards stay put: links never navigate the canvas away. Played, ./wireLinks has them.
      if (target?.closest('a[href]') !== null) event.preventDefault()
    },
    true,
  )
  // A form's own handlers still run; only the page load is stopped.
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
      box: artboardBox(target, root, zoom()),
      label: pickLabel(target),
    })
  })
  root.addEventListener('pointerleave', () => {
    if (hover.get()?.key === layer) hover.set(null)
  })
}

/**
 * A played page's links, once its own handlers had their say (a router or a menu that prevents the
 * default wins): `#id` scrolls to it in the page, anything else opens in a new tab. The canvas
 * never navigates away.
 */
function wireLinks(root: HTMLElement): void {
  root.addEventListener('click', (event) => {
    if (event.defaultPrevented || commenting.get()) return
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!(link instanceof HTMLAnchorElement) || !root.contains(link)) return
    event.preventDefault()
    const href = link.getAttribute('href') ?? ''
    if (href.startsWith('#')) {
      const id = decodeURIComponent(href.slice(1))
      const target = id === '' ? root : root.querySelector(`[id="${CSS.escape(id)}"]`)
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    window.open(link.href, '_blank', 'noopener')
  })
}
