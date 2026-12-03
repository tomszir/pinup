import { describe, expect, it } from 'vitest'
import { buildCommands, filterCommands } from './commands.ts'
import type { LoadedBoard } from './mount.ts'

const boards: LoadedBoard[] = [
  {
    id: 'feed',
    source: 'packages/ui/src/feed/feed.pinup.tsx',
    board: {
      title: 'Feed',
      group: 'Screens',
      renderer: { name: 'test', mount: () => () => {} },
      artboards: [
        { id: 'desktop', title: 'Desktop', device: 'desktop', render: () => null },
        { id: 'empty', title: 'Empty', device: 'mobile', render: () => null },
      ],
    },
  },
  {
    id: 'post-card',
    source: 'packages/ui/src/post-card/post-card.pinup.tsx',
    board: {
      title: 'Post card',
      group: 'Components',
      renderer: { name: 'test', mount: () => () => {} },
      artboards: [{ id: 'default', width: 560, render: () => null }],
    },
  },
]

const source = {
  config: {
    name: 'Chirp',
    themes: [
      { id: 'light', label: 'Light', attributes: {} },
      { id: 'dark', label: 'Dark', attributes: {} },
    ],
    defaultTheme: 'light',
    devices: { desktop: { width: 1280, height: 860 }, mobile: { width: 390, height: 844 } },
    locales: [
      { id: 'en', label: 'English' },
      { id: 'lv', label: 'Latviešu' },
    ],
    defaultLocale: 'en',
    agentHint: 'pinup comments',
    adaptCss: true,
  },
  boards,
  comments: [
    {
      id: 'c2',
      status: 'open' as const,
      createdAt: '2026-12-03T10:00:00Z',
      body: 'Make the like count quieter',
      anchor: {
        board: 'post-card',
        artboard: 'default',
        source: 'packages/ui/src/post-card/post-card.pinup.tsx',
        x: 40,
        y: 20,
        component: ['PostCard'],
        element: '',
        text: '12',
        theme: 'light',
      },
      replies: [],
    },
  ],
  components: [
    { name: 'PostCard', boards: ['Feed', 'Post card'], selector: '[data-ui="PostCard"]' },
  ],
  mode: 'light' as const,
}

describe('commands', () => {
  const all = buildCommands(source)

  it('shows boards, open comments and actions before typing', () => {
    const initial = filterCommands(all, '')
    expect(initial.map((i) => i.id)).toContain('board:feed')
    expect(initial.map((i) => i.id)).toContain('comment:c2')
    expect(initial.map((i) => i.id)).toContain('action:checks')
  })

  it('ranks title matches first across artboards, components and comments', () => {
    expect(filterCommands(all, 'feed empty')[0]?.id).toBe('artboard:feed/empty')
    expect(filterCommands(all, 'PostCard')[0]?.id).toBe('component:PostCard')
    expect(filterCommands(all, '#2 quieter')[0]?.id).toBe('comment:c2')
  })
})
