import { For, Match, Switch } from 'solid-js'
import styles from './mini-screen.module.css'

export type MiniKind = 'feed-desktop' | 'feed-mobile' | 'post' | 'empty-a' | 'empty-b' | 'empty-c'

/** A stand-in for a project's real artboard content, drawn small. */
export function MiniScreen(props: { kind: MiniKind }) {
  const posts = (n: number) => (
    <For each={Array.from({ length: n })}>
      {(_, i) => (
        <div class={styles.post}>
          <span class={styles.avatar} />
          <span class={styles.lines}>
            <span style={{ width: '40%' }} />
            <span style={{ width: `${88 - i() * 9}%` }} />
            <span style={{ width: `${60 - i() * 7}%` }} />
          </span>
        </div>
      )}
    </For>
  )
  return (
    <div data-ui="MiniScreen" class={styles.mini} data-kind={props.kind}>
      <Switch>
        <Match when={props.kind === 'feed-desktop'}>
          <div class={styles.desktop}>
            <div class={styles.nav}>
              <span class={styles.logo} />
              <span class={styles.cta} />
            </div>
            <div>{posts(4)}</div>
          </div>
        </Match>
        <Match when={props.kind === 'feed-mobile' || props.kind === 'post'}>
          <div class={styles.bar}>
            <span class={styles.logo} />
            <span class={styles.cta} />
          </div>
          {props.kind === 'post' ? (
            <div class={styles.detail}>
              <span class={styles.title} />
              <span class={styles.lines}>
                <span style={{ width: '92%' }} />
                <span style={{ width: '86%' }} />
                <span style={{ width: '90%' }} />
                <span style={{ width: '54%' }} />
              </span>
              {posts(2)}
            </div>
          ) : (
            posts(5)
          )}
        </Match>
        <Match when={props.kind.startsWith('empty')}>
          <div class={styles.bar}>
            <span class={styles.logo} />
            <span class={styles.cta} />
          </div>
          <div class={styles.empty}>
            <span class={styles.art} />
            <span class={styles.lines} style={{ 'justify-items': 'center' }}>
              <span style={{ width: '70%' }} />
              <span style={{ width: '50%' }} />
            </span>
            <span class={styles.cta} />
          </div>
        </Match>
      </Switch>
    </div>
  )
}
