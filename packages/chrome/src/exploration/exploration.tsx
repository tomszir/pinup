import Plus from 'lucide-solid/icons/plus'
import { For } from 'solid-js'
import { Artboard } from '../artboard/artboard.tsx'
import { Avatar } from '../avatar/avatar.tsx'
import { Button } from '../button/button.tsx'
import { people } from '../fixtures.ts'
import { MiniScreen } from '../mini-screen/mini-screen.tsx'
import styles from './exploration.module.css'

const OPTIONS = [
  {
    id: 'A',
    kind: 'empty-a' as const,
    note: 'Quiet: an illustration and one line.',
    votes: [people.marta],
  },
  {
    id: 'B',
    kind: 'empty-b' as const,
    note: 'Warm: a banner, suggested people to follow.',
    votes: [people.toms, people.ieva],
  },
  { id: 'C', kind: 'empty-c' as const, note: 'Useful: the composer, right there.', votes: [] },
]

/**
 * Explorations: a comment asks for options, the agent puts them side by side as their own board,
 * people vote, one person picks. Picking tells the agent to apply it and delete the rest.
 */
export function Exploration(props: { picked?: string }) {
  return (
    <section data-ui="Exploration" class={styles.explore}>
      <header class={styles.head}>
        <div>
          <h2>Empty feed</h2>
          <p>
            Exploration from <strong>#5</strong> · asked by {people.toms.name} · made by the agent
            from <code>FeedScreen</code>
          </p>
        </div>
        <span class={styles.status}>
          {props.picked ? `Picked ${props.picked}: agent applying` : 'Voting'}
        </span>
      </header>
      <div class={styles.options}>
        <For each={OPTIONS}>
          {(option) => (
            <div class={styles.option}>
              <Artboard
                title={`Option ${option.id}`}
                size="390 × 844"
                width={170}
                height={300}
                status={
                  props.picked === undefined
                    ? undefined
                    : props.picked === option.id
                      ? 'picked'
                      : 'muted'
                }
              >
                <MiniScreen kind={option.kind} />
              </Artboard>
              <p class={styles.note}>{option.note}</p>
              <div class={styles.vote}>
                <span class={styles.voters}>
                  <For each={option.votes}>{(person) => <Avatar person={person} size={20} />}</For>
                </span>
                <Button size="sm" pressed={props.picked === option.id}>
                  {props.picked === option.id ? 'Picked' : 'Pick'}
                </Button>
              </div>
            </div>
          )}
        </For>
        <button type="button" class={styles.more}>
          <Plus size={20} stroke-width={1.75} aria-hidden="true" />
          Ask for another
        </button>
      </div>
    </section>
  )
}
