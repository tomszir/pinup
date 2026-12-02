import { defineConfig } from '@zvirb/pinup-core'
import solid from 'vite-plugin-solid'

export default defineConfig({
  name: 'Solid example',
  boundary: { ui: ['packages/ui/src'], forbid: ['@solidjs/router'] },
  setup: ['packages/ui/src/styles.css'],
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
  ],
  vite: { plugins: [solid()] },
})
