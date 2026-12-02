import { defineBoard } from '@zvirb/pinup-astro'
import Button from './Button.astro'

export default defineBoard({
  title: 'Button',
  group: 'Components',
  artboards: [
    { id: 'primary', title: 'Primary', width: 320, component: Button, slot: 'Book a call' },
    {
      id: 'quiet',
      title: 'Quiet',
      width: 320,
      component: Button,
      props: { variant: 'quiet' },
      slot: 'Our work',
    },
  ],
})
