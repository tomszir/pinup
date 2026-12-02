// Builds the canvas page to dist/: the Solid app and the @zvirb/pinup-chrome it is made of, so a
// project's dev server serves it like any file and needs no Solid of its own. `virtual:pinup` stays
// a bare import, filled in by the plugin (src/vite.ts) at dev time.
import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'
import { cssModules } from '../chrome/css-modules.ts'

export default defineConfig({
  // A project's boards may run a Solid of their own: never share its document-level handlers.
  plugins: [solid({ solid: { delegateEvents: false } })],
  css: { modules: cssModules },
  build: {
    lib: {
      entry: 'src/client/main.tsx',
      formats: ['es'],
      fileName: () => 'client.js',
      cssFileName: 'client',
    },
    rollupOptions: { external: ['virtual:pinup'] },
    target: 'es2023',
    minify: false,
    sourcemap: true,
  },
})
