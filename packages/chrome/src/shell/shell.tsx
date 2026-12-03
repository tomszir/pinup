import { type JSX, Show } from 'solid-js'
import styles from './shell.module.css'

/**
 * The canvas, Quiet: floating islands on a dotted board, 12px from every edge. The toolbar across
 * the top, the outline (or checks) on the left, comments on the right, the minimap in the corner.
 * Everything else is board: `children` fills the whole frame, under the islands.
 */
export function Shell(props: {
  toolbar: JSX.Element
  left?: JSX.Element
  right?: JSX.Element
  minimap?: JSX.Element
  /** Over everything, dimming the board: ⌘K. */
  scrim?: JSX.Element
  onDismiss?: () => void
  commenting?: boolean
  children: JSX.Element
}) {
  return (
    <div
      data-ui="Screen:Canvas"
      class={styles.shell}
      data-commenting={props.commenting ? '' : undefined}
    >
      <div class={styles.board}>{props.children}</div>
      <header class={styles.toolbar}>{props.toolbar}</header>
      <Show when={props.left}>
        <aside class={styles.left}>{props.left}</aside>
      </Show>
      <Show when={props.right}>
        <aside class={styles.right}>{props.right}</aside>
      </Show>
      <Show when={props.minimap}>
        <div class={styles.minimap}>{props.minimap}</div>
      </Show>
      <Show when={props.scrim}>
        {/* biome-ignore lint/a11y/noStaticElementInteractions: backdrop click dismisses the dialog; Esc handles keyboard */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: Esc on the dialog handles keyboard dismissal */}
        <div
          class={styles.scrim}
          onClick={(event) => {
            if (event.target === event.currentTarget) props.onDismiss?.()
          }}
        >
          {props.scrim}
        </div>
      </Show>
    </div>
  )
}
