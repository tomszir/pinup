// `pinup rules`: the design rules, for an agent's instructions. The file ships with the CLI.
import { readFileSync } from 'node:fs'

export const RULES_URL = new URL('../design-rules.md', import.meta.url)

export function rules(): string {
  return readFileSync(RULES_URL, 'utf8')
}
