import X from 'lucide-solid/icons/x'
import { Field } from '../field/field.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'
import styles from './composer.module.css'

/** A new comment, where you clicked: what it points at, and the box to say what's wrong. */
export function Composer(props: {
  where: string
  onSend?: (text: string) => Promise<void> | void
  onCancel?: () => void
  autofocus?: boolean
}) {
  return (
    <section data-ui="Composer" class={styles.composer} aria-label="New comment">
      <header class={styles.head}>
        <span class={styles.where}>{props.where}</span>
        <span class={styles.close}>
          <IconButton label="Cancel" onClick={() => props.onCancel?.()}>
            <X stroke-width={1.75} aria-hidden="true" />
          </IconButton>
        </span>
      </header>
      <Field
        key="new"
        label="Comment"
        placeholder="What's wrong here?"
        send="Comment"
        autofocus={props.autofocus}
        onSend={(text) => props.onSend?.(text)}
        onCancel={() => props.onCancel?.()}
      />
    </section>
  )
}
