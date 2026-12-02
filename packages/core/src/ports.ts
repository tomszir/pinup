// The port a checkout's dev server listens on. Each checkout (a worktree, a second clone) gets its
// own, picked from its path, so two can run side by side, and the same checkout always gets the
// same one. PINUP_PORT overrides it.
import { createHash } from 'node:crypto'

export function checkoutPort(root: string): number {
  const value = process.env['PINUP_PORT']
  if (value !== undefined && value !== '') {
    const parsed = Number(value)
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      throw new Error(`PINUP_PORT must be a port number, not "${value}"`)
    }
    return parsed
  }
  return 5200 + (createHash('sha256').update(root).digest().readUInt16BE(0) % 600)
}
