// Readability checks, run on what actually rendered. tokens.json is checked pair by pair at build
// time; this catches what tokens can't: a component that put ink-3 on a tinted chip, text over an
// image, a 10px label, a 16px icon button, a translation that no longer fits.
//
//   contrast  every text run against the background it really sits on (ancestors' backgrounds,
//             composited, opacity included): 4.5:1, or 3:1 for large text (24px, or 18.66px bold)
//   size      no text under 12px
//   target    controls at least 24×24 (WCAG 2.5.8); links inside running text are exempt, and so
//             is a small target with room around it (the spacing exception, ./target.ts)
//   clipped   text cut off by its box: the usual sign of a long translation
//   measure   paragraphs wider than ~80 characters per line
//   name      buttons and links with no accessible name; images with no alt
import { ratio } from '@zvirb/pinup-tokens'
import { type Box, tooSmall } from './target.ts'

export type Kind = 'contrast' | 'size' | 'target' | 'clipped' | 'measure' | 'name' | 'image'

export interface Issue {
  kind: Kind
  /** `error` fails WCAG AA; `warn` is a readability smell. */
  level: 'error' | 'warn'
  message: string
  element: Element
  root: HTMLElement
  wrap: HTMLElement
}

type Rgba = [number, number, number, number]

const MIN_TEXT = 4.5
const MIN_LARGE = 3
const MIN_PX = 12
const MIN_TARGET = 24
const MAX_MEASURE = 80

// Any CSS colour the browser understands (oklch, color-mix, named) -> sRGB, via a 1px canvas.
const paint = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })
const colours = new Map<string, Rgba | null>()
function rgba(css: string): Rgba | null {
  const cached = colours.get(css)
  if (cached !== undefined) return cached
  let out: Rgba | null = null
  if (paint !== null) {
    paint.clearRect(0, 0, 1, 1)
    paint.fillStyle = css
    paint.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data
    out = [r ?? 0, g ?? 0, b ?? 0, (a ?? 0) / 255]
  }
  colours.set(css, out)
  return out
}

const over = (top: Rgba, under: Rgba): Rgba => {
  const a = top[3]
  return [0, 1, 2]
    .map((i) => (top[i] as number) * a + (under[i] as number) * (1 - a))
    .concat(1) as Rgba
}

const STOP =
  /(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\([^()]*\)|#[0-9a-f]{3,8}\b|\btransparent\b/gi

interface Backdrop {
  /** The solid colour behind the element. */
  base: Rgba
  /** Gradient stops over it (dots, stripes, washes), composited: text must read on each. */
  stops: Rgba[]
  /** An image is in the way: can't be checked here. */
  image: boolean
}

/** What is behind `element`: solid layers composited, and any gradient's colours over them. */
function backdrop(element: Element, root: HTMLElement): Backdrop {
  const layers: { colour: Rgba | null; gradient: Rgba[] }[] = []
  let image = false
  for (let at: Element | null = element; at !== null; at = at.parentElement) {
    const style = getComputedStyle(at)
    const colour = rgba(style.backgroundColor)
    let gradient: Rgba[] = []
    if (style.backgroundImage !== 'none') {
      if (/url\(/.test(style.backgroundImage)) image = true
      gradient = [...style.backgroundImage.matchAll(STOP)]
        .map((m) => rgba(m[0]))
        .filter((c): c is Rgba => c !== null && c[3] > 0)
    }
    if ((colour !== null && colour[3] > 0) || gradient.length > 0) layers.push({ colour, gradient })
    if (colour !== null && colour[3] >= 1) break
    if (at === root) break
  }
  let base: Rgba = [255, 255, 255, 1]
  let stops: Rgba[] = []
  for (const layer of layers.reverse()) {
    if (layer.colour !== null && layer.colour[3] > 0) {
      base = over(layer.colour, base)
      stops = stops.map((s) => over(layer.colour as Rgba, s))
    }
    stops = [...stops, ...layer.gradient.map((g) => over(g, base))]
  }
  return { base, stops, image }
}

function opacityOf(element: Element, root: HTMLElement): number {
  let opacity = 1
  for (let at: Element | null = element; at !== null; at = at.parentElement) {
    opacity *= Number.parseFloat(getComputedStyle(at).opacity) || 0
    if (at === root) break
  }
  return opacity
}

const visible = (element: Element) =>
  element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
  (!(element instanceof HTMLElement) || (element.offsetWidth > 1 && element.offsetHeight > 1))

const disabled = (element: Element) =>
  element.closest('[disabled], [aria-disabled="true"], [inert]') !== null

const CONTROL =
  'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="switch"], [role="menuitem"]'

/** Every issue in one artboard root. */
export function auditRoot(root: HTMLElement, wrap: HTMLElement): Issue[] {
  const issues: Issue[] = []
  const add = (kind: Kind, level: Issue['level'], element: Element, message: string) =>
    issues.push({ kind, level, element, message, root, wrap })

  // Text: one check per element that directly holds text.
  const holders = new Set<Element>()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.textContent?.trim() && node.parentElement !== null) holders.add(node.parentElement)
  }
  for (const element of holders) {
    if (!visible(element) || element.closest('svg, [aria-hidden="true"]') !== null) continue
    const style = getComputedStyle(element)
    const px = Number.parseFloat(style.fontSize)
    const weight = Number.parseInt(style.fontWeight, 10) || 400
    const snippet = `"${(element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32)}"`
    if (px < MIN_PX)
      add(
        'size',
        'error',
        element,
        `${snippet} is ${+px.toFixed(1)}px; nothing reads below ${MIN_PX}px.`,
      )

    if (!disabled(element)) {
      const ink = rgba(style.color)
      if (ink !== null) {
        const back = backdrop(element, root)
        const large = px >= 24 || (px >= 18.66 && weight >= 700)
        const min = large ? MIN_LARGE : MIN_TEXT
        const alpha = ink[3] * opacityOf(element, root)
        const on = (bg: Rgba) => ratio(over([ink[0], ink[1], ink[2], alpha], bg), bg)
        const value = on(back.base)
        const worst = Math.min(value, ...back.stops.map(on))
        if (back.image) {
          add(
            'contrast',
            'warn',
            element,
            `${snippet} sits on an image: check it by eye, or give it a solid backing.`,
          )
        }
        if (value + 0.005 < min) {
          add(
            'contrast',
            'error',
            element,
            `${snippet}: ${value.toFixed(2)}:1 on its background, needs ${min}:1${large ? ' (large text)' : ''}.`,
          )
        } else if (worst + 0.005 < min) {
          add(
            'contrast',
            'warn',
            element,
            `${snippet}: ${worst.toFixed(2)}:1 where it crosses its background's pattern or gradient, needs ${min}:1.`,
          )
        }
      }
    }

    // A translation (or a long name) cut off by its box.
    const clipsX = /hidden|clip/.test(style.overflowX) || /hidden|clip/.test(style.overflow)
    const clipsY = /hidden|clip/.test(style.overflowY) || /hidden|clip/.test(style.overflow)
    if (
      element instanceof HTMLElement &&
      ((clipsX && element.scrollWidth > element.clientWidth + 1) ||
        (clipsY && element.scrollHeight > element.clientHeight + 1))
    ) {
      const ellipsis = style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none'
      add(
        'clipped',
        ellipsis ? 'warn' : 'error',
        element,
        `${snippet} is cut off${ellipsis ? ' (truncated: is the whole text reachable?)' : ''}. Let it wrap, or give it room in every language.`,
      )
    }

    if (element instanceof HTMLElement && /^(P|LI|BLOCKQUOTE|DD)$/.test(element.tagName)) {
      const lineHeight = Number.parseFloat(style.lineHeight) || px * 1.4
      const chars = element.clientWidth / (px * 0.5)
      if (element.clientHeight > lineHeight * 2.5 && chars > MAX_MEASURE) {
        add(
          'measure',
          'warn',
          element,
          `Lines run ~${Math.round(chars)} characters; reading text wants 45–75. Cap it at 65ch.`,
        )
      }
    }
  }

  const targets: HTMLElement[] = []
  for (const element of root.querySelectorAll(CONTROL)) {
    if (!visible(element) || !(element instanceof HTMLElement)) continue
    const name =
      element.getAttribute('aria-label') ??
      element.getAttribute('aria-labelledby') ??
      element.getAttribute('title') ??
      element.textContent?.trim() ??
      ''
    const labelled =
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement
        ? (element.labels?.length ?? 0) > 0 ||
          name !== '' ||
          element.getAttribute('placeholder') === null
        : true
    const field =
      element instanceof HTMLInputElement ||
      element instanceof HTMLSelectElement ||
      element instanceof HTMLTextAreaElement
    // Hidden from assistive tech on purpose (a decorative duplicate of a named link): no name needed.
    const hidden = element.closest('[aria-hidden="true"]') !== null
    if (
      !hidden &&
      ((name === '' && element.querySelector('img[alt]:not([alt=""])') === null && !field) ||
        !labelled)
    ) {
      const role = element.tagName === 'A' ? 'link' : field ? 'field' : 'button'
      add(
        'name',
        'error',
        element,
        `A ${element.tagName.toLowerCase()} with no name: screen readers say only "${role}". Add ${field ? 'a <label>' : 'visible text'} or aria-label.`,
      )
    }
    // Links inside a sentence are exempt from target size.
    const inline =
      element.tagName === 'A' &&
      getComputedStyle(element).display === 'inline' &&
      (element.parentElement?.textContent?.trim().length ?? 0) >
        (element.textContent?.trim().length ?? 0)
    if (inline) continue
    targets.push(element)
  }

  // Artboard pixels, whatever the zoom: the boxes are scaled back by the root's own scale.
  const frame = root.getBoundingClientRect()
  const scale = root.offsetWidth === 0 ? 1 : frame.width / root.offsetWidth
  const boxes: Box[] = targets.map((element) => {
    const r = element.getBoundingClientRect()
    return {
      x: (r.left - frame.left) / scale,
      y: (r.top - frame.top) / scale,
      width: r.width / scale,
      height: r.height / scale,
    }
  })
  tooSmall(boxes, MIN_TARGET).forEach((fails, i) => {
    const element = targets[i]
    if (!fails || element === undefined) return
    add(
      'target',
      'error',
      element,
      `${element.offsetWidth}×${element.offsetHeight} target, too close to the next one; fingers and shaky hands need ${MIN_TARGET}×${MIN_TARGET} at least (44 is better), or room around it. Pad the hit area, not the icon.`,
    )
  })

  for (const image of root.querySelectorAll('img:not([alt])')) {
    if (visible(image))
      add('image', 'error', image, 'Image without alt. Describe it, or alt="" if it is decoration.')
  }
  return issues
}
