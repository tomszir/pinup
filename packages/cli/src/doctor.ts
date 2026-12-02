// `pinup doctor`: which agent backends can run here, and which one the canvas will use.

import { checkBackends } from '@zvirb/pinup-canvas/agents'
import { agentSlots, backendName } from '@zvirb/pinup-core'
import type { Loaded } from './config.ts'

export async function doctor({ config }: Loaded): Promise<number> {
  const agent = config.agent
  if (agent === undefined) {
    console.log(
      'No agent in pinup.config.ts (or turned off locally): comments wait for `pinup comments`.',
    )
    return 0
  }
  const { isolation, maxAgents } = agentSlots(agent)
  const chosen = backendName(agent)
  console.log(`agents: ${maxAgents}, isolation: ${isolation}, send: ${agent.send ?? 'new'}\n`)
  const infos = await checkBackends(agent)
  for (const info of infos) {
    const mark = info.ok ? 'ok ' : 'no '
    const lead = info.name === chosen ? '*' : ' '
    console.log(
      `${lead} ${mark} ${info.label.padEnd(24)} ${info.ok ? (info.version ?? '') : info.problem}`,
    )
    if (info.guard) console.log(`         ${info.guard}`)
  }
  console.log('\n* runs by default. PINUP_AGENT=<name> or pinup.local.ts picks another.')
  return infos.find((info) => info.name === chosen)?.ok ? 0 : 1
}
