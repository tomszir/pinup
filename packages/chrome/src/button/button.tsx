import { type JSX, Show } from 'solid-js'
import styles from './button.module.css'

export type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger'

/**
 * The chrome's one button. `primary` is the action a surface is for (one per surface), `secondary`
 * the others, `quiet` a low-stakes one in a busy row, `danger` one that destroys. `sm` (24px) sits
 * in lists and rows, `md` (32px) everywhere else. Disabled changes tokens, never opacity.
 */
export function Button(props: {
  kind?: ButtonKind | undefined
  size?: 'sm' | 'md' | undefined
  /** A toggle: shows as pressed, and says so to assistive tech. */
  pressed?: boolean | undefined
  disabled?: boolean | undefined
  title?: string | undefined
  /** An icon before the label, `aria-hidden`. */
  icon?: JSX.Element
  /** An icon after the label, e.g. send. */
  trailing?: JSX.Element
  onClick?: (() => void) | undefined
  children: JSX.Element
}) {
  return (
    <button
      type="button"
      data-ui="Button"
      class={styles.button}
      data-kind={props.kind ?? 'secondary'}
      data-size={props.size ?? 'md'}
      aria-pressed={props.pressed === undefined ? undefined : props.pressed}
      disabled={props.disabled}
      title={props.title}
      onClick={() => props.onClick?.()}
    >
      <Show when={props.icon}>{props.icon}</Show>
      {props.children}
      <Show when={props.trailing}>{props.trailing}</Show>
    </button>
  )
}
