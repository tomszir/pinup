// Anchor selector helpers: CSS module hashes stripped, utility classes skipped so Tailwind and
// Shadcn elements give agents clean component paths instead of `div.flex`.
import { describe, expect, it } from 'vitest'
import { meaningfulClass, readable } from './anchor.ts'

describe('readable', () => {
  it('strips chrome and Vite CSS Modules hashes', () => {
    expect(readable('pc-thread__actions_x1y2z')).toBe('pc-thread__actions')
    expect(readable('_header_1a2b3c')).toBe('_header')
    expect(readable('post-card__meta')).toBe('post-card__meta')
  })
})

describe('meaningfulClass', () => {
  it('skips Tailwind and atomic utility classes to find a semantic class', () => {
    expect(
      meaningfulClass(['flex', 'items-center', 'gap-2', 'hover:bg-accent', 'card-header']),
    ).toBe('card-header')
    expect(meaningfulClass(['inline-flex', 'h-9', 'px-4', 'rounded-md', '[&_svg]:size-4'])).toBe(
      undefined,
    )
  })

  it('keeps BEM and CSS Modules names', () => {
    expect(meaningfulClass(['post-card__like', 'text-sm'])).toBe('post-card__like')
    expect(meaningfulClass(['pc-toolbar__brand_9k2m1'])).toBe('pc-toolbar__brand')
  })
})
