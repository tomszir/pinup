// Checks a tokens.json against the contract (./contract.ts): every role present, every type role
// readable, and every pairing that can put text or an edge on a background, in every theme.
import {
  COLOR_ROLES,
  LINE_RATIO,
  MIN_EDGE,
  MIN_FONT_PX,
  MIN_SURFACE_STEP,
  MIN_TEXT,
  type Role,
  type RoleSpec,
  SCALES,
  TYPE_PARTS,
  TYPE_ROLES,
} from './contract.ts'
import { contrast } from './contrast.ts'
import { isGroup, resolveValue, scope, type Token, type Tokens } from './parse.ts'

export interface TokenProblem {
  theme?: string
  message: string
  /** A pairing that fails contrast, as data, so the canvas can show it rather than say it. */
  pair?: ContrastPair
}

export interface ContrastPair {
  fg: { name: string; value: string }
  bg: { name: string; value: string }
  ratio: number
  min: number
  /** What the pairing is for: "text", "a control edge"… */
  use: string
}

export type RoleInput =
  | Role
  | {
      role: Role
      pair?: string | undefined
      over?: string[] | undefined
      description?: string | undefined
    }

export interface ValidateOptions {
  /** `'pinup'` (default) requires Pinup's scales, type roles and colour names; `'custom'` checks any DTCG set. */
  contract?: 'pinup' | 'custom' | undefined
  /** Role mapping by colour name (`ink`, `background`) or full token path (`color.brand`). */
  roles?: Record<string, RoleInput> | undefined
}

interface Colour {
  name: string
  label: string
  value: string
  spec: RoleSpec
}

const ROLES: Role[] = ['surface', 'fill', 'text', 'edge', 'decor', 'on']

function fromInput(
  input: RoleInput,
  label: string,
  fallbackDescription: string,
): RoleSpec | string {
  const obj = typeof input === 'string' ? { role: input } : input
  if (!ROLES.includes(obj.role)) {
    return `${label} has unknown role "${String(obj.role)}" (one of ${ROLES.join(', ')})`
  }
  if ((obj.role === 'fill' || obj.role === 'on') && obj.pair === undefined) {
    return `${label} is a ${obj.role}: say which colour it pairs with in \`pair\``
  }
  return {
    role: obj.role,
    ...(obj.pair ? { pair: obj.pair } : {}),
    ...(obj.over ? { over: obj.over } : {}),
    description: obj.description ?? fallbackDescription,
  }
}

/** The role of a colour: mapped in config, the contract's, or `$extensions.pinup.role`. */
function roleOf(
  token: Token,
  name: string,
  label: string,
  options: ValidateOptions,
): RoleSpec | string {
  const mapped = options.roles?.[name] ?? options.roles?.[token.path]
  if (mapped !== undefined) return fromInput(mapped, label, token.description ?? '')
  if (options.contract !== 'custom') {
    const known = COLOR_ROLES[name]
    if (known !== undefined) return known
  }
  const ext = token.extensions?.['pinup']
  const role = isGroup(ext) ? ext['role'] : undefined
  if (typeof role !== 'string' || !ROLES.includes(role as Role)) {
    return `${label} has no role: add "$extensions": { "pinup": { "role": "text" } } (one of ${ROLES.join(', ')})`
  }
  const pair = isGroup(ext) && typeof ext['pair'] === 'string' ? ext['pair'] : undefined
  const over =
    isGroup(ext) && Array.isArray(ext['over'])
      ? ext['over'].map(String)
      : role === 'surface' && options.contract !== 'custom'
        ? ['surface']
        : undefined
  if ((role === 'fill' || role === 'on') && pair === undefined) {
    return `${label} is a ${role}: say which colour it pairs with in $extensions.pinup.pair`
  }
  return {
    role: role as Role,
    ...(pair ? { pair } : {}),
    ...(over ? { over } : {}),
    description: token.description ?? '',
  }
}

const FONT_SIZE_PATH = /^(?:type\.[^.]+\.size|font[-.]?size\..+|font\.size\..+)$/i

/** Every colour pairing that can put text or an edge on a background, checked in every theme. */
export function validate(tokens: Tokens, options: ValidateOptions = {}): TokenProblem[] {
  const problems: TokenProblem[] = []
  const custom = options.contract === 'custom'
  const themeIds = Object.keys(tokens.themes)
  const globals = scope(tokens)

  if (!custom) {
    for (const [scale, steps] of Object.entries(SCALES)) {
      for (const step of steps) {
        if (!globals.has(`${scale}.${step}`)) problems.push({ message: `missing ${scale}.${step}` })
      }
    }
  }

  const typeRoles = custom
    ? [
        ...new Set(
          [...globals.keys()]
            .map((p) => /^type\.([^.]+)\.(?:size|line)$/.exec(p)?.[1])
            .filter((r): r is string => r !== undefined),
        ),
      ]
    : [...TYPE_ROLES]

  for (const role of typeRoles) {
    if (!custom) {
      for (const part of TYPE_PARTS) {
        if (!globals.has(`type.${role}.${part}`))
          problems.push({ message: `missing type.${role}.${part}` })
      }
    }
    const px = (part: string) => {
      if (!globals.has(`type.${role}.${part}`)) return Number.NaN
      try {
        return Number.parseFloat(String(resolveValue(`type.${role}.${part}`, globals)))
      } catch {
        return Number.NaN
      }
    }
    const size = px('size')
    const line = px('line')
    if (size < MIN_FONT_PX)
      problems.push({
        message: `type.${role}.size is ${size}px; nothing goes below ${MIN_FONT_PX}px`,
      })
    if (line / size < LINE_RATIO.min) {
      problems.push({
        message: `type.${role}.line is ${(line / size).toFixed(2)}× its size; lines collide below ${LINE_RATIO.min}×`,
      })
    }
    if (role === 'body' && (line / size < LINE_RATIO.bodyMin || line / size > LINE_RATIO.bodyMax)) {
      problems.push({
        message: `type.body.line is ${(line / size).toFixed(2)}× its size; reading text wants ${LINE_RATIO.bodyMin}–${LINE_RATIO.bodyMax}×`,
      })
    }
  }

  if (custom) {
    for (const [path, token] of globals) {
      if (token.type !== 'dimension' || /^type\.[^.]+\.size$/.test(path)) continue
      if (!FONT_SIZE_PATH.test(path)) continue
      try {
        const size = Number.parseFloat(String(resolveValue(path, globals)))
        if (size < MIN_FONT_PX) {
          problems.push({ message: `${path} is ${size}px; nothing goes below ${MIN_FONT_PX}px` })
        }
      } catch {}
    }
  }

  for (const theme of themeIds.length === 0 ? [undefined] : themeIds) {
    const where = theme ? { theme } : {}
    const scoped = scope(tokens, theme)
    const colours: Colour[] = []
    for (const [path, token] of scoped) {
      if (token.type !== 'color') continue
      if (!custom && !path.startsWith('color.')) continue
      const name = path.startsWith('color.') ? path.slice('color.'.length) : path
      const label = path.startsWith('color.') ? path : `color.${name}`
      const spec = roleOf(token, name, label, options)
      if (typeof spec === 'string') {
        problems.push({ ...where, message: spec })
        continue
      }
      colours.push({ name, label, value: String(resolveValue(path, scoped)), spec })
    }
    if (!custom) {
      for (const role of Object.keys(COLOR_ROLES)) {
        if (!colours.some((c) => c.name === role))
          problems.push({ ...where, message: `missing color.${role}` })
      }
    }
    const surfaces = colours.filter((c) => c.spec.role === 'surface')
    const page =
      colours.find((c) => c.name === 'bg' || c.name === 'background')?.value ??
      surfaces[0]?.value ??
      '#ffffff'
    const of = (role: Role) => colours.filter((c) => c.spec.role === role)
    const check = (fg: Colour, bg: Colour, min: number, why: string) => {
      let value: number
      try {
        value = contrast(fg.value, bg.value, page)
      } catch (error) {
        problems.push({ ...where, message: (error as Error).message })
        return
      }
      if (value + 1e-9 < min) {
        problems.push({
          ...where,
          message: `${fg.label} on ${bg.label}: ${value.toFixed(2)}:1, needs ${min}:1 for ${why} (${fg.value} on ${bg.value})`,
          pair: {
            fg: { name: fg.name, value: fg.value },
            bg: { name: bg.name, value: bg.value },
            ratio: Math.floor(value * 100) / 100,
            min,
            use: why,
          },
        })
      }
    }
    for (const bg of surfaces) {
      for (const fg of of('text')) check(fg, bg, MIN_TEXT, 'text')
      for (const fg of of('edge')) check(fg, bg, MIN_EDGE, 'a control edge')
      for (const fill of of('fill'))
        check(fill, bg, MIN_EDGE, 'a filled control against its background')
    }
    for (const fill of of('fill')) {
      const on = colours.find((c) => c.name === fill.spec.pair || c.label === fill.spec.pair)
      if (on === undefined)
        problems.push({
          ...where,
          message: `${fill.label} pairs with color.${fill.spec.pair}, which is missing`,
        })
      else check(on, fill, MIN_TEXT, 'text on a fill')
    }
    // Background on background: a surface must stand out from what it is placed on.
    for (const a of surfaces) {
      for (const name of a.spec.over ?? []) {
        const b = surfaces.find((c) => c.name === name || c.label === name)
        if (b === undefined) {
          problems.push({
            ...where,
            message: `${a.label} sits over color.${name}, which is not a surface`,
          })
          continue
        }
        try {
          const value = contrast(a.value, b.value, page)
          if (value + 1e-9 < MIN_SURFACE_STEP) {
            problems.push({
              ...where,
              message: `${a.label} over ${b.label} is ${value.toFixed(3)}:1; it disappears into it (needs ${MIN_SURFACE_STEP}:1)`,
            })
          }
        } catch {}
      }
    }
  }
  return problems
}
