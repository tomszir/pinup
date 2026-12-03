// The canvas's own state, as tiny observable values. Per-viewer conveniences (view, mode,
// camera, panel, folded groups) are remembered in localStorage; nothing depends on them.
import type { Anchor, CommentFile } from '@zvirb/pinup-core'

type Listener = () => void

export interface Value<T> {
  get: () => T
  set: (next: T | ((current: T) => T)) => void
  on: (listener: Listener) => () => void
}

export function value<T>(initial: T): Value<T> {
  let current = initial
  const listeners = new Set<Listener>()
  return {
    get: () => current,
    set: (next) => {
      const resolved = typeof next === 'function' ? (next as (c: T) => T)(current) : next
      if (Object.is(resolved, current)) return
      current = resolved
      for (const listener of [...listeners]) listener()
    },
    on: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/** Runs `effect` now and whenever any of `values` changes. */
export function watch(values: Pick<Value<never>, 'on'>[], effect: () => void): void {
  for (const each of values) each.on(effect)
  effect()
}

function stored<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

function remembered<T>(key: string, fallback: T): Value<T> {
  const v = value<T>(stored(key, fallback))
  v.on(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(key, JSON.stringify(v.get()))
    } catch {}
  })
  return v
}

export type Mode = 'light' | 'dark'

export interface Camera {
  x: number
  y: number
  zoom: number
}

export const MIN_ZOOM = 0.05
export const MAX_ZOOM = 4
export const clampZoom = (zoom: number): number => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))

export interface Hover {
  /** `board|artboard|theme|locale`: which layer draws it. */
  key: string
  box: { x: number; y: number; width: number; height: number }
  label: string
}

/** The `view` or `language` that lays every theme or language side by side. */
export const ALL = 'all'

/** A theme id, or `all` for every artboard in every theme. */
export const view = remembered<string>('pinup.view', '')
/** A locale id, or `all` for every language side by side. */
export const language = remembered<string>('pinup.locale', '')
/** The chrome's own light or dark, separate from the artboards' themes. */
export const mode = remembered<Mode>('pinup.mode', 'light')
export const hadCamera = stored<unknown>('pinup.camera', null) !== null
export const camera = remembered<Camera>('pinup.camera', { x: 48, y: 48, zoom: 0.4 })
export const panelOpen = remembered<boolean>('pinup.panel', true)
/** Group titles the viewer folded away. */
export const collapsed = remembered<string[]>('pinup.collapsed', [])
export const showResolved = value(false)
export const commenting = value(false)

export const file = value<CommentFile>({ version: 1, comments: [] })
/** False when there is no dev server to talk to. */
export const available = value(true)
export const openId = value<string | null>(null)
export const draft = value<(Anchor & { key: string }) | null>(null)
export const hover = value<Hover | null>(null)

/** The artboard being played: at 100%, over the canvas (./play.tsx). */
export interface Playing {
  board: string
  artboard: string
  theme: string
  locale: string | undefined
  branch: string | undefined
}
export const playing = value<Playing | null>(null)

export const layerKey = (board: string, artboard: string, theme: string, locale = ''): string =>
  `${board}|${artboard}|${theme}|${locale}`
