import type { JSX } from 'solid-js'
import styles from './icon-button.module.css'

/**
 * A button that is only an icon: close, dismiss. Always named (`label` is the aria-label and the
 * tooltip), and at least 24px, so the target never shrinks with the icon.
 */
export function IconButton(props: {
  label: string
  size?: 'sm' | 'md' | undefined
  onClick?: (() => void) | undefined
  children: JSX.Element
}) {
  return (
    <button
      type="button"
      data-ui="IconButton"
      class={styles.iconButton}
      data-size={props.size ?? 'sm'}
      aria-label={props.label}
      title={props.label}
      onClick={() => props.onClick?.()}
    >
      {props.children}
    </button>
  )
}
