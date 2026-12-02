// What the canvas draws over one artboard: its pins, the open thread or a new comment's composer,
// the comment-mode outline, and the readability boxes. In artboard pixels; the anchors
// counter-scale, so pins and popovers read the same at any zoom.

import { type Action, Composer, Cursor, Highlight, Pin, Thread } from '@zvirb/pinup-chrome'
import { type Anchor, awaitsAgent, type DesignComment, type Status } from '@zvirb/pinup-core'
import { For, type JSX, Show } from 'solid-js'
import { agentStatus } from './agent.ts'
import { create, remove, reply, setStatus } from './api.ts'
import { checks } from './checks.ts'
import { allLocales, allThemes, themeLabels } from './data.ts'
import { draft, openId } from './state.ts'
import { agentNamed, numberOf, stateOf, toThread, whereOf } from './thread-view.ts'
import { live } from './use.ts'

const stop = (event: Event) => event.stopPropagation()

/** With one theme (or language) on show, an artboard shows once, whatever theme it was pinned in. */
export function inLayer(key: string, anchor: Anchor): boolean {
  const [board, artboard, theme, locale] = key.split('|')
  return (
    board === anchor.board &&
    artboard === anchor.artboard &&
    (!allThemes() || theme === anchor.theme) &&
    (!allLocales() || locale === (anchor.locale ?? live.current().config.defaultLocale))
  )
}

const shown = (comment: DesignComment) =>
  comment.status !== 'resolved' || live.showResolved() || live.openId() === comment.id

/** Whether this layer has a popover open: its artboard is raised over its neighbours. */
export function raised(key: string): boolean {
  if (live.draft()?.key === key) return true
  const id = live.openId()
  const open = id === null ? undefined : live.file().comments.find((c) => c.id === id)
  return open !== undefined && inLayer(key, open.anchor)
}

function At(props: { x: number; y: number; open?: boolean; children: JSX.Element }) {
  return (
    <span
      class="pu-anchor"
      data-open={props.open ? '' : undefined}
      style={{ left: `${props.x}px`, top: `${props.y}px` }}
    >
      {props.children}
    </span>
  )
}

/**
 * A thread's buttons. An agent's answer is approved, not "resolved"; a change waiting in its own
 * copy is approved into the project, or discarded. A comment no agent is on (manual mode, or it
 * was stopped) can be sent to one, and to any backend that can run.
 */
function actionsFor(
  comment: DesignComment,
  on: { setStatus: (status: Status) => void; remove: () => void },
): Action[] {
  if (comment.status === 'resolved') {
    return [{ label: 'Reopen', onClick: () => on.setStatus('open') }]
  }
  const answered = comment.replies.at(-1)?.author === 'agent'
  const status = agentStatus.status()
  const idle = agentStatus.of(comment.id) === undefined
  const proposal = agentStatus.proposal(comment.id)
  const send = agentStatus.enabled() && idle && (status?.send === 'manual' || awaitsAgent(comment))
  const backends = agentStatus.available()
  const sends: Action[] = !send
    ? []
    : backends.length <= 1
      ? [{ label: 'Send to agent', onClick: () => agentStatus.send(comment.id) }]
      : backends.map((backend) => ({
          label: `Send to ${backend.label}`,
          onClick: () => agentStatus.send(comment.id, backend.name),
        }))
  const decide: Action[] =
    proposal !== undefined && idle
      ? [
          { label: 'Approve', kind: 'primary', onClick: () => agentStatus.approve(comment.id) },
          {
            label: 'Discard change',
            kind: 'quiet',
            onClick: () => agentStatus.discard(comment.id),
          },
        ]
      : [
          {
            label: answered ? 'Approve' : 'Resolve',
            kind: 'primary',
            onClick: () => on.setStatus('resolved'),
          },
        ]
  return [...decide, ...sends, { label: 'Delete', kind: 'danger', onClick: on.remove }]
}

export function Layer(props: { layer: string }) {
  // Ids, not comment objects: a reload of the file (an agent replied) updates threads in place,
  // so a half-typed reply keeps its focus.
  const ids = () =>
    live
      .file()
      .comments.filter((c) => inLayer(props.layer, c.anchor) && shown(c))
      .map((c) => c.id)
  const byId = (id: string) => live.file().comments.find((c) => c.id === id)
  const hover = () => (live.commenting() && live.hover()?.key === props.layer ? live.hover() : null)
  /** The comments agents are on, when pinned here: each agent's cursor sits by its pin. */
  const working = () =>
    (agentStatus.status()?.workers ?? []).flatMap((worker) => {
      const id = worker.current?.id
      const comment = id === undefined ? undefined : byId(id)
      return comment !== undefined && inLayer(props.layer, comment.anchor)
        ? [{ worker, comment }]
        : []
    })
  const behindPlayer = () => live.playing() !== null && !props.layer.endsWith('|play')
  const pending = () => {
    const d = live.draft()
    return d !== null && d.key === props.layer ? d : null
  }

  return (
    <>
      <Show when={hover()}>{(h) => <Highlight label={h().label} box={h().box} />}</Show>
      <For each={checks.boxes(props.layer)}>
        {(issue) => (
          <div
            class="pu-audit-box"
            data-level={issue.level}
            title={checks.label(issue)}
            style={{
              left: `${issue.box.x}px`,
              top: `${issue.box.y}px`,
              width: `${issue.box.width}px`,
              height: `${issue.box.height}px`,
            }}
          />
        )}
      </For>
      <For each={ids()}>
        {(id) => (
          <Show when={byId(id)}>
            {(comment) => {
              // Played, the thread opens on the player only: one composer, one focus.
              const open = () => live.openId() === id && !behindPlayer()
              return (
                <At x={comment().anchor.x} y={comment().anchor.y} open={open()}>
                  <Pin
                    state={stateOf(comment())}
                    number={numberOf(comment())}
                    active={open()}
                    onClick={() => openId.set(open() ? null : id)}
                  />
                  <Show when={open()}>
                    <div class="pu-popover" onPointerDown={stop} onWheel={stop}>
                      <Thread
                        thread={toThread(comment(), themeLabels())}
                        autofocus
                        onReply={(text) => reply(id, text)}
                        onClose={() => openId.set(null)}
                        work={(() => {
                          const worker = agentStatus.workerOn(id)
                          if (worker === undefined) return undefined
                          const several =
                            (agentStatus.status()?.workers.length ?? 0) > 1 ||
                            agentStatus.available().length > 1
                          return {
                            steps: worker.current?.steps ?? [],
                            ...(several ? { who: agentStatus.who(worker) } : {}),
                            onStop: () => agentStatus.stop(id),
                          }
                        })()}
                        actions={actionsFor(comment(), {
                          setStatus: (status) => void setStatus(id, status),
                          remove: () => {
                            openId.set(null)
                            void remove(id)
                          },
                        })}
                      />
                    </div>
                  </Show>
                </At>
              )
            }}
          </Show>
        )}
      </For>
      <For each={working()}>
        {(on) => (
          <At x={on.comment.anchor.x + 14} y={on.comment.anchor.y + 10}>
            <Cursor
              person={agentNamed(on.worker.name, on.worker.id)}
              note={`on #${numberOf(on.comment)}`}
            />
          </At>
        )}
      </For>
      <Show when={pending()}>
        {(anchor) => (
          <At x={anchor().x} y={anchor().y} open>
            <Pin state="draft" />
            <div class="pu-popover" onPointerDown={stop} onWheel={stop}>
              <Composer
                where={whereOf(anchor())}
                autofocus
                onSend={async (text) => {
                  const id = await create(text, anchor())
                  draft.set(null)
                  if (id !== undefined) openId.set(id)
                }}
                onCancel={() => draft.set(null)}
              />
            </div>
          </At>
        )}
      </Show>
    </>
  )
}
