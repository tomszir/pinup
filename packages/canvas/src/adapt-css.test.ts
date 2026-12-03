import { describe, expect, it } from 'vitest'
import { ADAPTED, adaptCss, containerQuery, scopeSelectors, units } from './adapt-css.ts'

const R = ':where([data-pinup-root])'
const adapt = (css: string) => adaptCss(css).slice(ADAPTED.length + 1)

describe('selectors', () => {
  it('keeps rules inside artboards, and lets them match the root', () => {
    expect(scopeSelectors('.card, [data-mode="dark"]')).toBe(
      `${R} .card, ${R}.card, ${R} [data-mode="dark"], ${R}[data-mode="dark"]`,
    )
  })

  it('never puts an h1 rule on the root, which is a div', () => {
    expect(scopeSelectors('h1, *')).toBe(`${R} h1, ${R} *, *${R}`)
  })

  it('reads html, body and :root as the artboard root', () => {
    expect(scopeSelectors('body')).toBe(R)
    expect(scopeSelectors(':root')).toBe(R)
    expect(scopeSelectors('html.dark .x')).toBe(`${R}.dark .x`)
    expect(scopeSelectors('html body p')).toBe(`${R} p`)
    expect(scopeSelectors(':where(html[data-direction]) > body')).toBe(
      `:where(${R}[data-direction])`,
    )
  })

  it("maps the root's children through the content wrapper", () => {
    expect(scopeSelectors('body > main')).toBe(`${R} > [data-pinup-content] > main`)
  })

  it('leaves attribute values and :is() lists alone', () => {
    expect(scopeSelectors('[data-x="html, body"]')).toBe(
      `${R} [data-x="html, body"], ${R}[data-x="html, body"]`,
    )
  })
})

describe('media queries', () => {
  it('turns width queries into artboard container queries', () => {
    expect(containerQuery(' (min-width: 760px)')).toBe('(min-width: 760px)')
    expect(containerQuery('screen and (min-width: 760px) and (max-width: 1000px)')).toBe(
      '(min-width: 760px) and (max-width: 1000px)',
    )
    expect(containerQuery('(width >= 40rem)')).toBe('(width >= 40rem)')
  })

  it('leaves the rest as media queries', () => {
    expect(containerQuery('(prefers-reduced-motion: reduce)')).toBeUndefined()
    expect(containerQuery('(min-width: 760px) and (hover: hover)')).toBeUndefined()
    expect(containerQuery('print')).toBeUndefined()
    expect(containerQuery('(min-width: 1px), (max-width: 2px)')).toBeUndefined()
  })
})

describe('units', () => {
  it('maps window units to the artboard', () => {
    expect(units(' clamp(2.5rem, 1.6rem + 3.6vw, 4.75rem)')).toBe(
      ' clamp(2.5rem, 1.6rem + 3.6cqw, 4.75rem)',
    )
    expect(units(' 100svh')).toBe(' var(--pinup-vh)')
    expect(units(' calc(50dvh - 1rem)')).toBe(' calc(calc(var(--pinup-vh) * 50 / 100) - 1rem)')
    expect(units(' 10vmin')).toBe(' 10cqmin')
  })
})

describe('adaptCss', () => {
  it('adapts a stylesheet, nested rules and all', () => {
    const css = [
      ':root { --gutter: 2vw; }',
      'body { margin: 0; min-height: 100vh; }',
      '@media (min-width: 900px) { .nav { display: flex; } }',
      '@media (prefers-reduced-motion: reduce) { * { animation: none; } }',
      '.card { padding: 1rem; &:hover { color: red; } }',
      '@keyframes spin { from { rotate: 0deg; } to { rotate: 360deg; } }',
      '@font-face { font-family: X; src: url(x.woff2); }',
    ].join('\n')
    expect(adapt(css).split('\n')).toEqual([
      `${R}{ --gutter: 2cqw; }`,
      `${R}{ margin: 0; min-height: var(--pinup-vh); }`,
      `@container pinup (min-width: 900px){ ${R} .nav, ${R}.nav{ display: flex; } }`,
      `@media (prefers-reduced-motion: reduce){ ${R} *, *${R}{ animation: none; } }`,
      `${R} .card, ${R}.card{ padding: 1rem; &:hover{ color: red; } }`,
      '@keyframes spin{ from{ rotate: 0deg; } to{ rotate: 360deg; } }',
      '@font-face{ font-family: X; src: url(x.woff2); }',
    ])
  })

  it('is idempotent', () => {
    const once = adaptCss('.a { width: 10vw }')
    expect(adaptCss(once)).toBe(once)
  })

  it('leaves empty stylesheets untouched so CSSOM insertRule sheets are never wiped', () => {
    expect(adaptCss('')).toBe('')
    expect(adaptCss('   \n  ')).toBe('   \n  ')
  })
})
