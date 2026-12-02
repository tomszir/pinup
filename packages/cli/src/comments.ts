// The agent's side of the review loop: read comments, reply, resolve. The dev server watches the
// file, so anything done here shows up on open canvases at once.
//
// A canvas agent working in a copy of the project (worktree isolation) runs these from the copy:
// PINUP_COMMENTS points it back at the real comments file, and PINUP_AGENT_NAME signs its replies.
import { resolve } from 'node:path'
import { addReply, describe, setStatus } from '@zvirb/pinup-core'
import { load, save } from '@zvirb/pinup-core/node'
import type { Loaded } from './config.ts'

export function commentsPath({ config, root }: Loaded): string {
  const override = process.env['PINUP_COMMENTS']
  return override ? resolve(override) : resolve(root, config.comments ?? 'design/comments.json')
}

const agentName = () => process.env['PINUP_AGENT_NAME'] || undefined

export function run(loaded: Loaded, command: string, args: string[]): number {
  const path = commentsPath(loaded)
  const file = load(path)
  const now = new Date().toISOString()
  const [id, ...words] = args
  const text = words.join(' ').trim()
  switch (command) {
    case 'comments': {
      const all = args.includes('--all')
      const json = args.includes('--json')
      const shown = file.comments.filter((c) => all || c.status === 'open')
      if (json) console.log(JSON.stringify(shown, null, 2))
      else console.log(shown.length === 0 ? 'No open comments.' : shown.map(describe).join('\n\n'))
      return 0
    }
    case 'reply':
      if (id === undefined || text === '') return usage('pinup reply <id> <text>')
      save(path, addReply(file, id, { author: 'agent', body: text, agent: agentName() }, now))
      return 0
    case 'resolve': {
      if (id === undefined) return usage('pinup resolve <id> "what changed"')
      if (text === '') {
        console.error('Say what changed: pinup resolve <id> "what changed".')
        return 2
      }
      save(
        path,
        setStatus(
          addReply(file, id, { author: 'agent', body: text, agent: agentName() }, now),
          id,
          'resolved',
        ),
      )
      return 0
    }
    case 'reopen':
      if (id === undefined) return usage('pinup reopen <id>')
      save(path, setStatus(file, id, 'open'))
      return 0
    default:
      return usage('pinup comments [--all] [--json]')
  }
}

function usage(line: string): number {
  console.error(`usage: ${line}`)
  return 2
}
