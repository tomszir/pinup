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

interface Colour {
  name: string
  value: string
  spec: RoleSpec
}

const ROLES: Role[] = ['surface', 'fill', 'text', 'edge', 'decor', 'on']

/** The role of a colour: the contract's, or `$extensions.pinup.role` (+ `pair`) for added ones. */
function roleOf(token: Token, name: string): RoleSpec | string {
  const known = COLOR_ROLES[name]
  if (known !== undefined) return known
  const ext = token.extensions?.['pinup']
  const role = isGroup(ext) ? ext['role'] : undefined
  if (typeof role !== 'string' || !ROLES.includes(role as Role)) {
    return `color.${name} has no role: add "$extensions": { "pinup": { "role": "text" } } (one of ${ROLES.join(', ')})`
  }
  const pair = isGroup(ext) && typeof ext['pair'] === 'string' ? ext['pair'] : undefined
  const over =
    isGroup(ext) && Array.isArray(ext['over'])
      ? ext['over'].map(String)
      : role === 'surface'
        ? ['surface']
        : undefined
  if ((role === 'fill' || role === 'on') && pair === undefined) {
    return `color.${name} is a ${role}: say which colour it pairs with in $extensions.pinup.pair`
  }
  return {
    role: role as Role,
    ...(pair ? { pair } : {}),
    ...(over ? { over } : {}),
    description: token.description ?? '',
  }
}

/** Every colour pairing that can put text or an edge on a background, checked in every theme. */
export function validate(tokens: Tokens): TokenProblem[] {
  const problems: TokenProblem[] = []
  const themeIds = Object.keys(tokens.themes)
  const globals = scope(tokens)

  for (const [scale, steps] of Object.entries(SCALES)) {
    for (const step of steps) {
      if (!globals.has(`${scale}.${step}`)) problems.push({ message: `missing ${scale}.${step}` })
    }
  }
  for (const role of TYPE_ROLES) {
    for (const part of TYPE_PARTS) {
      if (!globals.has(`type.${role}.${part}`))
        problems.push({ message: `missing type.${role}.${part}` })
    }
    const px = (part: string) => {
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

  for (const theme of themeIds.length === 0 ? [undefined] : themeIds) {
    const where = theme ? { theme } : {}
    const scoped = scope(tokens, theme)
    const colours: Colour[] = []
    for (const [path, token] of scoped) {
      if (!path.startsWith('color.') || token.type !== 'color') continue
      const name = path.slice('color.'.length)
      const spec = roleOf(token, name)
      if (typeof spec === 'string') {
        problems.push({ ...where, message: spec })
        continue
      }
      colours.push({ name, value: String(resolveValue(path, scoped)), spec })
    }
    for (const role of Object.keys(COLOR_ROLES)) {
      if (!colours.some((c) => c.name === role))
        problems.push({ ...where, message: `missing color.${role}` })
    }
    const page = colours.find((c) => c.name === 'bg')?.value ?? '#ffffff'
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
          message: `color.${fg.name} on color.${bg.name}: ${value.toFixed(2)}:1, needs ${min}:1 for ${why} (${fg.value} on ${bg.value})`,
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
    const surfaces = of('surface')
    for (const bg of surfaces) {
      for (const fg of of('text')) check(fg, bg, MIN_TEXT, 'text')
      for (const fg of of('edge')) check(fg, bg, MIN_EDGE, 'a control edge')
      for (const fill of of('fill'))
        check(fill, bg, MIN_EDGE, 'a filled control against its background')
    }
    for (const fill of of('fill')) {
      const on = colours.find((c) => c.name === fill.spec.pair)
      if (on === undefined)
        problems.push({
          ...where,
          message: `color.${fill.name} pairs with color.${fill.spec.pair}, which is missing`,
        })
      else check(on, fill, MIN_TEXT, 'text on a fill')
    }
    // Background on background: a surface must stand out from what it is placed on.
    for (const a of surfaces) {
      for (const name of a.spec.over ?? []) {
        const b = surfaces.find((c) => c.name === name)
        if (b === undefined) {
          problems.push({
            ...where,
            message: `color.${a.name} sits over color.${name}, which is not a surface`,
          })
          continue
        }
        try {
          const value = contrast(a.value, b.value, page)
          if (value + 1e-9 < MIN_SURFACE_STEP) {
            problems.push({
              ...where,
              message: `color.${a.name} over color.${b.name} is ${value.toFixed(3)}:1; it disappears into it (needs ${MIN_SURFACE_STEP}:1)`,
            })
          }
        } catch {}
      }
    }
  }
  return problems
}
