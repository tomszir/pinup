import ArrowRight from 'lucide-solid/icons/arrow-right'
import styles from './flow.module.css'

/**
 * How screens connect, drawn on the board instead of clickable links inside artboards. Links in
 * artboards never navigate: a flow arrow says "tapping a post goes here" and stays put.
 */
export function Flow(props: { label: string; length?: number }) {
  return (
    <span data-ui="Flow" class={styles.flow} style={{ width: `${props.length ?? 90}px` }}>
      <span class={styles.label}>{props.label}</span>
      <span class={styles.arrow} aria-hidden="true">
        <span class={styles.line} />
        <ArrowRight size={16} stroke-width={1.75} />
      </span>
    </span>
  )
}
