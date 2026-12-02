import type { Person } from '../model.ts'
import styles from './avatar.module.css'

/**
 * A person or the agent. `live` adds a presence ring: they have this canvas open right now.
 * Under 24px there is no room for a 12px initial, so it is a colour dot with the name as a label.
 */
export function Avatar(props: { person: Person; size?: number; live?: boolean }) {
  const size = () => props.size ?? 24
  return (
    <span
      data-ui="Avatar"
      class={styles.avatar}
      data-kind={props.person.kind}
      data-live={props.live ? '' : undefined}
      title={props.person.name}
      role="img"
      aria-label={props.person.name}
      style={{
        width: `${size()}px`,
        height: `${size()}px`,
        '--pc-person': props.person.color,
        'font-size': `${Math.max(12, Math.round(size() * 0.42))}px`,
      }}
    >
      {size() >= 24 ? props.person.name.slice(0, 1) : ''}
    </span>
  )
}
