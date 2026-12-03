#!/usr/bin/env node
// pinup: the canvas, the comment loop and the separation check.
import { agents } from './agents.ts'
import { check, report } from './check.ts'
import { run } from './comments.ts'
import { loadConfig } from './config.ts'
import { dev } from './dev.ts'
import { doctor } from './doctor.ts'
import { init } from './init.ts'
import { rules } from './rules.ts'
import { tokens } from './tokens.ts'

const HELP = `pinup <command>

  dev                      the canvas, at a port stable per checkout (PINUP_PORT overrides)
  comments [--all|--json]  open review comments, for an agent
  reply <id> <text>        answer a comment as the agent
  resolve <id> <text>      resolve, saying what changed
  reopen <id>
  check                    enforce the separation, the tokens and their contrast (CI, pre-commit)
  doctor                   which agent backends (claude, codex, gemini, antigravity, acp) can run here
  tokens [--check]         build tokens.json to CSS; --check only reports
  rules                    print the design rules for agents (docs/design-rules.md)
  agents                   print the review-loop section for AGENTS.md
  init [react|solid|react-native|astro] [--existing]
`

const [command = 'help', ...args] = process.argv.slice(2)

async function main(): Promise<number> {
  switch (command) {
    case 'dev':
      await dev()
      return -1
    case 'comments':
    case 'reply':
    case 'resolve':
    case 'reopen':
      return run(await loadConfig(), command, args)
    case 'check':
      return report(check(await loadConfig()))
    case 'doctor':
      return doctor(await loadConfig())
    case 'tokens':
      return tokens(await loadConfig(), args.includes('--check'))
    case 'rules':
      process.stdout.write(rules())
      return 0
    case 'agents':
      console.log(agents(await loadConfig()))
      return 0
    case 'init': {
      const existing = args.includes('--existing') || args.includes('--no-tokens')
      const framework = args.find((arg) => !arg.startsWith('-'))
      return init(framework, process.cwd(), { existing })
    }
    default:
      console.log(HELP)
      return command === 'help' || command === '--help' ? 0 : 2
  }
}

main().then(
  (code) => {
    if (code >= 0) process.exitCode = code
  },
  (error: unknown) => {
    console.error(`pinup: ${(error as Error).message}`)
    process.exitCode = 1
  },
)
