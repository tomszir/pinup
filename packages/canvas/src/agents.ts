// The agent runner's public face, for the CLI (`pinup doctor`) and anyone embedding the runner.
export type { AgentBackend, AgentSession, SessionOptions, TurnResult } from './agent/backend.ts'
export { agentHandler } from './agent/http.ts'
export { checkBackends, makeBackend } from './agent/registry.ts'
export { type Agent, type AgentOptions, createAgent } from './agent/runner.ts'
