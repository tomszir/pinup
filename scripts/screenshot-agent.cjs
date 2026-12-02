#!/usr/bin/env node
// A stand-in `claude` for the README screenshots (scripts/screenshots.ts): it speaks Claude Code's
// stream-json, says a few steps for the comment it's given, then waits until it is stopped. It
// never touches a file, so the screenshots show agents at work without one doing any.
if (process.argv.includes('--version')) {
  console.log('screenshot stand-in')
  process.exit(0)
}

const say = (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
const tool = (name, input) => ({
  type: 'assistant',
  message: { content: [{ type: 'tool_use', name, input }] },
})
const text = (words) => ({
  type: 'assistant',
  message: { content: [{ type: 'text', text: words }] },
})
const at = (file) => `${process.cwd()}/packages/ui/src/${file}`

const STEPS = {
  c1: [
    tool('Read', { file_path: at('post-card/post-card.css') }),
    tool('Grep', { pattern: '@container', path: at('') }),
    text(
      'The pill keeps its height for the tap target; only the side padding comes down on narrow feeds.',
    ),
    tool('Edit', { file_path: at('post-card/post-card.css') }),
    tool('Bash', { command: 'pnpm check' }),
  ],
  c2: [
    tool('Read', { file_path: at('post-card/post-card.tsx') }),
    tool('Read', { file_path: at('post-card/post-card.css') }),
    text(
      'The header wraps at 320px. Truncating the handle instead keeps the name and time on one line.',
    ),
    tool('Edit', { file_path: at('post-card/post-card.css') }),
  ],
}

say({ type: 'system', subtype: 'init', session_id: `shot-${process.pid}` })
require('node:readline')
  .createInterface({ input: process.stdin })
  .on('line', (line) => {
    const prompt = JSON.parse(line).message.content
    const id = /(?:New comment|replied on) (c\d+)/.exec(prompt)?.[1] ?? ''
    for (const [i, event] of (STEPS[id] ?? []).entries()) setTimeout(() => say(event), 150 * i)
  })
