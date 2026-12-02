// The bridge from ./state.ts's framework-free values to Solid: every value the app reads, as a
// signal. Created once, for the page's lifetime.
import { type Accessor, createRoot, createSignal, onCleanup } from 'solid-js'
import { current } from './data.ts'
import * as state from './state.ts'

function use<T>(value: state.Value<T>): Accessor<T> {
  const [get, set] = createSignal(value.get(), { equals: false })
  onCleanup(value.on(() => set(() => value.get())))
  return get
}

export const live = createRoot(() => ({
  current: use(current),
  view: use(state.view),
  language: use(state.language),
  mode: use(state.mode),
  camera: use(state.camera),
  panelOpen: use(state.panelOpen),
  collapsed: use(state.collapsed),
  showResolved: use(state.showResolved),
  commenting: use(state.commenting),
  file: use(state.file),
  available: use(state.available),
  openId: use(state.openId),
  draft: use(state.draft),
  hover: use(state.hover),
  playing: use(state.playing),
}))
