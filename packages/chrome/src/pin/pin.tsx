import Check from 'lucide-solid/icons/check'
import { Show } from 'solid-js'
import type { PinState } from '../model.ts'
import styles from './pin.module.css'

const LABEL: Record<PinState, string> = {
  open: 'Open',
  queued: 'Queued for the agent',
  working: 'The agent is working on it',
  agent: 'Agent replied',
  review: 'Agent fixed it: waiting for your OK',
  resolved: 'Resolved',
  draft: 'New comment',
}

/**
 * A comment pin. Its look says whose turn it is: yours (open), the agent's answer, or review.
 * With `onClick` it is a button; without, a label (inside a list row that is already a button).
 */
export function Pin(props: {
  state: PinState
  number?: number
  active?: boolean
  onClick?: () => void
}) {
  const label = () =>
    `${props.number === undefined ? '' : `Comment ${props.number}: `}${LABEL[props.state]}`
  const head = (
    <span class={styles.head}>
      <Show when={props.state === 'review'} fallback={props.number ?? ''}>
        <Check size={12} stroke-width={3} aria-hidden="true" />
      </Show>
    </span>
  )
  return (
    <Show
      when={props.onClick}
      fallback={
        <span data-ui="Pin" data-state={props.state} title={LABEL[props.state]}>
          {head}
        </span>
      }
    >
      <button
        type="button"
        data-ui="Pin"
        data-state={props.state}
        data-active={props.active ? '' : undefined}
        title={LABEL[props.state]}
        aria-label={label()}
        aria-expanded={props.active ?? false}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => props.onClick?.()}
      >
        {head}
      </button>
    </Show>
  )
}
