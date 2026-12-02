// The comments panel's footnote while agents are on: who takes comments, what they may do, and how
// their changes reach the project. What a backend may do differs per CLI, so it says which.
import { Show } from 'solid-js'
import { agentStatus } from './agent.ts'

export function AgentNote() {
  const s = () => agentStatus.status()
  const chosen = () => s()?.backends.find((b) => b.name === s()?.backend)
  const count = () => s()?.workers.length ?? 1
  return (
    <>
      <Show when={s()?.error}>
        {(error) => (
          <>
            <strong>Agent: {error()}</strong>{' '}
          </>
        )}
      </Show>
      {count() > 1
        ? `${count()} agents (${chosen()?.label ?? s()?.backend})`
        : (chosen()?.label ?? 'The canvas agent')}{' '}
      {count() > 1 ? 'take' : 'takes'} {s()?.send === 'manual' ? 'what you send' : 'open comments'}{' '}
      one at a time
      {count() > 1 ? ' each' : ''} and {count() > 1 ? 'answer' : 'answers'} on the thread.{' '}
      {s()?.isolation === 'worktree'
        ? 'Each change waits in its own copy, shown as a proposal: Approve copies it in.'
        : 'You approve.'}
      <Show when={chosen()?.guard}>{(guard) => <> {guard()}.</>}</Show>
    </>
  )
}
