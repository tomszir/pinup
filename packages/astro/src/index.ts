// Astro boards. Astro components render on the server, so an Astro board names a component and
// its props instead of a render function; astro dev renders each artboard and the canvas mounts
// the HTML (and its styles and scripts) straight into the artboard.
//
//   import { defineBoard } from '@zvirb/pinup-astro'
//   import Button from './Button.astro'
//   export default defineBoard({
//     title: 'Button',
//     artboards: [{ id: 'primary', width: 480, component: Button, props: { variant: 'primary' }, slot: 'Book a call' }],
//   })
//
// Props can also be a function of the artboard's language and theme, so one artboard follows the
// canvas's language switcher: `props: ({ locale }) => ({ locale })`.
import { deviceArtboards } from '@zvirb/pinup-core'

export { pinup } from './integration.ts'

/** What a `props` function gets: the ids of the artboard's language and theme. */
export interface AstroContext {
  /** The language this artboard shows, when the project has `locales`. */
  locale: string | undefined
  theme: string
}

export interface AstroArtboard {
  id: string
  title?: string
  note?: string
  device?: string
  width?: number
  height?: number
  /** An imported `.astro` component. */
  component: unknown
  props?: object | ((context: AstroContext) => object)
  /** HTML for the default slot, or a function of the language and theme. */
  slot?: string | ((context: AstroContext) => string)
}

export interface AstroBoard {
  id?: string
  title: string
  group?: string
  note?: string
  order?: number
  artboards: AstroArtboard[]
  /** Marks the export, so the integration can tell a board from anything else. */
  kind: 'astro'
}

/**
 * What a board file passes to `defineBoard`. The short form names the component once and gets an
 * artboard per device: `defineBoard({ title: 'Hero', component: Hero, props: ({ locale }) => ({ locale }) })`
 * is the hero on desktop and mobile. `artboards` lists them by hand, each defaulting to the
 * board's `component`, `props` and `slot`.
 */
export interface AstroBoardInput extends Omit<AstroBoard, 'kind' | 'artboards'> {
  component?: unknown
  props?: AstroArtboard['props']
  slot?: AstroArtboard['slot']
  /** One artboard per named device, when `artboards` isn't given. Default desktop and mobile. */
  devices?: string[]
  artboards?: (Omit<AstroArtboard, 'component'> & { component?: unknown })[]
}

export function defineBoard(input: AstroBoardInput): AstroBoard {
  const { component, props, slot, devices, artboards, ...board } = input
  const list: NonNullable<typeof artboards> = artboards ?? deviceArtboards(devices)
  return {
    ...board,
    kind: 'astro',
    artboards: list.map((artboard) => {
      const own = artboard.component ?? component
      if (own === undefined) {
        throw new Error(
          `Artboard "${artboard.id}" of board "${board.title}" has no component, and the board has none to share.`,
        )
      }
      return {
        ...(props === undefined ? {} : { props }),
        ...(slot === undefined ? {} : { slot }),
        ...artboard,
        component: own,
      }
    }),
  }
}
