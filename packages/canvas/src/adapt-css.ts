// The app's CSS, as the canvas loads it: what a page's stylesheet means, said for an artboard.
// Artboards share one document with the canvas (no iframes), so a page's CSS would otherwise style
// the canvas and miss the artboards. Rewritten in the browser, so the app's own pages (which share
// the dev server with the canvas) never see any of it.
//
//   selectors   every rule matches inside an artboard only, or on its root: never the canvas.
//               `html`, `body` and `:root` mean the artboard root, where its theme attributes are.
//   @media      width queries become `@container pinup (...)`: the artboard, not the window
//   units       vw, vi, vmin, vmax become cq units; vh and vb become the device height
//
// Specificity never changes: the added parts sit in :where(). @keyframes selectors, @font-face and
// the like pass through untouched.

const ROOT = ':where([data-pinup-root])'
/** What the artboard root's children sit in: `body > main` is `root > content > main`. */
const CONTENT = '[data-pinup-content]'
const MARK = '\u0001'

/** At-rules whose blocks hold no style rules: passed through, units and all. */
const OPAQUE =
  /^@(?:font-face|property|counter-style|page|font-feature-values|font-palette-values)\b/
const KEYFRAMES = /^@(?:-webkit-)?keyframes\b/

type Context = 'rules' | 'style' | 'keyframes'

/** The index of the `}` closing the `{` at `open`, comments and strings skipped. */
function closing(css: string, open: number): number {
  let depth = 0
  for (let i = open; i < css.length; i++) {
    const c = css[i]
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? css.length : end + 1
    } else if (c === '"' || c === "'") {
      const end = css.indexOf(c, i + 1)
      i = end === -1 ? css.length : end
    } else if (c === '{') depth++
    else if (c === '}' && --depth === 0) return i
  }
  return css.length
}

function walk(css: string, context: Context): string {
  let out = ''
  let start = 0
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? css.length : end + 1
    } else if (c === '"' || c === "'") {
      const end = css.indexOf(c, i + 1)
      i = end === -1 ? css.length : end
    } else if (c === '{') {
      const end = closing(css, i)
      out += block(css.slice(start, i), css.slice(i + 1, end), context)
      i = end
      start = end + 1
    } else if (c === ';') {
      out += statement(css.slice(start, i + 1), context)
      start = i + 1
    }
  }
  return out + statement(css.slice(start), context)
}

const stripComments = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, '')

function block(rawPrelude: string, body: string, context: Context): string {
  const text = stripComments(rawPrelude)
  return (/^\s*/.exec(text)?.[0] ?? '') + rule(text.trim(), body, context)
}

function rule(prelude: string, body: string, context: Context): string {
  if (OPAQUE.test(prelude)) return `${prelude}{${body}}`
  if (KEYFRAMES.test(prelude)) return `${prelude}{${walk(body, 'keyframes')}}`
  const inner = context === 'rules' ? 'rules' : 'style'
  if (prelude.startsWith('@media')) {
    const query = containerQuery(prelude.slice('@media'.length))
    return `${query === undefined ? prelude : `@container pinup ${query}`}{${walk(body, inner)}}`
  }
  if (prelude.startsWith('@')) return `${prelude}{${walk(body, inner)}}`
  // A keyframe (`from`, `50%`) or a rule nested in another: relative already, left as written.
  const selector = context === 'rules' ? scopeSelectors(prelude) : prelude
  return `${selector}{${walk(body, 'style')}}`
}

function statement(text: string, context: Context): string {
  if (context === 'rules' || text.trim().startsWith('@')) return text
  const colon = text.indexOf(':')
  if (colon === -1) return text
  return text.slice(0, colon + 1) + units(text.slice(colon + 1))
}

/** `(min-width: 760px)` and the like, alone or joined by `and`; anything else stays a media query. */
export function containerQuery(media: string): string | undefined {
  const query = media
    .trim()
    .replace(/^(?:only\s+)?(?:screen|all)\s+and\s+/i, '')
    .trim()
  if (query === '' || query.includes(',')) return undefined
  const features = query.match(/\([^()]*\)/g) ?? []
  const rest = query.replace(/\([^()]*\)/g, '').trim()
  if (features.length === 0 || !/^(?:and\s*)*$/i.test(rest.replace(/\s+/g, ' ').trim())) {
    return undefined
  }
  const width = (feature: string) =>
    /^\(\s*(?:min-|max-)?width\s*:/i.test(feature) ||
    (/\bwidth\b/i.test(feature) && /[<>=]/.test(feature) && !feature.includes(':'))
  return features.every(width) ? query : undefined
}

/** vw-style units to container units; vh-style to the artboard's device height. */
export function units(value: string): string {
  return value.replace(
    /(^|[^\w.#-])(-?(?:\d+\.?\d*|\.\d+))(?:s|l|d)?(vw|vi|vmin|vmax|vh|vb)\b/g,
    (_, before: string, n: string, unit: string) => {
      if (unit === 'vh' || unit === 'vb') {
        return `${before}${n === '100' ? 'var(--pinup-vh)' : `calc(var(--pinup-vh) * ${n} / 100)`}`
      }
      return `${before}${n}${unit === 'vw' ? 'cqw' : unit === 'vi' ? 'cqi' : `cq${unit.slice(1)}`}`
    },
  )
}

/** Top-level commas only: `:is(a, b)` and `[x=","]` stay whole. */
function splitList(list: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < list.length; i++) {
    const c = list[i]
    if (c === '"' || c === "'") {
      const end = list.indexOf(c, i + 1)
      i = end === -1 ? list.length : end
    } else if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    else if (c === ',' && depth === 0) {
      out.push(list.slice(start, i))
      start = i + 1
    }
  }
  out.push(list.slice(start))
  return out.map((s) => s.trim()).filter((s) => s !== '')
}

const COMPOUND_TAIL = String.raw`((?:\[[^\]]*\]|[.#][\w-]+|::?[\w-]+(?:\([^()]*\))?)*)`

/** `html`, `body` and `:root` -> the artboard root; `html > body` and the like collapse into one. */
function rootsOf(selector: string): string {
  let s = selector
    .replace(/(^|[\s>+~(,])(?:html|body)(?=$|[\s>+~.#[:,)])/g, `$1${MARK}`)
    .replace(/:root(?![\w-])/g, MARK)
  const pair = new RegExp(`${MARK}${COMPOUND_TAIL}(\\)*)\\s*>?\\s*${MARK}`)
  while (pair.test(s)) s = s.replace(pair, `${MARK}$1$2`)
  // The root's children sit in the content wrapper (display: contents).
  s = s.replace(new RegExp(`${MARK}${COMPOUND_TAIL}(\\)*)\\s*>`, 'g'), `${MARK}$1$2 > ${CONTENT} >`)
  return s
}

/** The same selector, also matching the artboard root itself: `[data-mode="dark"]` is set there. */
function onRoot(selector: string): string | undefined {
  const type = /^([a-zA-Z][\w-]*|\*)/.exec(selector)?.[0]
  // A root is a div: `h1 ...` and `a ...` can never start on it.
  if (type !== undefined && type !== '*' && type !== 'div') return undefined
  return type === undefined ? `${ROOT}${selector}` : `${type}${ROOT}${selector.slice(type.length)}`
}

export function scopeSelectors(list: string): string {
  const out: string[] = []
  for (const selector of splitList(list)) {
    if (selector.includes(':scope') || selector.startsWith('&')) {
      out.push(selector)
      continue
    }
    const rooted = rootsOf(selector)
    if (rooted.includes(MARK)) {
      out.push(rooted.replaceAll(MARK, ROOT))
      continue
    }
    out.push(`${ROOT} ${selector}`)
    const self = onRoot(selector)
    if (self !== undefined) out.push(self)
  }
  return out.join(', ')
}

/** A whole stylesheet, adapted for the canvas. Idempotent, and empty sheets stay empty. */
export function adaptCss(css: string): string {
  if (css.trim() === '' || css.startsWith(ADAPTED)) return css
  return `${ADAPTED}\n${walk(css, 'rules')}`
}

export const ADAPTED = '/* adapted for the pinup canvas */'
