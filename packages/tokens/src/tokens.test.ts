import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { composite, contrast, parseHex } from './contrast.ts'
import { toCss } from './css.ts'
import { parse } from './parse.ts'
import { validate } from './validate.ts'

const read = (path: string) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as Record<string, unknown>
const starter = () => read('../starter/tokens.json')

/** The starter with one theme colour replaced. */
function withColour(theme: string, name: string, entry: unknown) {
  const tree = structuredClone(starter()) as {
    theme: Record<string, { color: Record<string, unknown> }>
  }
  const colours = tree.theme[theme]?.color
  if (colours === undefined) throw new Error(`no theme ${theme}`)
  colours[name] = entry
  return parse(tree)
}

describe('contrast', () => {
  it('is 21:1 for black on white and 1:1 for a colour on itself', () => {
    expect(contrast('#000', '#fff')).toBeCloseTo(21, 5)
    expect(contrast('#2f5bff', '#2f5bff')).toBeCloseTo(1, 5)
  })
  it('composites translucent colours onto what is under them', () => {
    expect(composite(parseHex('#00000080'), parseHex('#ffffff')).slice(0, 3)).toEqual([
      127, 127, 127,
    ])
    // Half-transparent black text on white reads like mid grey, not black.
    expect(contrast('#00000080', '#ffffff')).toBeLessThan(4.5)
  })
  it('refuses colours it cannot check', () => {
    expect(() => parseHex('oklch(0.5 0.1 200)')).toThrow(/not a #rgb/)
  })
})

describe('every shipped tokens.json meets the contract', () => {
  for (const path of [
    '../starter/tokens.json',
    '../../chrome/tokens.json',
    '../../../examples/react/design/tokens.json',
  ]) {
    it(path, () => expect(validate(parse(read(path)))).toEqual([]))
  }
})

describe('validate', () => {
  it('fails text that does not read on a surface', () => {
    const problems = validate(withColour('light', 'ink-3', { $value: '#a0a09a' }))
    expect(problems.map((p) => p.message).join('\n')).toMatch(
      /color\.ink-3 on color\.surface: .*needs 4\.5:1/,
    )
  })
  it('hands over a failing pairing as data, for the canvas to show', () => {
    const problems = validate(withColour('light', 'ink-3', { $value: '#a0a09a' }))
    const pair = problems.find((p) => p.pair?.bg.name === 'surface')?.pair
    expect(pair).toMatchObject({ fg: { name: 'ink-3', value: '#a0a09a' }, min: 4.5, use: 'text' })
    expect(pair?.ratio).toBeLessThan(4.5)
  })
  it('fails a surface that disappears into the one it sits on', () => {
    const problems = validate(withColour('dark', 'surface', { $value: '#141414' }))
    expect(problems.some((p) => p.theme === 'dark' && /disappears into it/.test(p.message))).toBe(
      true,
    )
  })
  it('checks text on a fill against its pair', () => {
    const problems = validate(withColour('light', 'accent', { $value: '#7aa0ff' }))
    expect(problems.some((p) => /color\.on-accent on color\.accent/.test(p.message))).toBe(true)
  })
  it('needs a role for every added colour', () => {
    const problems = validate(withColour('light', 'brand', { $value: '#ff00aa' }))
    expect(problems.some((p) => /color\.brand has no role/.test(p.message))).toBe(true)
  })
  it('checks an added colour by the role it declares', () => {
    const problems = validate(
      withColour('light', 'tag', { $value: '#c8c8c2', $extensions: { pinup: { role: 'text' } } }),
    )
    expect(problems.some((p) => /color\.tag on color\.bg/.test(p.message))).toBe(true)
  })
})

describe('toCss', () => {
  it('scopes theme colours to their selector and follows aliases with var()', () => {
    const css = toCss(parse(starter()), {
      prefix: 'ui',
      selectors: { light: '[data-theme="light"]', dark: '[data-theme="dark"]' },
    })
    expect(css).toMatch(/\[data-theme="dark"\] \{[^}]*--ui-color-ink: #/)
    expect(css).toContain(
      '--ui-font-body: var(--ui-type-body-weight) var(--ui-type-body-size) / var(--ui-type-body-line) var(--ui-font-family-sans);',
    )
  })
  it('refuses a theme the config does not have', () => {
    expect(() => toCss(parse(starter()), { prefix: 'ui', selectors: { light: ':root' } })).toThrow(
      /theme "dark"/,
    )
  })
})
