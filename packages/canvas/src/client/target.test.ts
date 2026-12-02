import { describe, expect, it } from 'vitest'
import { tooSmall } from './target.ts'

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

describe('tooSmall', () => {
  it('passes targets of 24×24 and up, wherever they are', () => {
    expect(tooSmall([box(0, 0, 24, 24), box(24, 0, 40, 24)])).toEqual([false, false])
  })

  it('passes a small target with room around it (the spacing exception)', () => {
    expect(tooSmall([box(0, 0, 120, 20), box(0, 60, 120, 20)])).toEqual([false, false])
  })

  it('fails small targets whose circles overlap', () => {
    expect(tooSmall([box(0, 0, 16, 16), box(18, 0, 16, 16)])).toEqual([true, true])
  })

  it('fails a small target whose circle reaches a large one', () => {
    expect(tooSmall([box(0, 0, 16, 16), box(18, 0, 44, 44)])).toEqual([true, false])
  })

  it('passes 24px measured zoomed out as 23.99', () => {
    expect(tooSmall([box(0, 0, 248, 23.99), box(0, 23.99, 248, 23.99)])).toEqual([false, false])
  })

  it('passes a lone small target', () => {
    expect(tooSmall([box(0, 0, 10, 10)])).toEqual([false])
  })
})
