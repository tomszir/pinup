// Astro: the canvas runs inside `astro dev` (see apps/site/astro.config.ts), at /__pinup/.
import { defineConfig } from '@zvirb/pinup-core'

export default defineConfig({
  name: 'Astro example',
  boundary: { ui: ['packages/ui/src'] },
  // The site's global CSS, loaded once for every artboard.
  setup: ['packages/ui/src/styles.css'],
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
  ],
})
