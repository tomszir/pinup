import Check from 'lucide-solid/icons/check'
import CircleCheck from 'lucide-solid/icons/circle-check'
import MessageSquarePlus from 'lucide-solid/icons/message-square-plus'
import X from 'lucide-solid/icons/x'
import { For, Show } from 'solid-js'
import { Button } from '../button/button.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'
import type { CheckedView, IssueView, TokenIssue } from '../model.ts'
import styles from './readability.module.css'

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** A failing pairing, shown: the two colours together, then the ratio against what it needs. */
function TokenRow(props: { issue: TokenIssue }) {
  return (
    <li class={styles.item} data-level="error">
      <Show
        when={props.issue.pair}
        fallback={<span class={styles.token}>{props.issue.message}</span>}
      >
        {(pair) => (
          <div class={styles.pair} title={props.issue.message}>
            <span class={styles.swatch} style={{ background: pair().bg.value }} aria-hidden="true">
              <span style={{ background: pair().fg.value }} />
              <span style={{ background: pair().fg.value }} />
            </span>
            <span class={styles.names}>
              <span class={styles.pairTitle}>
                <code>{pair().fg.name}</code> on <code>{pair().bg.name}</code>
              </span>
              <span class={styles.where}>
                {[props.issue.theme, pair().use].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span class={styles.ratio}>
              <strong>{pair().ratio.toFixed(2)}:1</strong>
              <span>needs {pair().min}:1</span>
            </span>
          </div>
        )}
      </Show>
    </li>
  )
}

/** Nothing failing: say so, and say what was looked at, so "passes" means something. */
function AllClear(props: { checked?: CheckedView | undefined }) {
  return (
    <div class={styles.clear}>
      <span class={styles.badge} aria-hidden="true">
        <CircleCheck size={20} stroke-width={2} />
      </span>
      <h3>All clear</h3>
      <Show
        when={props.checked}
        fallback={<p>Every artboard on the board passes, in every theme and language.</p>}
      >
        {(checked) => (
          <>
            <p>
              {count(checked().artboards, 'artboard')} · {count(checked().themes, 'theme')} ·{' '}
              {count(checked().languages, 'language')}
            </p>
            <ul class={styles.rules} aria-label="Checked">
              <For each={checked().rules}>
                {(rule) => (
                  <li>
                    <Check size={14} stroke-width={2.25} aria-hidden="true" />
                    {rule}
                  </li>
                )}
              </For>
            </ul>
          </>
        )}
      </Show>
    </div>
  )
}

/**
 * The readability checks, as a list: tokens.json problems first, then every failing element on
 * the board, then the ones to look at. A row flies there; Pin hands it to an agent as a comment.
 */
export function Readability(props: {
  tokens: TokenIssue[]
  issues: IssueView[]
  checked?: CheckedView | undefined
  onGo?: (key: string) => void
  onPin?: (key: string) => void
  onClose?: () => void
}) {
  const errors = () => props.issues.filter((i) => i.level === 'error')
  const warnings = () => props.issues.filter((i) => i.level === 'warn')
  const item = (issue: IssueView) => (
    <li class={styles.item} data-level={issue.level}>
      <button type="button" class={styles.go} onClick={() => props.onGo?.(issue.key)}>
        <span class={styles.kind}>{issue.kind}</span>
        <span class={styles.where}>{issue.where}</span>
        <span class={styles.message}>{issue.message}</span>
      </button>
      <span class={styles.pin}>
        <Button
          size="sm"
          title={issue.pinned ? 'Pinned as a comment' : 'Pin it as a comment for an agent'}
          disabled={issue.pinned}
          icon={
            issue.pinned ? (
              <Check stroke-width={2} aria-hidden="true" />
            ) : (
              <MessageSquarePlus stroke-width={2} aria-hidden="true" />
            )
          }
          onClick={() => props.onPin?.(issue.key)}
        >
          {issue.pinned ? 'Pinned' : 'Pin'}
        </Button>
      </span>
    </li>
  )
  return (
    <section data-ui="Readability" class={styles.checks} aria-label="Readability checks">
      <header class={styles.head}>
        <h2>Readability</h2>
        <span class={styles.sum}>
          {errors().length + props.tokens.length} failing · {warnings().length} to look at
        </span>
        <Show when={props.onClose}>
          <span class={styles.close}>
            <IconButton label="Close" onClick={() => props.onClose?.()}>
              <X stroke-width={1.75} aria-hidden="true" />
            </IconButton>
          </span>
        </Show>
      </header>
      <div class={styles.scroll}>
        <Show when={props.tokens.length > 0}>
          <section class={styles.group}>
            <h3>tokens.json</h3>
            <ul>
              <For each={props.tokens}>{(issue) => <TokenRow issue={issue} />}</For>
            </ul>
          </section>
        </Show>
        <Show when={errors().length > 0}>
          <section class={styles.group}>
            <h3>Failing</h3>
            <ul>
              <For each={errors()}>{item}</For>
            </ul>
          </section>
        </Show>
        <Show when={warnings().length > 0}>
          <section class={styles.group}>
            <h3>Look at</h3>
            <ul>
              <For each={warnings()}>{item}</For>
            </ul>
          </section>
        </Show>
        <Show when={props.issues.length === 0 && props.tokens.length === 0}>
          <AllClear checked={props.checked} />
        </Show>
      </div>
      <p class={styles.note}>Checked as rendered, in every theme and language on the board.</p>
    </section>
  )
}
