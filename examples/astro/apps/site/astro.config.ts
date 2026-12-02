import { pinup } from '@zvirb/pinup-astro'
import { defineConfig } from 'astro/config'
import config from '../../pinup.config.ts'

export default defineConfig({
  // Dev only: `astro build` ships the site and nothing of the canvas.
  integrations: [pinup(config, { layout: './src/layouts/Artboard.astro' })],
  devToolbar: { enabled: false },
})
