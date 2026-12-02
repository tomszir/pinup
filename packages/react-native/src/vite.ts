// The Vite side of React Native on the canvas: `react-native` becomes `react-native-web`, `.web.*`
// files win over native ones, and the globals RN code expects exist. Add to pinup.config's
// `vite.plugins` next to `@vitejs/plugin-react`.
//
// Libraries that ship untranspiled Flow or JSX in .js (some community RN packages) need adding to
// `include`, so they get pre-bundled; native-only modules need a `.web.tsx` stand-in in the UI
// package, which keeps the canvas honest about what runs where.
import type { Plugin } from 'vite'

const EXTENSIONS = [
  '.web.tsx',
  '.web.ts',
  '.web.jsx',
  '.web.js',
  '.tsx',
  '.ts',
  '.jsx',
  '.js',
  '.mjs',
  '.json',
]

export interface ReactNativeOptions {
  /** More packages to pre-bundle (JSX-in-.js or Flow sources). */
  include?: string[]
}

export function reactNative(options: ReactNativeOptions = {}): Plugin {
  return {
    name: 'pinup:react-native',
    config: () => ({
      resolve: {
        alias: [{ find: /^react-native$/, replacement: 'react-native-web' }],
        extensions: EXTENSIONS,
      },
      define: {
        __DEV__: 'true',
        'process.env.EXPO_OS': JSON.stringify('web'),
        global: 'globalThis',
      },
      optimizeDeps: {
        include: ['react-native-web', ...(options.include ?? [])],
      },
    }),
  }
}
