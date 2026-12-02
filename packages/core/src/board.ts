// What a board file (`*.pinup.tsx`, `*.pinup.ts`, ...) exports, and the contract a framework
// adapter fulfils. Framework-free: `@zvirb/pinup-react`, `@zvirb/pinup-solid`, ... wrap `defineBoardFor` with
// their own renderer, so a board file only ever imports its framework's adapter.

/** A theme the artboards can be shown in. Its attributes go on every artboard's root element. */
export interface Theme {
  id: string
  label: string
  /** e.g. `{ 'data-mode': 'dark' }` or `{ class: 'theme-dark' }`. Scope tokens to these, not `:root`. */
  attributes: Record<string, string>
  /** Optional note shown as the theme switcher's tooltip. */
  description?: string
  /** The artboard background, for UI with no CSS to set it (React Native). */
  background?: string
}

/**
 * Named artboard sizes. `height` is the device height: what `--pinup-vh` (and the app's `vh`) is.
 * An artboard is as tall as its content.
 */
export interface Device {
  width: number
  height: number
}

/** What an artboard's `render` gets, and what a renderer mounts into. */
export interface ArtboardContext {
  /** The artboard's root element: themed, a size container, the containing block for `fixed`. */
  root: HTMLElement
  /** An element inside the artboard for portals (Radix `container`, Kobalte `mount`, ...). */
  portal: HTMLElement
  theme: Theme
  /** The language this artboard shows, when the project has `locales`. Also its `lang`. */
  locale: Locale | undefined
  width: number
  height: number
}

export interface Locale {
  /** BCP 47 tag: `en`, `lv`, `ar`. Set as `lang` on every artboard. */
  id: string
  /** In its own language: `Latviešu`, not `Latvian`. */
  label: string
  dir?: 'ltr' | 'rtl'
}

export type Unmount = () => void

/** A framework adapter: renders one artboard's content into `target`. */
export interface Renderer<Node = unknown> {
  name: string
  mount: (
    target: HTMLElement,
    render: (context: ArtboardContext) => Node,
    context: ArtboardContext,
  ) => Unmount | Promise<Unmount>
}

export interface ArtboardDefinition<Node = unknown> {
  /** Stable id: comments are pinned to `<board>/<artboard>`. Rename the title freely, never this. */
  id: string
  title?: string
  note?: string
  /** A named device from the config (`desktop`, `mobile`, ...), or a size of its own. */
  device?: string
  width?: number
  /**
   * Minimum height. The artboard grows to fit its content; without this it is exactly as tall as
   * that, whatever the device.
   */
  height?: number
  render: (context: ArtboardContext) => Node
}

export interface BoardDefinition<Node = unknown> {
  /** Defaults to the file name: `button.pinup.tsx` is `button`. Keep it stable. */
  id?: string
  title: string
  /** The section of the canvas it sits in: `Screens`, `Components`, `Foundations`, ... */
  group?: string
  note?: string
  /** Lower comes first inside its group. Default 0, then by title. */
  order?: number
  artboards: ArtboardDefinition<Node>[]
}

export interface Board<Node = unknown> extends BoardDefinition<Node> {
  renderer: Renderer<Node>
}

/**
 * What a board file passes to `defineBoard`. The short form shares one `render` across a device
 * per artboard: `defineBoard({ title: 'Hero', render: () => <Hero /> })` is the hero on desktop and
 * mobile. `artboards` lists them by hand, each one's `render` defaulting to the board's.
 */
export interface BoardInput<Node = unknown> extends Omit<BoardDefinition<Node>, 'artboards'> {
  /** Shared by every artboard that has no `render` of its own. */
  render?: ArtboardDefinition<Node>['render']
  /** One artboard per named device, when `artboards` isn't given. Default desktop and mobile. */
  devices?: string[]
  artboards?: (Omit<ArtboardDefinition<Node>, 'render'> & {
    render?: ArtboardDefinition<Node>['render']
  })[]
}

export const DEFAULT_BOARD_DEVICES = ['desktop', 'mobile']

/** One artboard per device: `{ id: 'mobile', title: 'Mobile', device: 'mobile' }`. */
export const deviceArtboards = (devices: string[] = DEFAULT_BOARD_DEVICES) =>
  devices.map((device) => ({
    id: device,
    title: `${device.charAt(0).toUpperCase()}${device.slice(1)}`,
    device,
  }))

/** For adapters: `export const defineBoard = defineBoardFor(renderer)`. */
export function defineBoardFor<Node>(renderer: Renderer<Node>) {
  return (input: BoardInput<Node>): Board<Node> => {
    const { render, devices, artboards, ...definition } = input
    const list: NonNullable<typeof artboards> = artboards ?? deviceArtboards(devices)
    return {
      ...definition,
      renderer,
      artboards: list.map((artboard) => {
        const own = artboard.render ?? render
        if (own === undefined) {
          throw new Error(
            `Artboard "${artboard.id}" of board "${definition.title}" has no render, and the board has none to share.`,
          )
        }
        return { ...artboard, render: own }
      }),
    }
  }
}

export function isBoard(value: unknown): value is Board {
  return (
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as Board).artboards) &&
    typeof (value as Board).renderer?.mount === 'function'
  )
}

/** `packages/ui/src/post-card/post-card.pinup.tsx` -> `post-card`. */
export function boardIdFromPath(path: string): string {
  const name = path.split('/').at(-1) ?? path
  return name
    .replace(/\.pinup\.[a-z]+$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
}
