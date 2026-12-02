// `pinup tokens`: tokens.json -> CSS (and a React Native module), with the contract checked.
import { buildTokens } from '@zvirb/pinup-tokens/node'
import type { Loaded } from './config.ts'

export function tokens({ config, root }: Loaded, checkOnly: boolean): number {
  if (config.tokens === undefined) {
    console.error(
      'No `tokens` in pinup.config. Add `tokens: { source: "design/tokens.json", css: "packages/ui/src/tokens.css", prefix: "ui" }`.',
    )
    return 1
  }
  const result = buildTokens(config, root, { write: !checkOnly })
  if (result === undefined) return 1
  for (const p of result.problems)
    console.error(`${config.tokens.source}  ${p.theme ? `(${p.theme}) ` : ''}${p.message}`)
  for (const file of result.changed) console.log(checkOnly ? `stale  ${file}` : `wrote  ${file}`)
  if (result.problems.length === 0 && result.changed.length === 0)
    console.log('pinup tokens: up to date, every pairing passes.')
  return result.problems.length > 0 || (checkOnly && result.changed.length > 0) ? 1 : 0
}
