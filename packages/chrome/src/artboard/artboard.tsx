import { type JSX, Show } from 'solid-js'
import styles from './artboard.module.css'

/**
 * An artboard on the board: its label (title, note, size), the frame the screen renders into, and
 * an overlay for pins, cursors and outlines. `frame` puts attributes on the frame, so the canvas
 * can find an artboard by board, theme and language.
 */
export function Artboard(props: {
  title: string
  size: string
  width: number
  /** Fixed for a mock; left out, the frame is as tall as what renders in it. */
  height?: number
  note?: string
  selected?: boolean
  raised?: boolean
  /** An option in an exploration: the picked one is ringed, the rest lose their colour. */
  status?: 'picked' | 'muted' | undefined
  frame?: Record<string, string | undefined>
  children: JSX.Element
  overlay?: JSX.Element
}) {
  return (
    <figure
      data-ui="Artboard"
      class={styles.artboard}
      data-selected={props.selected ? '' : undefined}
      data-raised={props.raised ? '' : undefined}
      data-status={props.status}
      style={{ width: `${props.width}px` }}
    >
      <figcaption class={styles.label}>
        <span class={styles.title}>{props.title}</span>
        <Show when={props.note}>
          <span class={styles.note}>{props.note}</span>
        </Show>
        <span class={styles.size}>{props.size}</span>
      </figcaption>
      <div
        class={styles.frame}
        {...props.frame}
        style={props.height === undefined ? undefined : { height: `${props.height}px` }}
      >
        {props.children}
        <div class={styles.overlay}>{props.overlay}</div>
      </div>
    </figure>
  )
}
