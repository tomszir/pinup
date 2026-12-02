// Pinup for this monorepo: the UI package's boards on a canvas of their own (`pinup dev`).

import react from '@vitejs/plugin-react'
import { defineConfig } from '@zvirb/pinup-core'

export default defineConfig({
  name: 'Chirp',
  boundary: {
    ui: ['packages/ui/src'],
    // UI takes data as props: no routers or data fetching in it.
    forbid: ['react-router*', '@tanstack/*-query', '@tanstack/react-router'],
  },
  setup: ['packages/ui/src/styles.css'],
  themes: [
    { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
    { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
  ],
  tokens: { source: 'design/tokens.json', css: 'packages/ui/src/tokens.css', prefix: 'chirp' },
  locales: [
    { id: 'en', label: 'English' },
    { id: 'lv', label: 'Latviešu' },
  ],
  vite: { plugins: [react()] },
})
