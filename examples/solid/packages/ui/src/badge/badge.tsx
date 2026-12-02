import { createSignal, type JSX } from 'solid-js'

export function Badge(props: { children: JSX.Element; tone?: 'accent' | 'plain' }) {
  const [count, setCount] = createSignal(0)
  return (
    <button
      type="button"
      data-ui="Badge"
      onClick={() => setCount(count() + 1)}
      style={{
        border: '1px solid var(--accent)',
        'border-radius': '999px',
        padding: '4px 10px',
        background: props.tone === 'accent' ? 'var(--accent)' : 'none',
        color: props.tone === 'accent' ? 'var(--bg)' : 'var(--accent)',
        font: 'inherit',
      }}
    >
      {props.children} {count() > 0 ? `(${count()})` : ''}
    </button>
  )
}
