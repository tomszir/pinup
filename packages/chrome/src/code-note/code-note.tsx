import styles from './code-note.module.css'

/** A snippet pinned beside a design: how the feature is used from a board file. */
export function CodeNote(props: { title: string; code: string }) {
  return (
    <figure data-ui="CodeNote" class={styles.code}>
      <figcaption>{props.title}</figcaption>
      <pre>{props.code}</pre>
    </figure>
  )
}
