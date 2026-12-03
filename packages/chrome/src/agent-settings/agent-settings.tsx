import Check from 'lucide-solid/icons/check'
import SlidersHorizontal from 'lucide-solid/icons/sliders-horizontal'
import { For, Show } from 'solid-js'
import type { AgentMode, AgentSettingsView, AgentWorkflow } from '../model.ts'
import styles from './agent-settings.module.css'

const MODES: { id: AgentMode; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'manual', label: 'Manual' },
  { id: 'auto', label: 'Auto' },
]

const WORKFLOWS: { id: AgentWorkflow; label: string; title: string }[] = [
  { id: 'tree', label: 'In place', title: 'One agent edits your files directly' },
  { id: '1', label: '1 copy', title: 'One proposal worktree at a time' },
  { id: '2', label: '2 copies', title: 'Up to 2 parallel proposal worktrees' },
  { id: '3', label: '3 copies', title: 'Up to 3 parallel proposal worktrees' },
]

/**
 * In-canvas agent controls in the Comments footer: replaces pinup.local.ts and pinup doctor with
 * live CLI health checks, mode, model and proposal concurrency.
 */
export function AgentSettings(props: {
  settings: AgentSettingsView
  open?: boolean
  onToggle?: () => void
  onMode?: (mode: AgentMode) => void
  onBackend?: (name: string) => void
  onModel?: (model: string) => void
  onWorkflow?: (workflow: AgentWorkflow) => void
}) {
  const s = () => props.settings
  const commitModel = (value: string) => {
    const trimmed = value.trim()
    if (trimmed !== s().model) props.onModel?.(trimmed)
  }

  return (
    <div data-ui="AgentSettings" class={styles.agent}>
      <div class={styles.bar}>
        <span class={styles.status}>
          <span
            class={styles.dot}
            data-on={s().mode !== 'off' ? '' : undefined}
            aria-hidden="true"
          />
          <span class={styles.summary}>{s().summary}</span>
        </span>
        <button
          type="button"
          class={styles.toggle}
          aria-expanded={props.open ?? false}
          onClick={() => props.onToggle?.()}
        >
          <SlidersHorizontal size={12} stroke-width={2} aria-hidden="true" />
          Agent
        </button>
      </div>
      <Show when={s().error}>
        {(error) => (
          <p class={styles.error} role="alert">
            {error()}
          </p>
        )}
      </Show>
      <Show
        when={props.open}
        fallback={
          <Show when={s().mode !== 'off' ? s().guard : undefined}>
            {(guard) => <p class={styles.note}>{guard()}.</p>}
          </Show>
        }
      >
        <div class={styles.panel}>
          <fieldset class={styles.group}>
            <legend class={styles.groupLabel}>Pickup</legend>
            <div class={styles.pills}>
              <For each={MODES}>
                {(mode) => (
                  <button
                    type="button"
                    class={styles.pill}
                    aria-pressed={s().mode === mode.id}
                    onClick={() => props.onMode?.(mode.id)}
                  >
                    {mode.label}
                  </button>
                )}
              </For>
            </div>
          </fieldset>
          <Show when={s().backends.length > 0}>
            <fieldset class={styles.group}>
              <legend class={styles.groupLabel}>CLI</legend>
              <div class={styles.backends}>
                <For each={s().backends}>
                  {(backend) => {
                    const selected = () => s().backend === backend.name
                    return (
                      <button
                        type="button"
                        class={styles.backend}
                        aria-pressed={selected()}
                        disabled={!backend.ok && !selected()}
                        onClick={() => props.onBackend?.(backend.name)}
                      >
                        <span class={styles.check} aria-hidden="true">
                          <Show when={selected()}>
                            <Check size={14} stroke-width={2.25} />
                          </Show>
                        </span>
                        <span>{backend.label}</span>
                        <Show when={backend.detail}>
                          {(detail) => (
                            <span
                              class={styles.backendDetail}
                              data-ok={backend.ok ? '' : undefined}
                            >
                              {detail()}
                            </span>
                          )}
                        </Show>
                      </button>
                    )
                  }}
                </For>
              </div>
            </fieldset>
          </Show>
          <fieldset class={styles.group}>
            <legend class={styles.groupLabel}>Changes</legend>
            <div class={styles.pills}>
              <For each={WORKFLOWS}>
                {(item) => (
                  <button
                    type="button"
                    class={styles.pill}
                    title={item.title}
                    aria-pressed={s().workflow === item.id}
                    onClick={() => props.onWorkflow?.(item.id)}
                  >
                    {item.label}
                  </button>
                )}
              </For>
            </div>
          </fieldset>
          <label class={styles.model}>
            <span class={styles.groupLabel}>Model</span>
            <input
              type="text"
              spellcheck={false}
              autocomplete="off"
              placeholder="CLI default (e.g. sonnet, gpt-5.5)"
              value={s().model}
              onBlur={(event) => commitModel(event.currentTarget.value)}
              onKeyDown={(event) => {
                event.stopPropagation()
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitModel(event.currentTarget.value)
                }
              }}
            />
          </label>
          <Show when={s().guard}>{(guard) => <p class={styles.note}>{guard()}.</p>}</Show>
        </div>
      </Show>
    </div>
  )
}
