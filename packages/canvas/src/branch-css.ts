// Two versions of one stylesheet in one page, kept apart with `@scope`. A branch's copy applies only
// inside that branch's artboards; the project's copy of the same file applies everywhere but there.
// Only files the branch changed are rewritten: unchanged CSS is shared, as it should be.
//
// Known limits, fine for a prototype: @keyframes and @font-face stay global (hoisted out of the
// scope, so a renamed animation could clash), and scoped rules win ties against unscoped ones at
// equal specificity (scope proximity), which can reorder a cascade that relied on source order.

/** The attribute a branch's artboard roots carry. */
export const BRANCH_ATTRIBUTE = 'data-pinup-branch'

const GLOBAL = /^@(?:import|charset|layer\s+[^{;]+;|namespace)/
const HOISTED = /^@(?:keyframes|-webkit-keyframes|font-face|property)\b/

/** Top-level statements, split by brace depth, comments and strings respected. */
function statements(css: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (c === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2)
      i = end === -1 ? css.length : end + 1
      continue
    }
    if (c === '"' || c === "'") {
      const end = css.indexOf(c, i + 1)
      i = end === -1 ? css.length : end
      continue
    }
    if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) {
        out.push(css.slice(start, i + 1))
        start = i + 1
      }
    } else if (c === ';' && depth === 0) {
      out.push(css.slice(start, i + 1))
      start = i + 1
    }
  }
  const rest = css.slice(start)
  if (rest.trim() !== '') out.push(rest)
  return out
}

function wrap(css: string, prelude: string, rewrite: (rule: string) => string): string {
  const head: string[] = []
  const body: string[] = []
  for (const statement of statements(css)) {
    const trimmed = statement.replace(/^(\s|\/\*[\s\S]*?\*\/)+/, '')
    if (GLOBAL.test(trimmed) || HOISTED.test(trimmed)) head.push(statement.trim())
    else body.push(rewrite(statement))
  }
  return `${head.join('\n')}\n@scope ${prelude} {\n${body.join('')}\n}\n`
}

const selector = (id: string) => `[${BRANCH_ATTRIBUTE}="${id.replace(/"/g, '')}"]`

/** A branch's copy: only inside its artboards. `:root` there means the artboard root. */
export function scopeToBranch(css: string, id: string): string {
  return wrap(css, `(${selector(id)})`, (rule) => rule.replace(/:root\b/g, ':scope'))
}

/** The project's copy of a file branches changed: everywhere but inside those branches. */
export function scopeAwayFrom(css: string, ids: string[]): string {
  return wrap(css, `(:root) to (${ids.map(selector).join(', ')})`, (rule) => rule)
}
