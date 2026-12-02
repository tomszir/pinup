// The comments file, as the chrome's view models: who wrote what, whose turn it is, where it is.

import type { Person, PinState, ThreadView } from '@zvirb/pinup-chrome'
import type { Anchor, DesignComment } from '@zvirb/pinup-core'
import { agentStatus } from './agent.ts'

export const reviewer: Person = {
  id: 'reviewer',
  name: 'You',
  kind: 'human',
  color: 'var(--pu-color-person-1)',
}
export const agent: Person = {
  id: 'agent',
  name: 'Agent',
  kind: 'agent',
  color: 'var(--pu-color-agent)',
}

/** An agent by name: `Agent 2 · Codex`. All agents share the agent colour; names tell them apart. */
export const agentNamed = (name: string, id = name): Person => ({ ...agent, id, name })

const time = (iso: string) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return undefined
  const today = new Date().toDateString() === date.toDateString()
  return today
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export const numberOf = (comment: DesignComment): number =>
  Number.parseInt(comment.id.replace(/\D/g, ''), 10) || 0

export function stateOf(comment: DesignComment): PinState {
  if (comment.status === 'resolved') return 'resolved'
  const withAgent = agentStatus.of(comment.id)
  if (withAgent !== undefined) return withAgent
  if (comment.replies.at(-1)?.author !== 'agent') return 'open'
  // A change waiting in its own copy is the reviewer's to approve; otherwise it's an answer.
  return agentStatus.proposal(comment.id) === undefined ? 'agent' : 'review'
}

export const whereOf = (anchor: Anchor): string =>
  anchor.component.length === 0
    ? `${anchor.board} / ${anchor.artboard}`
    : anchor.component.join(' › ')

export function toThread(comment: DesignComment, themes: Record<string, string>): ThreadView {
  const { theme, locale } = comment.anchor
  return {
    id: comment.id,
    number: numberOf(comment),
    state: stateOf(comment),
    where: whereOf(comment.anchor),
    chips: [
      { label: themes[theme] ?? theme },
      ...(locale === undefined ? [] : [{ label: locale }]),
      ...proposalChip(comment.id),
    ],
    messages: [
      { by: reviewer, body: comment.body, ...at(comment.createdAt) },
      ...comment.replies.map((reply) => ({
        by: reply.author === 'agent' ? agentNamed(reply.agent ?? 'Agent') : reviewer,
        body: reply.body,
        ...at(reply.at),
      })),
    ],
  }
}

function proposalChip(id: string): ThreadView['chips'] {
  const proposal = agentStatus.proposal(id)
  if (proposal === undefined) return []
  // The file count is taken when a turn ends: during one, it would be the last turn's.
  if (agentStatus.of(id) === 'working') return [{ kind: 'branch', label: 'Proposal: in progress' }]
  const n = proposal.files.length
  return [
    {
      kind: 'branch',
      label: n === 0 ? 'Proposal: no changes' : `Proposal: ${n} ${n === 1 ? 'file' : 'files'}`,
    },
  ]
}

function at(iso: string): { at?: string } {
  const shown = time(iso)
  return shown === undefined ? {} : { at: shown }
}
