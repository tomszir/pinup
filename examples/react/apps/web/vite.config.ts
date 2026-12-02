// The app's own dev server, with the Pinup canvas next to it at /__pinup/ (`@zvirb/pinup-vite`). The
// app's React plugin renders the boards; `pinup dev` at the repo root runs the same canvas alone.

import react from '@vitejs/plugin-react'
import { pinup } from '@zvirb/pinup-vite'
import { defineConfig } from 'vite'

export default defineConfig({ plugins: [react(), pinup()] })
