import { defineBoard } from '@zvirb/pinup-astro'
import Hero from './Hero.astro'

const props = {
  title: 'Software that ships',
  lead: 'A small studio building calm, fast websites and apps.',
}

export default defineBoard({ title: 'Hero', group: 'Sections', component: Hero, props })
