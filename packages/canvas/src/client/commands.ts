// ⌘K items and filtering: boards, artboards, comments, mounted `data-ui` components and canvas
// actions, ranked so typing a few letters lands on the right target.
import type { CommandItem } from '@zvirb/pinup-chrome'
import type { ClientConfig, DesignComment } from '@zvirb/pinup-core'
import type { LoadedBoard } from './mount.ts'
import { ALL } from './state.ts'

export interface ComponentHit {
  name: string
  boards: string[]
  selector: string
}

export interface CommandSource {
  config: ClientConfig
  boards: LoadedBoard[]
  comments: DesignComment[]
  components: ComponentHit[]
  mode: 'light' | 'dark'
}

/** Discovers `[data-ui]` components currently mounted inside artboards on the board. */
export function scanComponents(world: ParentNode, boards: LoadedBoard[]): ComponentHit[] {
  const titles = new Map(boards.map((b) => [b.id, b.board.title]))
  const byName = new Map<string, { boards: Set<string>; selector: string }>()
  for (const frame of world.querySelectorAll<HTMLElement>('[data-artboard]')) {
    if (frame.dataset['branch'] !== undefined) continue
    const artboardKey = frame.dataset['artboard']
    if (artboardKey === undefined) continue
    const boardId = artboardKey.split('/')[0] ?? artboardKey
    const boardTitle = titles.get(boardId) ?? boardId
    for (const node of frame.querySelectorAll<HTMLElement>('[data-ui]')) {
      const name = node.getAttribute('data-ui')
      if (name === null || name === '') continue
      const existing = byName.get(name)
      if (existing !== undefined) {
        existing.boards.add(boardTitle)
      } else {
        const escaped = name.replaceAll('"', '\\"')
        byName.set(name, {
          boards: new Set([boardTitle]),
          selector: `[data-artboard="${artboardKey}"] [data-ui="${escaped}"]`,
        })
      }
    }
  }
  return [...byName.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, info]) => ({ name, boards: [...info.boards], selector: info.selector }))
}

export function buildCommands(source: CommandSource): CommandItem[] {
  const { config, boards, comments, components, mode } = source
  const openByBoard = new Map<string, number>()
  for (const comment of comments) {
    if (comment.status !== 'open') continue
    openByBoard.set(comment.anchor.board, (openByBoard.get(comment.anchor.board) ?? 0) + 1)
  }

  const boardItems: CommandItem[] = boards.map((loaded) => {
    const group = loaded.board.group ?? 'Boards'
    const count = loaded.board.artboards.length
    const open = openByBoard.get(loaded.id) ?? 0
    const parts = [
      group,
      `${count} ${count === 1 ? 'artboard' : 'artboards'}`,
      ...(open > 0 ? [`${open} open`] : []),
    ]
    return {
      id: `board:${loaded.id}`,
      kind: 'Board',
      title: loaded.board.title,
      detail: parts.join(' · '),
    }
  })

  const artboardItems: CommandItem[] = boards.flatMap((loaded) =>
    loaded.board.artboards.map((artboard) => {
      const device = artboard.device ? config.devices[artboard.device] : undefined
      const detail =
        device !== undefined && artboard.device !== undefined
          ? `${artboard.device.charAt(0).toUpperCase()}${artboard.device.slice(1)} ${device.width} × ${device.height}`
          : artboard.width !== undefined
            ? `${artboard.width}px wide`
            : loaded.source
      return {
        id: `artboard:${loaded.id}/${artboard.id}`,
        kind: 'Artboard',
        title: `${loaded.board.title} / ${artboard.title ?? artboard.id}`,
        detail,
      }
    }),
  )

  const commentItems: CommandItem[] = comments.map((comment, index) => {
    const num = Number.parseInt(comment.id.slice(1), 10) || index + 1
    const summary = comment.body.replace(/\s+/g, ' ').trim()
    return {
      id: `comment:${comment.id}`,
      kind: 'Comment',
      title: `#${num} ${summary}`,
      detail: `${comment.anchor.board}/${comment.anchor.artboard} · ${comment.status}`,
    }
  })

  const componentItems: CommandItem[] = components.map((hit) => ({
    id: `component:${hit.name}`,
    kind: 'Component',
    title: hit.name,
    detail: `in ${hit.boards.slice(0, 3).join(', ')}${hit.boards.length > 3 ? '…' : ''}`,
  }))

  const actionItems: CommandItem[] = [
    {
      id: 'action:fit',
      kind: 'Action',
      title: 'Fit all boards in view',
      shortcut: '1',
    },
    {
      id: 'action:comment',
      kind: 'Action',
      title: 'Toggle comment mode',
      shortcut: 'C',
    },
    {
      id: 'action:checks',
      kind: 'Action',
      title: 'Toggle readability checks',
      detail: 'Contrast, text size, target size, clipped text and names',
      shortcut: 'R',
    },
    ...(config.themes.length > 1
      ? [
          {
            id: `theme:${ALL}`,
            kind: 'Action',
            title: 'Show all themes side by side',
          },
        ]
      : []),
    ...config.themes.map((theme) => ({
      id: `theme:${theme.id}`,
      kind: 'Theme',
      title: `Theme: ${theme.label}`,
      ...(theme.description === undefined ? {} : { detail: theme.description }),
    })),
    ...(config.locales.length > 1
      ? [
          {
            id: `locale:${ALL}`,
            kind: 'Action',
            title: 'Show all languages side by side',
            shortcut: 'L',
          },
          ...config.locales.map((locale) => ({
            id: `locale:${locale.id}`,
            kind: 'Language',
            title: `Language: ${locale.label}`,
            detail: locale.id,
          })),
        ]
      : []),
    {
      id: 'action:mode',
      kind: 'Action',
      title: mode === 'light' ? 'Switch canvas to dark' : 'Switch canvas to light',
    },
    {
      id: 'action:panel',
      kind: 'Action',
      title: 'Toggle comments panel',
    },
    {
      id: 'action:agent',
      kind: 'Action',
      title: 'Configure canvas agents',
      detail: 'Pick CLI, model, pickup mode and proposal copies',
    },
  ]

  return [...boardItems, ...artboardItems, ...commentItems, ...componentItems, ...actionItems]
}

function scoreItem(item: CommandItem, terms: string[]): number {
  const title = item.title.toLowerCase()
  const detail = (item.detail ?? '').toLowerCase()
  const kind = item.kind.toLowerCase()
  const haystack = `${title} ${detail} ${kind}`
  for (const term of terms) {
    if (!haystack.includes(term)) return -1
  }
  const full = terms.join(' ')
  if (title === full) return 100
  if (title.startsWith(full)) return 80
  const words = title.split(/[\s/·:#-]+/)
  if (terms.every((t) => words.some((w) => w.startsWith(t)))) return 60
  if (title.includes(full)) return 40
  return 20
}

export function filterCommands(items: CommandItem[], query: string, limit = 40): CommandItem[] {
  const trimmed = query.trim().toLowerCase()
  if (trimmed === '') {
    return items
      .filter((item) => {
        if (item.kind === 'Comment') return item.detail?.endsWith('· open') ?? true
        return item.kind === 'Board' || item.kind === 'Comment' || item.kind === 'Action'
      })
      .slice(0, limit)
  }
  const terms = trimmed.split(/\s+/).filter(Boolean)
  return items
    .map((item, index) => ({ item, score: scoreItem(item, terms), index }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.item)
}
