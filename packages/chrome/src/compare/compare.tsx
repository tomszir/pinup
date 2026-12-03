import MoveHorizontal from 'lucide-solid/icons/move-horizontal'
import { type JSX, Show } from 'solid-js'
import styles from './compare.module.css'

const clamp = (value: number) => Math.min(100, Math.max(0, value))

/**
 * Split curtain between the current artboard (left) and a proposed branch artboard (right). Clips
 * rather than dimming with opacity, so both sides keep their true colours and contrast.
 */
export function Compare(props: {
  /** False renders `after` untouched without mounting `before`, keeping `after` mounted in place. */
  active?: boolean
  before: JSX.Element
  after: JSX.Element
  split: number
  beforeLabel?: string
  afterLabel?: string
  onSplit?: (split: number) => void
}) {
  let box: HTMLDivElement | undefined
  const active = () => props.active !== false
  const pct = () => clamp(props.split)

  const fromPointer = (clientX: number) => {
    if (box === undefined) return
    const rect = box.getBoundingClientRect()
    if (rect.width <= 0) return
    props.onSplit?.(clamp(((clientX - rect.left) / rect.width) * 100))
  }

  return (
    <div
      ref={box}
      data-ui="Compare"
      class={styles.compare}
      data-active={active() ? '' : undefined}
      style={active() ? { '--pc-split': `${pct()}%` } : undefined}
    >
      <div class={styles.after}>{props.after}</div>
      <Show when={active()}>
        <div class={styles.before} inert aria-hidden="true" data-pinup-underlay="">
          {props.before}
        </div>
        <Show when={props.beforeLabel || props.afterLabel}>
          <div class={styles.badges} aria-hidden="true">
            <Show when={props.beforeLabel} fallback={<span />}>
              {(text) => <span class={styles.badge}>{text()}</span>}
            </Show>
            <Show when={props.afterLabel}>
              {(text) => <span class={styles.badgeAfter}>{text()}</span>}
            </Show>
          </div>
        </Show>
        <div class={styles.line} aria-hidden="true" />
        <div
          role="slider"
          tabIndex={0}
          class={styles.handle}
          aria-label="Compare current and proposed"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct())}
          title="Drag or use arrow keys to compare current and proposed"
          onPointerDown={(event) => {
            event.stopPropagation()
            event.currentTarget.setPointerCapture(event.pointerId)
            fromPointer(event.clientX)
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
            event.stopPropagation()
            fromPointer(event.clientX)
          }}
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (event.key === 'ArrowLeft') {
              event.preventDefault()
              props.onSplit?.(clamp(pct() - 5))
            } else if (event.key === 'ArrowRight') {
              event.preventDefault()
              props.onSplit?.(clamp(pct() + 5))
            } else if (event.key === 'Home') {
              event.preventDefault()
              props.onSplit?.(0)
            } else if (event.key === 'End') {
              event.preventDefault()
              props.onSplit?.(100)
            }
          }}
        >
          <MoveHorizontal size={16} stroke-width={2} aria-hidden="true" />
        </div>
      </Show>
    </div>
  )
}
