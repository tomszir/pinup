import { describe, expect, it } from 'vitest'
import { logoImport } from './vite.ts'

describe('logoImport', () => {
  it('imports a file from the project root as a URL', () => {
    expect(logoImport('design/logo.svg', '/work/app')).toBe('/work/app/design/logo.svg?url')
  })

  it('leaves URLs, and no logo, alone', () => {
    expect(logoImport('https://example.com/logo.svg', '/work/app')).toBeUndefined()
    expect(logoImport('data:image/svg+xml,<svg/>', '/work/app')).toBeUndefined()
    expect(logoImport(undefined, '/work/app')).toBeUndefined()
  })
})
