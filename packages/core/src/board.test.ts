import { describe, expect, it } from 'vitest'
import { defineBoardFor, type Renderer } from './board.ts'

const renderer: Renderer<string> = { name: 'test', mount: () => () => {} }
const defineBoard = defineBoardFor(renderer)

describe('defineBoard', () => {
  it('shares one render across desktop and mobile by default', () => {
    const board = defineBoard({ title: 'Hero', render: () => 'hero' })
    expect(board.artboards.map(({ id, title, device }) => ({ id, title, device }))).toEqual([
      { id: 'desktop', title: 'Desktop', device: 'desktop' },
      { id: 'mobile', title: 'Mobile', device: 'mobile' },
    ])
    expect(board.artboards[1]?.render({} as never)).toBe('hero')
  })

  it('takes devices, and artboards that fall back to the board render', () => {
    expect(
      defineBoard({ title: 'A', devices: ['tablet'], render: () => '' }).artboards[0]?.id,
    ).toBe('tablet')
    const board = defineBoard({
      title: 'B',
      render: () => 'shared',
      artboards: [
        { id: 'one', width: 320 },
        { id: 'two', render: () => 'own' },
      ],
    })
    expect(board.artboards.map((a) => a.render({} as never))).toEqual(['shared', 'own'])
  })

  it('says which artboard has nothing to render', () => {
    expect(() => defineBoard({ title: 'C', artboards: [{ id: 'x' }] })).toThrow(/"x" of board "C"/)
  })
})
