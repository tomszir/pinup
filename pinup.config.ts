// Pinup, designed on Pinup: the canvas's own interface (packages/chrome) as boards, in the Quiet
// direction. packages/chrome/tokens.json is the single source of its colours, spacing, radii and
// type; the live canvas (packages/canvas) is built from these same components.
import { defineConfig } from '@zvirb/pinup-core'
import solid from 'vite-plugin-solid'
import { cssModules } from './packages/chrome/css-modules.ts'
import { writeTypes } from './packages/chrome/css-types.ts'

export default defineConfig({
  name: 'Pinup',
  boundary: { ui: ['packages/chrome/src'] },
  setup: ['packages/chrome/src/styles.css'],
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-pu-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-pu-theme': 'dark' } },
  ],
  tokens: {
    source: 'packages/chrome/tokens.json',
    css: 'packages/chrome/src/tokens.css',
    prefix: 'pu',
  },
  devices: { desktop: { width: 1440, height: 900 } },
  // The canvas agent: open comments go to it one at a time, and it answers on the thread. Which
  // CLI runs it is each person's choice: `pinup.local.ts` or `PINUP_AGENT=codex`.
  agent: {
    commands: [
      'pnpm check',
      'pnpm build',
      'npx biome',
      'npx tsc',
      'node packages/chrome/css-types.ts',
    ],
  },
  vite: {
    plugins: [
      solid(),
      {
        // Keeps `x.module.d.css.ts` in step while you (or an agent) edit the stylesheet.
        name: 'pinup-chrome-css-types',
        configureServer(server) {
          const update = (file: string) => {
            if (file.endsWith('.module.css')) writeTypes([file])
          }
          server.watcher.on('add', update).on('change', update)
        },
      },
    ],
    css: { modules: cssModules },
  },
})
