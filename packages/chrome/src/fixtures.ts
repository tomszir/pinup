// Made-up review data for the chrome's own boards, in the shapes of ./model.ts.
import type {
  CheckedView,
  CommandItem,
  IssueView,
  Option,
  OutlineGroup,
  Person,
  ThreadView,
  TokenIssue,
  WorkStep,
} from './model.ts'

export const people = {
  toms: { id: 'toms', name: 'Toms', kind: 'human', color: 'var(--pu-color-person-1)' },
  ieva: { id: 'ieva', name: 'Ieva K', kind: 'human', color: 'var(--pu-color-person-2)' },
  marta: { id: 'marta', name: 'Marta', kind: 'human', color: 'var(--pu-color-person-3)' },
  agent: { id: 'agent', name: 'Agent', kind: 'agent', color: 'var(--pu-color-agent)' },
} satisfies Record<string, Person>

const p = people

export const threads: ThreadView[] = [
  {
    id: 'c4',
    number: 4,
    state: 'review',
    where: 'Screen:Feed › PostCard › Button',
    chips: [
      { label: 'Light' },
      { label: 'feat/feed', kind: 'branch' },
      { label: 'for agent', kind: 'agent' },
    ],
    messages: [
      {
        by: p.ieva,
        at: '10:42',
        body: 'The like count reads like a button label. Make it quieter than the post text.',
      },
      {
        by: p.agent,
        at: '10:44',
        commit: 'a3f9c21',
        body: 'Like is now a ghost button at 13px with the count in ink-2. Light and dark both hold 4.5:1.',
      },
    ],
  },
  {
    id: 'c5',
    number: 5,
    state: 'open',
    where: 'Screen:Feed (empty)',
    chips: [
      { label: 'Dark' },
      { label: 'feat/feed', kind: 'branch' },
      { label: 'for agent', kind: 'agent' },
    ],
    messages: [
      {
        by: p.toms,
        at: '10:51',
        body: 'Try three directions for the empty feed. Something warmer than a blank list.',
      },
    ],
  },
  {
    id: 'c6',
    number: 6,
    state: 'agent',
    where: 'Screen:Compose › Composer',
    chips: [{ label: 'Light' }, { label: 'main', kind: 'branch' }],
    messages: [
      { by: p.marta, at: '11:03', body: 'Does the composer need a character count?' },
      {
        by: p.agent,
        at: '11:04',
        body: 'The spec caps posts at 500. I can show it past 400. Want that?',
      },
    ],
  },
  {
    id: 'c3',
    number: 3,
    state: 'resolved',
    where: 'Avatar',
    chips: [{ label: 'Light' }, { label: 'main', kind: 'branch' }],
    messages: [
      { by: p.toms, at: 'Yesterday', body: 'Avatar initials are too heavy.' },
      {
        by: p.agent,
        at: 'Yesterday',
        commit: '9be01d4',
        body: 'Weight 700 to 600, size 14 to 13.',
      },
    ],
  },
]

const board = (id: string, title: string, artboards: string[], comments = 0, changed = false) => ({
  id,
  title,
  artboards: artboards.map((name) => ({ id: name.toLowerCase(), title: name })),
  comments,
  changed,
})

export const outline: OutlineGroup[] = [
  {
    name: 'Screens',
    boards: [
      board('feed', 'Feed', ['Desktop', 'Mobile', 'Empty'], 2, true),
      board('post', 'Post', ['Desktop', 'Mobile']),
      board('compose', 'Compose', ['Mobile', 'Sheet'], 1),
    ],
  },
  {
    name: 'Components',
    boards: [
      board('button', 'Button', ['Variants']),
      board('post-card', 'Post card', ['Default', 'Narrow'], 1, true),
      board('avatar', 'Avatar', ['Sizes']),
    ],
  },
  {
    name: 'Explorations',
    boards: [board('empty-feed', 'Empty feed (#5)', ['A', 'B', 'C'], 0, true)],
  },
]

export const projectThemes: Option[] = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'all', label: 'All themes', title: 'Every artboard in every theme' },
]

export const projectLanguages: Option[] = [
  { id: 'en', label: 'English', lang: 'en' },
  { id: 'lv', label: 'Latviešu', lang: 'lv' },
  { id: 'de', label: 'Deutsch', lang: 'de' },
  { id: 'all', label: 'All languages' },
]

export const issues: IssueView[] = [
  {
    key: 'i1',
    kind: 'Contrast',
    level: 'error',
    where: 'feed/desktop · Dark · en',
    message: 'Like count is 3.1:1 on surface-2 (needs 4.5:1). Use ink-2, not ink-3.',
  },
  {
    key: 'i2',
    kind: 'Clipped text',
    level: 'error',
    where: 'compose/mobile · Light · de',
    message: '"Veröffentlichen" is cut off by the button. Let the label wrap.',
    pinned: true,
  },
  {
    key: 'i3',
    kind: 'Line length',
    level: 'warn',
    where: 'post/desktop · Light · en',
    message: 'About 104 characters a line. Cap reading text at 65ch.',
  },
]

export const work: WorkStep[] = [
  { kind: 'tool', text: 'Read packages/ui/src/post-card/post-card.tsx' },
  { kind: 'text', text: 'The like count uses ink-3 on surface-2, which is 3.1:1 in dark.' },
  { kind: 'tool', text: 'Edit packages/ui/src/post-card/post-card.module.css' },
  { kind: 'tool', text: '$ pnpm check' },
]

export const tokenIssues: TokenIssue[] = [
  {
    theme: 'dark',
    message: 'color.ink-3 on color.surface-2: 3.90:1, needs 4.5:1 for text (#7d828c on #2a2d33)',
    pair: {
      fg: { name: 'ink-3', value: '#7d828c' },
      bg: { name: 'surface-2', value: '#2a2d33' },
      ratio: 3.9,
      min: 4.5,
      use: 'text',
    },
  },
  {
    theme: 'light',
    message:
      'color.line-strong on color.surface: 2.61:1, needs 3:1 for a control edge (#a3a8b0 on #ffffff)',
    pair: {
      fg: { name: 'line-strong', value: '#a3a8b0' },
      bg: { name: 'surface', value: '#ffffff' },
      ratio: 2.61,
      min: 3,
      use: 'a control edge',
    },
  },
  { message: 'missing color.focus' },
]

export const checked: CheckedView = {
  artboards: 24,
  themes: 2,
  languages: 3,
  rules: [
    'Contrast',
    'Text size',
    'Target size',
    'Clipped text',
    'Line length',
    'Names',
    'Alt text',
  ],
}

export const commentFilters: Option[] = [
  { id: 'open', label: 'Open' },
  { id: 'mine', label: 'Your turn' },
  { id: 'all', label: 'All' },
]

export const minimap = {
  groups: [
    { label: 'Screens', x: 0.06, y: 0.1, width: 0.6, height: 0.3 },
    { label: 'Components', x: 0.06, y: 0.48, width: 0.4, height: 0.22 },
    { label: 'Explorations', x: 0.06, y: 0.76, width: 0.7, height: 0.16 },
  ],
  pins: [
    { x: 0.3, y: 0.22 },
    { x: 0.55, y: 0.2 },
  ],
  view: { x: 0.03, y: 0.06, width: 0.7, height: 0.4 },
}

export const commandItems: CommandItem[] = [
  { id: 'board:feed', kind: 'Board', title: 'Feed', detail: 'Screens · 3 artboards · 2 comments' },
  {
    id: 'artboard:feed/empty',
    kind: 'Artboard',
    title: 'Feed / Empty',
    detail: 'Mobile 390 × 844',
  },
  {
    id: 'comment:c5',
    kind: 'Comment',
    title: '#5 Try three directions for the empty feed',
    detail: 'Toms · for agent',
  },
  {
    id: 'component:FeedScreen',
    kind: 'Component',
    title: 'FeedScreen',
    detail: 'in Feed',
  },
  {
    id: 'action:checks',
    kind: 'Action',
    title: 'Toggle readability checks',
    detail: 'Contrast, sizes, clipped text and names',
    shortcut: 'R',
  },
]
