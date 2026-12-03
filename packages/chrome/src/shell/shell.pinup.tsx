import { defineBoard } from '@zvirb/pinup-solid'
import { Artboard } from '../artboard/artboard.tsx'
import { BoardRow, BoardSection, GroupTitle } from '../board-section/board-section.tsx'
import { CommandBar } from '../command-bar/command-bar.tsx'
import { CommentList } from '../comment-list/comment-list.tsx'
import { Composer } from '../composer/composer.tsx'
import { Cursor } from '../cursor/cursor.tsx'
import {
  commandItems,
  commentFilters,
  issues,
  minimap,
  outline,
  people,
  projectLanguages,
  projectThemes,
  threads,
} from '../fixtures.ts'
import { Flow } from '../flow/flow.tsx'
import { Highlight } from '../highlight/highlight.tsx'
import { MiniScreen } from '../mini-screen/mini-screen.tsx'
import { Minimap } from '../minimap/minimap.tsx'
import { Outline } from '../outline/outline.tsx'
import { Pin } from '../pin/pin.tsx'
import { Readability } from '../readability/readability.tsx'
import { Thread } from '../thread/thread.tsx'
import { Toolbar } from '../toolbar/toolbar.tsx'
import { Shell } from './shell.tsx'

type State = 'overview' | 'commenting' | 'drafting' | 'checks' | 'jump'

const [review, empty, composer] = threads

/** The canvas as a reviewer sees it, from the same components the live canvas is built from. */
function Canvas(props: { state: State }) {
  const is = (...states: State[]) => states.includes(props.state)
  return (
    <Shell
      commenting={is('commenting', 'drafting')}
      toolbar={
        <Toolbar
          name="Chirp"
          branch="feat/feed"
          themes={projectThemes}
          theme="light"
          languages={projectLanguages}
          language="en"
          failing={2}
          checking={is('checks')}
          zoom={0.62}
          mode="light"
          people={[people.ieva, people.marta, people.agent]}
          commenting={is('commenting', 'drafting')}
          open={3}
          panelOpen
        />
      }
      left={
        is('checks') ? (
          <Readability tokens={[]} issues={issues} onClose={() => {}} />
        ) : (
          <Outline groups={outline} active="feed" />
        )
      }
      right={
        <CommentList
          threads={threads.filter((t) => t.state !== 'resolved')}
          branch="feat/feed"
          filters={commentFilters}
          filter="open"
          current={is('commenting') ? review?.id : null}
        />
      }
      minimap={<Minimap {...minimap} />}
      scrim={is('jump') ? <CommandBar query="feed" items={commandItems} /> : undefined}
    >
      <div style={{ display: 'grid', gap: 'var(--pu-space-4)', padding: '88px 0 0 300px' }}>
        <GroupTitle name="Screens" />
        <BoardSection
          title="Feed"
          note="Home timeline. One component, two devices: the layout switches by container width."
          source="packages/ui/src/feed-screen/feed-screen.pinup.tsx"
          onSource={() => {}}
        >
          <BoardRow>
            <Artboard
              title="Desktop"
              size="1280 × 860"
              width={430}
              height={290}
              onPlay={() => {}}
              selected={is('commenting', 'drafting')}
              raised={is('commenting', 'drafting')}
              overlay={
                <>
                  {is('commenting', 'drafting') && (
                    <Highlight label="PostCard" box={{ x: 120, y: 6, width: 306, height: 62 }} />
                  )}
                  <span style={{ left: '190px', top: '52px' }}>
                    {review && (
                      <Pin state={review.state} number={review.number} active={is('commenting')} />
                    )}
                  </span>
                  {is('drafting') && (
                    <span style={{ left: '300px', top: '40px' }}>
                      <Pin state="draft" />
                      <div style={{ position: 'absolute', top: '32px', left: '0' }}>
                        <Composer where="Screen:Feed › PostCard" />
                      </div>
                    </span>
                  )}
                  <span style={{ left: '300px', top: '200px' }}>
                    <Cursor person={people.ieva} />
                  </span>
                  {is('commenting') && review && (
                    <div style={{ left: '190px', top: '88px' }}>
                      <Thread
                        thread={review}
                        onReply={() => {}}
                        onClose={() => {}}
                        actions={[{ label: 'Approve', kind: 'primary' }]}
                      />
                    </div>
                  )}
                </>
              }
            >
              <MiniScreen kind="feed-desktop" />
            </Artboard>
            <Artboard title="Mobile" size="390 × 844" width={140} height={290} onPlay={() => {}}>
              <MiniScreen kind="feed-mobile" />
            </Artboard>
            <Artboard
              title="Empty"
              note="No follows yet"
              size="390 × 844"
              width={140}
              height={290}
              onPlay={() => {}}
              overlay={
                <>
                  <span style={{ left: '96px', top: '120px' }}>
                    {empty && <Pin state={empty.state} number={empty.number} />}
                  </span>
                  <span style={{ left: '40px', top: '210px' }}>
                    <Cursor person={people.agent} note="on #5" />
                  </span>
                </>
              }
            >
              <MiniScreen kind="empty-a" />
            </Artboard>
            <Flow label="tap a post" length={80} />
            <Artboard
              title="Post"
              size="390 × 844"
              width={140}
              height={290}
              onPlay={() => {}}
              overlay={
                <span style={{ left: '110px', top: '250px' }}>
                  {composer && <Pin state={composer.state} number={composer.number} />}
                </span>
              }
            >
              <MiniScreen kind="post" />
            </Artboard>
          </BoardRow>
        </BoardSection>
      </div>
    </Shell>
  )
}

export default defineBoard({
  title: 'The canvas',
  group: 'Canvas',
  note: 'Pinup itself, from the components the live canvas is built from. Edit one and both change.',
  order: 0,
  artboards: [
    {
      id: 'overview',
      title: 'Overview',
      device: 'desktop',
      render: () => <Canvas state="overview" />,
    },
    {
      id: 'commenting',
      title: 'Commenting: a fix waiting for review',
      device: 'desktop',
      render: () => <Canvas state="commenting" />,
    },
    {
      id: 'drafting',
      title: 'A new comment',
      device: 'desktop',
      render: () => <Canvas state="drafting" />,
    },
    {
      id: 'checks',
      title: 'Checks open',
      device: 'desktop',
      render: () => <Canvas state="checks" />,
    },
    {
      id: 'jump',
      title: 'Jump (⌘K), instead of page tabs',
      device: 'desktop',
      render: () => <Canvas state="jump" />,
    },
  ],
})
