// Solid boards: `export default defineBoard({ title, artboards: [{ id, render: () => <Button /> }] })`.
import {
  type ArtboardContext,
  type BoardDefinition,
  defineBoardFor,
  type Renderer,
} from '@zvirb/pinup-core'
import { createComponent, createContext, ErrorBoundary, type JSX, useContext } from 'solid-js'
import { render as mount } from 'solid-js/web'

export type { ArtboardContext, Theme } from '@zvirb/pinup-core'

const Context = createContext<ArtboardContext | null>(null)

/** The artboard this component renders in: its theme, size and portal container. */
export function useArtboard(): ArtboardContext | null {
  return useContext(Context)
}

export const solidRenderer: Renderer<JSX.Element> = {
  name: 'solid',
  mount(target, render, context) {
    return mount(
      () =>
        createComponent(ErrorBoundary, {
          fallback: (error: Error) => {
            console.error('[pinup] artboard crashed', error)
            const pre = document.createElement('pre')
            pre.className = 'pu-error'
            pre.textContent = error.stack ?? String(error)
            return pre
          },
          get children() {
            return createComponent(Context.Provider, {
              value: context,
              get children() {
                return render(context)
              },
            })
          },
        }),
      target,
    )
  },
}

export const defineBoard = (definition: BoardDefinition<JSX.Element>) =>
  defineBoardFor(solidRenderer)(definition)
