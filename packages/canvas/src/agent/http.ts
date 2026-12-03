// The agents' API, mounted at AGENT_PATH. Every answer is the status, so the canvas never has to
// ask twice; approve adds what the merge did.
//
//   GET   /__pinup/agent                           status
//   POST  /__pinup/agent/config                    update backend, model, mode and slots live
//   POST  /__pinup/agent/send/<id>[?backend=codex]  give it this comment now
//   POST  /__pinup/agent/stop[/<id>]                stop the comment it is on (or all)
//   POST  /__pinup/agent/approve/<id>               worktree: merge the proposal, resolve
//   POST  /__pinup/agent/discard/<id>               worktree: drop the proposal
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Agent } from './runner.ts'

function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = ''
    request.setEncoding('utf8')
    request.on('data', (chunk: string) => {
      body += chunk
      if (body.length > 16_384) reject(new Error('payload too large'))
    })
    request.on('end', () => {
      try {
        const parsed: unknown = body.trim() === '' ? {} : JSON.parse(body)
        resolve(
          typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : {},
        )
      } catch (error) {
        reject(error)
      }
    })
    request.on('error', reject)
  })
}

export function agentHandler(agent: Agent) {
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const url = new URL(request.url ?? '/', 'http://pinup')
    const [, action, id] = url.pathname.split('/')
    let extra: Record<string, unknown> = {}
    try {
      if (request.method === 'POST') {
        if (action === 'config') await agent.configure(await readJson(request))
        else if (action === 'send' && id)
          agent.send(id, url.searchParams.get('backend') ?? undefined)
        else if (action === 'stop') agent.stop(id || undefined)
        else if (action === 'approve' && id) extra = { merge: agent.approve(id) }
        else if (action === 'discard' && id) agent.discard(id)
      }
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ ...agent.status(), ...extra }))
    } catch (error) {
      response.statusCode = 400
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ ...agent.status(), error: (error as Error).message }))
    }
  }
}
