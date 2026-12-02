// An infinite board: scroll or two-finger drag to pan, pinch or Ctrl/Cmd + scroll to zoom, drag
// the background (or hold Space and drag) to pan. Wheel events over an artboard pan the board too:
// it is a canvas, not a browser.
import { camera, clampZoom } from './state.ts'

const PADDING = 64

export interface Board {
  wheel: (clientX: number, clientY: number, dx: number, dy: number, zoom: boolean) => void
  zoomBy: (factor: number) => void
  fit: () => void
  focus: (box: HTMLElement, x: number, y: number) => void
  /** Brings a part of the board into view, its top left near the top left of the screen. */
  reveal: (element: HTMLElement) => void
  /** Centres the view on a point of the world, in world pixels. */
  centre: (x: number, y: number) => void
  setSpace: (held: boolean) => void
}

/** Screen pixels the islands cover at each edge: fitting and revealing keep clear of them. */
export interface Insets {
  left: number
  right: number
  top: number
}

const NONE = (): Insets => ({ left: PADDING, right: PADDING, top: PADDING })

export function createBoard(
  viewport: HTMLElement,
  world: HTMLElement,
  insets: () => Insets = NONE,
): Board {
  let spaceHeld = false
  let dragging = false

  const apply = () => {
    const c = camera.get()
    world.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.zoom})`
    world.style.setProperty('--pc-zoom', String(c.zoom))
  }
  camera.on(apply)
  apply()

  const panning = () => viewport.toggleAttribute('data-panning', spaceHeld || dragging)

  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const rect = viewport.getBoundingClientRect()
    const px = clientX - rect.left
    const py = clientY - rect.top
    camera.set((current) => {
      const zoom = clampZoom(current.zoom * factor)
      const scale = zoom / current.zoom
      return { zoom, x: px - (px - current.x) * scale, y: py - (py - current.y) * scale }
    })
  }

  const board: Board = {
    wheel: (clientX, clientY, dx, dy, zoom) => {
      if (zoom) zoomAt(clientX, clientY, Math.exp(-dy * 0.01))
      else camera.set((c) => ({ ...c, x: c.x - dx, y: c.y - dy }))
    },
    zoomBy: (factor) => {
      const rect = viewport.getBoundingClientRect()
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, factor)
    },
    fit: () => {
      const width = world.offsetWidth
      const height = world.offsetHeight
      if (width === 0 || height === 0) return
      const free = insets()
      const across = viewport.clientWidth - free.left - free.right
      // Fit the width; tall boards are read by scrolling down, not shrunk to nothing.
      const zoom = clampZoom(
        Math.min(
          across / width,
          Math.max((viewport.clientHeight - free.top - PADDING) / height, 0.2),
          1,
        ),
      )
      camera.set({
        zoom,
        x: free.left + Math.max(0, (across - width * zoom) / 2),
        y: free.top,
      })
    },
    focus: (box, x, y) => {
      const current = camera.get().zoom
      const zoom = Math.max(current, 0.6)
      const worldRect = world.getBoundingClientRect()
      const boxRect = box.getBoundingClientRect()
      const wx = (boxRect.left - worldRect.left) / current + x
      const wy = (boxRect.top - worldRect.top) / current + y
      camera.set({
        zoom,
        x: viewport.clientWidth / 2 - wx * zoom,
        y: viewport.clientHeight / 2 - wy * zoom,
      })
    },
    reveal: (element) => {
      const current = camera.get().zoom
      const worldRect = world.getBoundingClientRect()
      const rect = element.getBoundingClientRect()
      const free = insets()
      const across = viewport.clientWidth - free.left - free.right
      const zoom = clampZoom(Math.max(0.2, Math.min(1, across / (rect.width / current))))
      camera.set({
        zoom,
        x: free.left - ((rect.left - worldRect.left) / current) * zoom,
        y: free.top - ((rect.top - worldRect.top) / current) * zoom,
      })
    },
    centre: (x, y) => {
      const { zoom } = camera.get()
      camera.set({
        zoom,
        x: viewport.clientWidth / 2 - x * zoom,
        y: viewport.clientHeight / 2 - y * zoom,
      })
    },
    setSpace: (held) => {
      spaceHeld = held
      panning()
    },
  }

  viewport.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault()
      board.wheel(
        event.clientX,
        event.clientY,
        event.deltaX,
        event.deltaY,
        event.ctrlKey || event.metaKey,
      )
    },
    { passive: false },
  )

  viewport.addEventListener('pointerdown', (event) => {
    const target = event.target as Element
    // Anywhere but an artboard or a control: labels, titles and the gaps between all pan.
    const onBackground =
      target.closest('[data-layer], button, a[href], input, select, textarea, label') === null
    if (!(event.button === 1 || spaceHeld || (event.button === 0 && onBackground))) return
    event.preventDefault()
    viewport.setPointerCapture(event.pointerId)
    dragging = true
    panning()
    let lastX = event.clientX
    let lastY = event.clientY
    const move = (moved: PointerEvent) => {
      camera.set((c) => ({ ...c, x: c.x + moved.clientX - lastX, y: c.y + moved.clientY - lastY }))
      lastX = moved.clientX
      lastY = moved.clientY
    }
    const up = () => {
      dragging = false
      panning()
      viewport.removeEventListener('pointermove', move)
      viewport.removeEventListener('pointerup', up)
      viewport.removeEventListener('pointercancel', up)
    }
    viewport.addEventListener('pointermove', move)
    viewport.addEventListener('pointerup', up)
    viewport.addEventListener('pointercancel', up)
  })

  return board
}
