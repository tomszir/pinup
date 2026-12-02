import { For } from 'solid-js'
import styles from './minimap.module.css'

/** A box on the minimap, as fractions (0 to 1) of the whole board. */
export interface MapBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where you are on the whole board: each group as a labelled box, a dot per open comment, and the
 * part on screen. A click moves the view there.
 */
export function Minimap(props: {
  groups: (MapBox & { label: string })[]
  pins?: { x: number; y: number }[]
  view: MapBox
  onJump?: (x: number, y: number) => void
}) {
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`
  const at = (box: MapBox) => ({
    left: pct(box.x),
    top: pct(box.y),
    width: pct(box.width),
    height: pct(box.height),
  })
  return (
    <div
      data-ui="Minimap"
      class={styles.minimap}
      role="img"
      aria-label="Minimap"
      onPointerDown={(event) => {
        const rect = event.currentTarget.getBoundingClientRect()
        props.onJump?.(
          (event.clientX - rect.left) / rect.width,
          (event.clientY - rect.top) / rect.height,
        )
      }}
    >
      <For each={props.groups}>
        {(group) => (
          <span class={styles.group} style={at(group)} title={group.label}>
            {/* A group too short for a caption is a shape, not a label. */}
            {group.height >= 0.13 ? group.label : ''}
          </span>
        )}
      </For>
      <For each={props.pins ?? []}>
        {(pin) => <span class={styles.pin} style={{ left: pct(pin.x), top: pct(pin.y) }} />}
      </For>
      <span class={styles.view} style={at(props.view)} />
    </div>
  )
}
