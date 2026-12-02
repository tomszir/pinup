import { describe, expect, it } from 'vitest'
import { defineBoard } from './index.ts'

const Hero = () => null

describe('defineBoard (Astro)', () => {
  it('names the component once: an artboard per device, with the shared props', () => {
    const props = ({ locale }: { locale: string | undefined }) => ({ locale })
    const board = defineBoard({ title: 'Hero', component: Hero, props })
    expect(board.artboards).toEqual([
      { id: 'desktop', title: 'Desktop', device: 'desktop', component: Hero, props },
      { id: 'mobile', title: 'Mobile', device: 'mobile', component: Hero, props },
    ])
  })

  it('lets an artboard override the shared props', () => {
    const board = defineBoard({
      title: 'Button',
      component: Hero,
      slot: 'Go',
      artboards: [{ id: 'quiet', props: { variant: 'quiet' } }],
    })
    expect(board.artboards[0]).toMatchObject({
      component: Hero,
      slot: 'Go',
      props: { variant: 'quiet' },
    })
  })
})
