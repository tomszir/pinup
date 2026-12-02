// React boards: `export default defineBoard({ title, artboards: [{ id, render: () => <Button /> }] })`.
// Each artboard is its own React root, so a crash in one never blanks the canvas. Fast Refresh
// (from @vitejs/plugin-react) keeps working: component edits update in place.
import {
  type ArtboardContext,
  type BoardDefinition,
  defineBoardFor,
  type Renderer,
} from '@zvirb/pinup-core'
import {
  Component,
  createContext,
  createElement,
  type ErrorInfo,
  type ReactNode,
  useContext,
} from 'react'
import { createRoot } from 'react-dom/client'

export type { ArtboardContext, Theme } from '@zvirb/pinup-core'

const Context = createContext<ArtboardContext | null>(null)

/** The artboard this component renders in: its theme, size and portal container. */
export function useArtboard(): ArtboardContext | null {
  return useContext(Context)
}

class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[pinup] artboard crashed', error, info.componentStack)
  }
  override render() {
    const { error } = this.state
    return error === null
      ? this.props.children
      : createElement('pre', { className: 'pu-error' }, error.stack ?? error.message)
  }
}

export const reactRenderer: Renderer<ReactNode> = {
  name: 'react',
  mount(target, render, context) {
    const root = createRoot(target)
    // Rendered as a component, so `render` may use hooks.
    const Artboard = () => render(context)
    root.render(
      createElement(
        Boundary,
        null,
        createElement(Context.Provider, { value: context }, createElement(Artboard)),
      ),
    )
    return () => root.unmount()
  },
}

export const defineBoard = (definition: BoardDefinition<ReactNode>) =>
  defineBoardFor(reactRenderer)(definition)
