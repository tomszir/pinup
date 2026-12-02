import { pinup } from '@zvirb/pinup-astro'
import { defineConfig } from 'astro/config'

export default defineConfig({
  // Dev only: `astro build` ships the site and nothing of the canvas. pinup() finds
  // pinup.config.ts at the repo root.
  integrations: [pinup()],
  devToolbar: { enabled: false },
})
