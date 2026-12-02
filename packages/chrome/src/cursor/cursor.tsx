import MousePointer2 from 'lucide-solid/icons/mouse-pointer-2'
import type { Person } from '../model.ts'
import styles from './cursor.module.css'

/** Someone else on the same dev server, live. Agents get one too while they work a comment. */
export function Cursor(props: { person: Person; note?: string }) {
  return (
    <span
      data-ui="Cursor"
      class={styles.cursor}
      data-kind={props.person.kind}
      style={{ '--pc-person': props.person.color }}
    >
      <MousePointer2 class={styles.arrow} size={18} stroke-width={1.5} aria-hidden="true" />
      <span class={styles.label}>
        {props.person.name}
        {props.note ? <em> · {props.note}</em> : null}
      </span>
    </span>
  )
}
