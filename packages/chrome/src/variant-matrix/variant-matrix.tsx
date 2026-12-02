import { For, type JSX } from 'solid-js'
import styles from './variant-matrix.module.css'

/**
 * Variants without writing an artboard each: two prop axes become a labelled grid. From a board:
 * `matrix('states', { rows: { variant: [...] }, cols: { state: [...] }, render })`.
 */
export function VariantMatrix(props: {
  rows: { name: string; values: string[] }
  cols: { name: string; values: string[] }
  cell: (row: string, col: string) => JSX.Element
}) {
  return (
    <div
      data-ui="VariantMatrix"
      class={styles.matrix}
      style={{ '--pc-cols': props.cols.values.length }}
    >
      <span class={styles.corner}>
        {props.rows.name} ↓ · {props.cols.name} →
      </span>
      <For each={props.cols.values}>{(col) => <span class={styles.col}>{col}</span>}</For>
      <For each={props.rows.values}>
        {(row) => (
          <>
            <span class={styles.row}>{row}</span>
            <For each={props.cols.values}>{(col) => <span>{props.cell(row, col)}</span>}</For>
          </>
        )}
      </For>
    </div>
  )
}

/** A stand-in button for the matrix board. */
export function SampleButton(props: { variant: string; state: string }) {
  return (
    <span class={styles.sample} data-variant={props.variant} data-state={props.state}>
      {props.state === 'loading' ? 'Posting…' : 'Post'}
    </span>
  )
}
