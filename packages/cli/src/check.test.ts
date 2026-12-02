import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { check, rawValues } from './check.ts'

let root = ''
const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}
const run = () =>
  check({
    root,
    path: join(root, 'pinup.config.ts'),
    config: {
      name: 'test',
      themes: [{ id: 'light', label: 'Light', attributes: {} }],
      boundary: { ui: ['packages/ui/src'], forbid: ['react-router*'], containerQueries: true },
    },
  })

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('pinup check', () => {
  it('passes clean UI', () => {
    root = mkdtempSync(join(tmpdir(), 'pinup-'))
    write(
      'packages/ui/src/button/button.tsx',
      'export const Button = () => <button data-ui="Button" />',
    )
    write('packages/ui/src/button/button.css', '@container (min-width: 600px) { .b { gap: 0 } }')
    write('packages/ui/src/button/button.pinup.tsx', "import { Button } from './button.tsx'")
    expect(run()).toEqual([])
  })

  it('catches every rule', () => {
    root = mkdtempSync(join(tmpdir(), 'pinup-'))
    write(
      'packages/ui/src/card/card.tsx',
      [
        "import { useNavigate } from 'react-router-dom'",
        "import { api } from '../../../../apps/web/src/api.ts'",
        "import type { User } from '@acme/web'",
        'export const Card = () => <div />',
      ].join('\n'),
    )
    write('packages/ui/src/card/card.css', '@media (max-width: 600px) { .c { gap: 0 } }')
    write('apps/web/src/home.pinup.tsx', '')
    const problems = run()
    expect(problems.map((p) => p.rule).sort()).toEqual([
      'boards',
      'boundary',
      'boundary',
      'boundary',
      'container',
      'data-ui',
    ])
    expect(problems.find((p) => p.rule === 'container')?.line).toBe(1)
  })
})

describe('data-ui', () => {
  it('takes a name handed to a shell, and exempt folders', () => {
    root = mkdtempSync(join(tmpdir(), 'pinup-'))
    write('packages/ui/src/team/Team.astro', '<Section ui="Team" title="Who builds it" />')
    write('packages/ui/src/hero/Hero.tsx', "export const Hero = () => <Section ui={'Hero'} />")
    write('packages/ui/src/container/Container.astro', '<div class="container"><slot /></div>')
    write('packages/ui/src/card/Card.astro', '<div class="card" title="Card"><slot /></div>')
    const problems = check({
      root,
      path: join(root, 'pinup.config.ts'),
      config: {
        name: 'test',
        themes: [{ id: 'light', label: 'Light', attributes: {} }],
        boundary: { ui: ['packages/ui/src'], dataUi: { exempt: ['container'] } },
      },
    })
    expect(problems.map((p) => p.file)).toEqual(['packages/ui/src/card/Card.astro'])
  })
})

describe('raw values', () => {
  it('flags literal colours and off-scale radii, not tokens, calc() or pinup-allow lines', () => {
    const css = [
      '.a { color: #fff; border-radius: 6px; }',
      '.b { background: rgb(0 0 0 / 0.1); }',
      '.c { color: var(--ui-color-ink); border-radius: var(--ui-radius-md); }',
      '.d { border-radius: calc(var(--ui-radius-lg) - var(--ui-space-1)); }',
      '.e { color: #ff00aa; } /* pinup-allow: the brand mark, fixed by the logo guidelines */',
      '/* #123456 in a comment is fine */',
    ].join('\n')
    expect(rawValues(css).map((r) => r.message.split(' ').slice(0, 2).join(' '))).toEqual([
      'Literal colour',
      'Literal colour',
      'Radius 6px:',
    ])
  })
})
