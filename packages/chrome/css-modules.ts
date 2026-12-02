// CSS Modules naming, shared by everything that builds @zvirb/pinup-chrome: the design server
// (pinup.config.ts) and the canvas build (packages/canvas/vite.config.ts). Names stay readable in
// devtools (`pc-thread__actions_x1y2z`), and the hash is of the file's path, so a branch's copy of a
// stylesheet gets its own names and never collides with the project's.
import { createHash } from 'node:crypto'
import { basename } from 'node:path'

export const cssModules = {
  localsConvention: 'camelCaseOnly' as const,
  generateScopedName(local: string, filename: string): string {
    const path = filename.split('?')[0] ?? filename
    const file = basename(path).replace(/\.module\.css$/, '')
    const hash = createHash('sha256').update(path).digest('base64url').slice(0, 5)
    return local === file ? `pc-${file}_${hash}` : `pc-${file}__${local}_${hash}`
  },
}
