import SendHorizontal from 'lucide-solid/icons/send-horizontal'
import { createSignal, onMount, Show } from 'solid-js'
import { Button } from '../button/button.tsx'
import styles from './field.module.css'

/** Unsent text by field key: a thread that re-renders (an agent replied) never loses typing. */
const unsent = new Map<string, string>()

/**
 * A comment box. Enter sends, Shift+Enter is a new line, Escape cancels. Keeps the text and shows
 * the error if sending fails.
 */
export function Field(props: {
  key: string
  label: string
  placeholder: string
  send: string
  autofocus?: boolean | undefined
  onSend?: (text: string) => Promise<void> | void
  onCancel?: () => void
}) {
  const [text, setText] = createSignal(unsent.get(props.key) ?? '')
  const [error, setError] = createSignal('')
  const [busy, setBusy] = createSignal(false)
  let input: HTMLTextAreaElement | undefined
  onMount(() => {
    if (props.autofocus && input !== undefined) {
      input.focus({ preventScroll: true })
      input.setSelectionRange(input.value.length, input.value.length)
    }
  })
  const update = (value: string) => {
    setText(value)
    unsent.set(props.key, value)
  }
  const send = async () => {
    const value = text().trim()
    if (value === '' || busy()) return
    setBusy(true)
    setError('')
    try {
      await props.onSend?.(value)
      update('')
      unsent.delete(props.key)
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div data-ui="Field" class={styles.field}>
      <textarea
        ref={input}
        class={styles.input}
        rows={2}
        aria-label={props.label}
        placeholder={props.placeholder}
        value={text()}
        onInput={(event) => update(event.currentTarget.value)}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') props.onCancel?.()
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void send()
          }
        }}
      />
      <Show when={error()}>
        <p class={styles.error} role="alert">
          {error()}
        </p>
      </Show>
      <div class={styles.actions}>
        <Button
          kind="primary"
          disabled={text().trim() === '' || busy()}
          trailing={<SendHorizontal stroke-width={2} aria-hidden="true" />}
          onClick={() => void send()}
        >
          {props.send}
        </Button>
      </div>
    </div>
  )
}
