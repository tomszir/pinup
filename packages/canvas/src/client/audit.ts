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
  const trimmed = css.trim()
  if (trimmed === '' || trimmed === 'none' || /^url\(/i.test(trimmed)) return null
  const cached = colours.get(trimmed)
  if (cached !== undefined) return cached
  let out: Rgba | null = null
  if (paint !== null) {
    paint.clearRect(0, 0, 1, 1)
    paint.fillStyle = 'rgba(0, 0, 0, 0)'
    paint.fillStyle = trimmed
    paint.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = paint.getImageData(0, 0, 1, 1).data
    out = [r ?? 0, g ?? 0, b ?? 0, (a ?? 0) / 255]
  }
  colours.set(trimmed, out)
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
const SVG_PAINT_DEF = 'defs, clipPath, mask, symbol, marker'

interface Layer {
  colour: Rgba | null
  gradient: Rgba[]
}

interface Backdrop {
  /** The solid colour behind the element. */
  base: Rgba
  /** Gradient stops over it (dots, stripes, washes), composited: text must read on each. */
  stops: Rgba[]
  /** An image is in the way: can't be checked here. */
  image: boolean
}

const covers = (rect: DOMRect, x: number, y: number): boolean =>
  rect.width > 0 &&
  rect.height > 0 &&
  rect.left <= x &&
  x <= rect.right &&
  rect.top <= y &&
  y <= rect.bottom

function withAlpha(colour: Rgba, factor: number): Rgba {
  return [colour[0], colour[1], colour[2], Math.min(1, Math.max(0, colour[3] * factor))]
}

/** Extracts CSS background and positioned `<svg>` shape fills from an underlay sibling covering `(cx, cy)`. */
function underlayLayers(
  node: Element,
  stopAt: Element,
  cx: number,
  cy: number,
): { layers: Layer[]; image: boolean } {
  const out: Layer[] = []
  let image = false
  const nodeStyle = getComputedStyle(node)
  if (nodeStyle.display === 'none' || nodeStyle.visibility === 'hidden') {
    return { layers: out, image }
  }

  const svgs = node instanceof SVGSVGElement ? [node] : [...node.querySelectorAll('svg')]
  for (const svg of svgs.reverse()) {
    const svgStyle = getComputedStyle(svg)
    if (
      svgStyle.display === 'none' ||
      svgStyle.visibility === 'hidden' ||
      !covers(svg.getBoundingClientRect(), cx, cy)
    ) {
      continue
    }
    const shapes = [
      ...svg.querySelectorAll<SVGElement>('path, rect, circle, ellipse, polygon'),
    ].filter((shape) => shape.closest(SVG_PAINT_DEF) === null)
    for (const shape of shapes.reverse()) {
      const shapeStyle = getComputedStyle(shape)
      if (
        shapeStyle.display === 'none' ||
        shapeStyle.visibility === 'hidden' ||
        !covers(shape.getBoundingClientRect(), cx, cy)
      ) {
        continue
      }
      const rawFill = (shapeStyle.fill || shape.getAttribute('fill') || '').trim()
      if (rawFill === '' || rawFill === 'none' || rawFill === 'transparent') continue
      const fillAlpha = (Number.parseFloat(shapeStyle.fillOpacity) || 1) * opacityOf(shape, stopAt)
      if (fillAlpha <= 0) continue
      const urlMatch = /^url\(\s*['"]?#([^'")]+)['"]?\s*\)/i.exec(rawFill)
      if (urlMatch?.[1] !== undefined) {
        const def = svg.querySelector(`[id="${CSS.escape(urlMatch[1])}"]`)
        if (def !== null) {
          const gradient = [...def.querySelectorAll('stop')]
            .map((stop) => {
              const ss = getComputedStyle(stop)
              const c = rgba(ss.stopColor || stop.getAttribute('stop-color') || '')
              const so = Number.parseFloat(
                ss.stopOpacity || stop.getAttribute('stop-opacity') || '1',
              )
              return c === null ? null : withAlpha(c, (Number.isNaN(so) ? 1 : so) * fillAlpha)
            })
            .filter((c): c is Rgba => c !== null && c[3] > 0)
          if (gradient.length > 0) out.push({ colour: null, gradient })
        }
        continue
      }
      const parsed = rgba(rawFill)
      if (parsed !== null && parsed[3] * fillAlpha > 0) {
        out.push({ colour: withAlpha(parsed, fillAlpha), gradient: [] })
      }
    }
  }

  if (covers(node.getBoundingClientRect(), cx, cy)) {
    const alpha = opacityOf(node, stopAt)
    const bg = rgba(nodeStyle.backgroundColor)
    const colour = bg !== null && bg[3] * alpha > 0 ? withAlpha(bg, alpha) : null
    let gradient: Rgba[] = []
    if (nodeStyle.backgroundImage !== 'none') {
      if (/url\(/.test(nodeStyle.backgroundImage)) image = true
      gradient = [...nodeStyle.backgroundImage.matchAll(STOP)]
        .map((m) => rgba(m[0]))
        .filter((c): c is Rgba => c !== null && c[3] * alpha > 0)
        .map((c) => withAlpha(c, alpha))
    }
    if (colour !== null || gradient.length > 0) out.push({ colour, gradient })
  }
  return { layers: out, image }
}

const zOrder = (element: Element): number => {
  const z = Number.parseInt(getComputedStyle(element).zIndex, 10)
  return Number.isNaN(z) ? 0 : z
}

/** Siblings inside `parent` that paint behind `at` in DOM / z-index order, topmost first. */
function siblingsBehind(at: Element, parent: Element): Element[] {
  const children = [...parent.children]
  const atIndex = children.indexOf(at)
  const atZ = zOrder(at)
  return children
    .filter((sib, index) => {
      if (sib === at) return false
      const sibZ = zOrder(sib)
      return index < atIndex ? sibZ <= atZ : sibZ < atZ
    })
    .reverse()
}

/** What is behind `element`: solid layers, positioned `<svg>` / underlay fills and gradients composited. */
function backdrop(element: Element, root: HTMLElement): Backdrop {
  const layers: Layer[] = []
  let image = false
  const box = element.getBoundingClientRect()
  const cx = box.left + box.width / 2
  const cy = box.top + box.height / 2
  const hasPoint = box.width > 0 && box.height > 0

  const pushUnderlays = (candidates: Element[], stopAt: Element): boolean => {
    if (!hasPoint) return false
    for (const candidate of candidates) {
      const found = underlayLayers(candidate, stopAt, cx, cy)
      if (found.image) image = true
      for (const layer of found.layers) {
        layers.push(layer)
        if (layer.colour !== null && layer.colour[3] >= 1) return true
      }
    }
    return false
  }

  // Positioned or SVG children inside `element` itself that sit under its direct text.
  const opaqueInner =
    hasPoint &&
    pushUnderlays(
      [...element.children]
        .filter(
          (child) =>
            child instanceof SVGSVGElement ||
            /^(?:absolute|fixed)$/.test(getComputedStyle(child).position) ||
            child.querySelector('svg') !== null,
        )
        .reverse(),
      element,
    )

  for (let at: Element | null = opaqueInner ? null : element; at !== null; at = at.parentElement) {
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
    if (
      at.parentElement !== null &&
      pushUnderlays(siblingsBehind(at, at.parentElement), at.parentElement)
    ) {
      break
    }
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

function opacityOf(element: Element, root: Element): number {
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
