// Reads a DTCG tokens.json: every token flattened to a dotted path, themes split out, aliases
// followed. A global token `space.4` keeps its path; `theme.<id>.color.ink` becomes `color.ink`
// inside theme <id>.
export interface Token {
  path: string
  type: string
  value: unknown
  description?: string
  extensions?: Record<string, unknown>
}

export type Group = { [key: string]: unknown }
export const isGroup = (value: unknown): value is Group =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Every token in a DTCG tree, `$type` inherited from enclosing groups. */
export function flatten(tree: Group, prefix: string[] = [], inherited?: string): Token[] {
  const type = typeof tree['$type'] === 'string' ? tree['$type'] : inherited
  if ('$value' in tree) {
    if (type === undefined) throw new Error(`${prefix.join('.')} has no $type`)
    const token: Token = { path: prefix.join('.'), type, value: tree['$value'] }
    if (typeof tree['$description'] === 'string') token.description = tree['$description']
    if (isGroup(tree['$extensions'])) token.extensions = tree['$extensions']
    return [token]
  }
  return Object.entries(tree).flatMap(([key, child]) =>
    key.startsWith('$') || !isGroup(child) ? [] : flatten(child, [...prefix, key], type),
  )
}

export interface Tokens {
  global: Token[]
  /** Theme id -> its tokens, with `theme.<id>.` already dropped from each path. */
  themes: Record<string, Token[]>
}

export function parse(tree: Group): Tokens {
  const all = flatten(tree)
  const themes: Record<string, Token[]> = {}
  const global: Token[] = []
  for (const token of all) {
    const parts = token.path.split('.')
    if (parts[0] === 'theme' && parts[1] !== undefined) {
      const id = parts[1]
      themes[id] = [...(themes[id] ?? []), { ...token, path: parts.slice(2).join('.') }]
    } else global.push(token)
  }
  return { global, themes }
}

/** `{color.ink}`: a reference to another token. */
export const ALIAS = /^\{([^}]+)\}$/

/** The tokens one theme sees: globals, overridden by the theme's own. */
export function scope(tokens: Tokens, theme?: string): Map<string, Token> {
  const map = new Map(tokens.global.map((t) => [t.path, t]))
  for (const token of theme === undefined ? [] : (tokens.themes[theme] ?? []))
    map.set(token.path, token)
  return map
}

/** Follows `{path}` aliases inside a theme's scope. */
export function resolveValue(
  path: string,
  scoped: Map<string, Token>,
  seen = new Set<string>(),
): unknown {
  const token = scoped.get(path)
  if (token === undefined) throw new Error(`unknown token ${path}`)
  const target = typeof token.value === 'string' ? ALIAS.exec(token.value)?.[1] : undefined
  if (target === undefined) return token.value
  if (seen.has(target)) throw new Error(`alias cycle at ${target}`)
  seen.add(target)
  return resolveValue(target, scoped, seen)
}
