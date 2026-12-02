// Tokens as CSS custom properties, and as a resolved JS module for React Native.
//
// Naming: a global token `space.4` is `--<prefix>-space-4`. A theme token `theme.<id>.color.ink`
// is set inside that theme's selector as `--<prefix>-color-ink`. Each type role also gets one
// `font` shorthand: `font: var(--<prefix>-font-body)`.
import { TYPE_PARTS, TYPE_ROLES } from './contract.ts'
import { ALIAS, resolveValue, scope, type Token, type Tokens } from './parse.ts'

export const cssName = (prefix: string, path: string) => `--${prefix}-${path.replaceAll('.', '-')}`

function cssValue(token: Token, prefix: string): string {
  const alias = typeof token.value === 'string' ? ALIAS.exec(token.value)?.[1] : undefined
  if (alias !== undefined) return `var(${cssName(prefix, alias)})`
  const { value, type } = token
  if (type === 'fontFamily' && Array.isArray(value)) {
    return value
      .map((name) =>
        /[\s\d]/.test(String(name)) && !/^ui-|^system-ui$/.test(String(name))
          ? `'${name}'`
          : String(name),
      )
      .join(', ')
  }
  if (type === 'cubicBezier' && Array.isArray(value)) return `cubic-bezier(${value.join(', ')})`
  if (type === 'shadow') {
    const layers = Array.isArray(value) ? value : [value]
    return layers
      .map((layer) => {
        const s = layer as Record<string, string>
        return `${s['inset'] ? 'inset ' : ''}${s['offsetX']} ${s['offsetY']} ${s['blur']} ${s['spread'] ?? '0'} ${s['color']}`
      })
      .join(', ')
  }
  return String(value)
}

export interface CssOptions {
  prefix: string
  /** Theme id -> the CSS selector its tokens go under, e.g. `[data-theme="dark"]`. */
  selectors: Record<string, string>
  header?: string
}

export function toCss(tokens: Tokens, options: CssOptions): string {
  const block = (selector: string, list: Token[]) =>
    `${selector} {\n${list.map((t) => `  ${cssName(options.prefix, t.path)}: ${cssValue(t, options.prefix)};`).join('\n')}\n}\n`
  const parts = [`/* ${options.header ?? 'Generated from tokens.json. Do not edit.'} */\n`]
  // Each type role also as one `font` shorthand: `font: var(--p-font-body)`.
  const globals = new Set(tokens.global.map((t) => t.path))
  const fonts = TYPE_ROLES.filter((role) =>
    TYPE_PARTS.every((part) => globals.has(`type.${role}.${part}`)),
  ).map((role) => {
    const v = (part: string) => `var(${cssName(options.prefix, `type.${role}.${part}`)})`
    const family = globals.has(`type.${role}.family`)
      ? v('family')
      : `var(${cssName(options.prefix, 'font.family.sans')})`
    return `  ${cssName(options.prefix, `font.${role}`)}: ${v('weight')} ${v('size')} / ${v('line')} ${family};`
  })
  parts.push(
    block(':root', tokens.global).replace(
      /\n}\n$/,
      fonts.length ? `\n${fonts.join('\n')}\n}\n` : '\n}\n',
    ),
  )
  for (const [id, list] of Object.entries(tokens.themes)) {
    const selector = options.selectors[id]
    if (selector === undefined)
      throw new Error(`tokens.json has theme "${id}" but pinup.config has no such theme`)
    parts.push(block(selector, list))
  }
  return parts.join('\n')
}

/** Resolved values per theme, for React Native (StyleSheet can't read CSS variables). */
export function toNative(tokens: Tokens): string {
  const ids = Object.keys(tokens.themes)
  const resolveAll = (theme?: string) => {
    const scoped = scope(tokens, theme)
    const out: Record<string, unknown> = {}
    for (const path of scoped.keys()) out[path] = resolveValue(path, scoped)
    return out
  }
  const themes = Object.fromEntries(
    (ids.length === 0 ? ['default'] : ids).map((id) => [
      id,
      resolveAll(id === 'default' ? undefined : id),
    ]),
  )
  return `// Generated from tokens.json. Do not edit.\nexport const tokens = ${JSON.stringify(themes, null, 2)} as const\n`
}
