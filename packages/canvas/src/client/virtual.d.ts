declare module 'virtual:pinup' {
  import type { TokenIssue } from '@zvirb/pinup-chrome'
  import type { ClientConfig } from '@zvirb/pinup-core'
  import type { LoadedBoard } from './mount.ts'
  export const config: ClientConfig
  export const boards: LoadedBoard[]
  /** Board files that failed to load or don't export a board: shown on the canvas. */
  export const problems: { source: string; message: string }[]
  /** tokens.json contract and contrast problems, from the last build. */
  export const tokenProblems: TokenIssue[]
  /** Workers' branches (`.pinup/branches/*`): the boards their changes touch, loaded from them. */
  export const branches: {
    id: string
    label: string
    /** Project-relative files the branch changed. */
    changed: string[]
    boards: LoadedBoard[]
  }[]
  /** Vite's HMR client, handed over so the precompiled canvas needs no `import.meta.hot`. */
  export const hot: import('vite/types/hot.js').ViteHotContext | undefined
}
