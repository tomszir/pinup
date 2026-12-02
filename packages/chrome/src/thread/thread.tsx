import CircleStop from 'lucide-solid/icons/circle-stop'
import GitBranch from 'lucide-solid/icons/git-branch'
import LoaderCircle from 'lucide-solid/icons/loader-circle'
import X from 'lucide-solid/icons/x'
import { For, Show } from 'solid-js'
import { Avatar } from '../avatar/avatar.tsx'
import { Button } from '../button/button.tsx'
import { Field } from '../field/field.tsx'
import { IconButton } from '../icon-button/icon-button.tsx'
import type { Action, ThreadView, WorkStep } from '../model.ts'
import styles from './thread.module.css'

const STATUS: Record<ThreadView['state'], string> = {
  open: 'Open',
  queued: 'Queued for the agent',
  working: 'Agent working',
  agent: 'Agent answered',
  review: 'Fixed, needs your OK',
  resolved: 'Resolved',
  draft: 'Draft',
}

/**
 * One comment thread. Every message has an author, a comment is either for the agent or a
 * conversation between people, and an agent's fix waits for a human to accept it. Actions sit in
 * one small row under the last message; replying is the other way on: on a fix, "Ask again".
 */
export function Thread(props: {
  thread: ThreadView
  actions?: Action[]
  /**
   * While a canvas agent is on it: what it has done so far, newest last, and who it is when
   * there is a choice (`Agent 2 · Codex`).
   */
  work?: { steps: WorkStep[]; who?: string; onStop?: () => void } | undefined
  onReply?: (text: string) => Promise<void> | void
  onClose?: () => void
  autofocus?: boolean
}) {
  const t = () => props.thread
  return (
    <article data-ui="Thread" class={styles.thread} data-state={t().state}>
      <header class={styles.head}>
        <span class={styles.where}>
          <strong>#{t().number}</strong> {t().where}
        </span>
        <span class={styles.status}>{STATUS[t().state]}</span>
        <Show when={props.onClose}>
          <span class={styles.close}>
            <IconButton label="Close" onClick={() => props.onClose?.()}>
              <X stroke-width={1.75} aria-hidden="true" />
            </IconButton>
          </span>
        </Show>
      </header>
      <Show when={t().chips.length > 0}>
        <div class={styles.meta}>
          <For each={t().chips}>
            {(chip) => (
              <span data-kind={chip.kind}>
                <Show when={chip.kind === 'branch'}>
                  <GitBranch size={12} stroke-width={1.75} aria-hidden="true" />
                </Show>
                {chip.label}
              </span>
            )}
          </For>
        </div>
      </Show>
      <For each={t().messages}>
        {(message) => (
          <div class={styles.message} data-agent={message.by.kind === 'agent' ? '' : undefined}>
            <Avatar person={message.by} size={24} />
            <div>
              <div class={styles.who}>
                {message.by.name}
                <Show when={message.at}>
                  <time>{message.at}</time>
                </Show>
                <Show when={message.commit}>
                  <code class={styles.commit}>{message.commit}</code>
                </Show>
              </div>
              <p class={styles.body}>{message.body}</p>
            </div>
          </div>
        )}
      </For>
      <Show when={props.work}>
        {(work) => (
          <section class={styles.work} aria-live="polite" aria-label="The agent's progress">
            <header class={styles.workHead}>
              <LoaderCircle
                class={styles.spinner}
                size={14}
                stroke-width={2.25}
                aria-hidden="true"
              />
              <Show when={work().who} fallback="Working on it">
                {(who) => <>{who()} is on it</>}
              </Show>
              <Show when={work().onStop}>
                <span class={styles.stop}>
                  <Button
                    size="sm"
                    kind="quiet"
                    icon={<CircleStop stroke-width={2} aria-hidden="true" />}
                    onClick={() => work().onStop?.()}
                  >
                    Stop
                  </Button>
                </span>
              </Show>
            </header>
            <ol class={styles.steps}>
              <For each={work().steps.slice(-5)}>
                {(item) => (
                  <li data-kind={item.kind}>
                    <Show when={item.kind === 'tool'} fallback={item.text}>
                      <code>{item.text}</code>
                    </Show>
                  </li>
                )}
              </For>
            </ol>
          </section>
        )}
      </Show>
      <Show when={(props.actions ?? []).length > 0}>
        <div class={styles.actions}>
          <For each={props.actions}>
            {(action) => (
              <Button
                size="sm"
                kind={action.kind ?? 'secondary'}
                onClick={() => action.onClick?.()}
              >
                {action.label}
              </Button>
            )}
          </For>
        </div>
      </Show>
      <Show when={props.onReply}>
        <Field
          key={t().id}
          label="Reply"
          placeholder={t().state === 'review' ? 'What still needs changing…' : 'Reply, or @agent…'}
          send={t().state === 'review' ? 'Ask again' : 'Reply'}
          autofocus={props.autofocus}
          onSend={(text) => props.onReply?.(text)}
          onCancel={() => props.onClose?.()}
        />
      </Show>
    </article>
  )
}
