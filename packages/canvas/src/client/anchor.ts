// Turns a click inside an artboard into an Anchor an agent can follow back to the code.
import type { Anchor } from '@zvirb/pinup-core'

/** The nearest component root (`[data-ui]`) at or above `element`, inside its artboard. */
export function owner(element: Element): Element {
  const found = element.closest('[data-ui], [data-pinup-root]')
  return found === null || found.hasAttribute('data-pinup-root') ? element : found
}

const CONTROL =
  'button, a[href], [role="button"], [role="link"], label, summary, select, input, textarea'
const PART = `${CONTROL}, [data-ui], img, svg, video, canvas, h1, h2, h3, h4, h5, h6, p, li, td, th, figure, [role]`

/**
 * What comment mode points at under the pointer: the control the pointer is on (an icon inside a
 * button is the button), else the nearest meaningful part (a heading, a paragraph, an image, a
 * component), else the element itself. Small inner pieces are reachable without a modifier.
 */
export function pickable(element: Element, root: Element): Element {
  const inside = (found: Element | null) =>
    found !== null && found !== root && root.contains(found) ? found : null
  return inside(element.closest(CONTROL)) ?? inside(element.closest(PART)) ?? element
}

/** A short name for the hover label: `PostCard › button`, or `PostCard` on a component root. */
export function pickLabel(element: Element): string {
  const name = element.getAttribute('data-ui')
  if (name !== null) return name
  const component = owner(element).getAttribute('data-ui')
  const tag = element.tagName.toLowerCase()
  return component === null ? tag : `${component} › ${tag}`
}

/** `data-ui` names from the artboard root down to `element`, outermost first. */
export function componentChain(element: Element): string[] {
  const names: string[] = []
  for (
    let at: Element | null = element;
    at !== null && !at.hasAttribute('data-pinup-root');
    at = at.parentElement
  ) {
    const name = at.getAttribute('data-ui')
    if (name !== null) names.unshift(name)
  }
  return names
}

/** A CSS Modules name without its hash (`pc-thread__actions_x1y2z` reads `pc-thread__actions`). */
const readable = (name: string) =>
  /^(pc-[a-z0-9-]+(?:__[a-z0-9-]+)?)_[\w-]{5}$/.exec(name)?.[1] ?? name

function segment(element: Element): string {
  const tag = element.tagName.toLowerCase()
  const className = element.classList[0]
  const first = className === undefined ? undefined : readable(className)
  const parent = element.parentElement
  const same =
    parent === null ? [] : [...parent.children].filter((child) => child.tagName === element.tagName)
  const nth = same.length > 1 ? `:nth-of-type(${same.indexOf(element) + 1})` : ''
  return `${tag}${first === undefined ? '' : `.${first}`}${nth}`
}

/** A short CSS path from the element's component root down to the element ('' if it is the root). */
export function elementPath(element: Element): string {
  const root = owner(element)
  const parts: string[] = []
  for (let at: Element | null = element; at !== null && at !== root; at = at.parentElement) {
    parts.unshift(segment(at))
  }
  return parts.join(' > ')
}

/** The element's box in artboard pixels, whatever the zoom. */
export function artboardBox(element: Element, root: Element, zoom: number) {
  const rect = element.getBoundingClientRect()
  const origin = root.getBoundingClientRect()
  return {
    x: (rect.left - origin.left) / zoom,
    y: (rect.top - origin.top) / zoom,
    width: rect.width / zoom,
    height: rect.height / zoom,
  }
}

export interface Where {
  board: string
  artboard: string
  source: string
  theme: string
  locale?: string
}

export function anchorFor(element: Element, point: { x: number; y: number }, where: Where): Anchor {
  return {
    ...where,
    x: Math.round(point.x),
    y: Math.round(point.y),
    component: componentChain(element),
    element: elementPath(element),
    text: (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80),
  }
}
