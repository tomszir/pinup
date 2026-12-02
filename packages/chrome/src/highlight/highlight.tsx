import styles from './highlight.module.css'

/** What comment mode will pin: an outline round the component under the pointer, and its name. */
export function Highlight(props: {
  label: string
  box: { x: number; y: number; width: number; height: number }
}) {
  return (
    <div
      data-ui="Highlight"
      class={styles.highlight}
      style={{
        left: `${props.box.x}px`,
        top: `${props.box.y}px`,
        width: `${props.box.width}px`,
        height: `${props.box.height}px`,
      }}
    >
      <span class={styles.label}>{props.label}</span>
    </div>
  )
}
