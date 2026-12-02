// Review comments: pinned to an element on an artboard, written by a reviewer, answered and
// resolved by an agent. Stored as one JSON file (design/comments.json by default) so an agent can
// read it without the canvas running. Pure functions only: the canvas, the dev server and the CLI
// share them.

export type Status = 'open' | 'resolved'
export type Author = 'reviewer' | 'agent'

/** Where a comment points. Enough for an agent to find the code without seeing the canvas. */
export interface Anchor {
  /** Board id, e.g. `button` (from `button.pinup.tsx`). */
  board: string
  /** Artboard id inside the board, e.g. `variants`. Board + artboard ids stay stable. */
  artboard: string
  /** The board file, relative to the project root: where an agent starts looking. */
  source: string
  /** Pin position in artboard pixels (unaffected by zoom). */
  x: number
  y: number
  /**
   * The `data-ui` names from the artboard down to the element, outermost first:
   * `["Screen:Home", "Post", "Receipt"]`. The project's AGENTS.md says where each name lives.
   */
  component: string[]
  /** A short CSS path from the nearest component root to the element itself. */
  element: string
  /** The element's visible text, trimmed to a short snippet. */
  text: string
  /** The theme id it was seen in. */
  theme: string
  /** The language it was seen in, when the project has locales. */
  locale?: string
}

export interface Reply {
  author: Author
  body: string
  at: string
  /**
   * Which agent wrote it, when there are several or a choice of CLIs: `Agent 2 · Codex`.
   * Optional and additive, so version-1 files without it still read.
   */
  agent?: string
}

export interface DesignComment {
  id: string
  status: Status
  createdAt: string
  body: string
  anchor: Anchor
  replies: Reply[]
}

export interface CommentFile {
  version: 1
  comments: DesignComment[]
}

export const emptyFile = (): CommentFile => ({ version: 1, comments: [] })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const str = (value: unknown, field: string): string => {
  if (typeof value !== 'string') throw new Error(`${field} must be a string`)
  return value
}

const num = (value: unknown, field: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value))
    throw new Error(`${field} must be a number`)
  return value
}

export function parseAnchor(value: unknown): Anchor {
  if (!isRecord(value)) throw new Error('anchor must be an object')
  const component = value['component']
  if (!Array.isArray(component) || !component.every((name) => typeof name === 'string')) {
    throw new Error('anchor.component must be a list of names')
  }
  return {
    board: str(value['board'], 'anchor.board'),
    artboard: str(value['artboard'], 'anchor.artboard'),
    source: str(value['source'], 'anchor.source'),
    x: num(value['x'], 'anchor.x'),
    y: num(value['y'], 'anchor.y'),
    component,
    element: str(value['element'], 'anchor.element'),
    text: str(value['text'], 'anchor.text'),
    theme: str(value['theme'], 'anchor.theme'),
    ...(typeof value['locale'] === 'string' ? { locale: value['locale'] } : {}),
  }
}

function parseReply(value: unknown): Reply {
  if (!isRecord(value)) throw new Error('reply must be an object')
  const author = value['author']
  if (author !== 'reviewer' && author !== 'agent')
    throw new Error('reply.author is reviewer or agent')
  return {
    author,
    body: str(value['body'], 'reply.body'),
    at: str(value['at'], 'reply.at'),
    ...(typeof value['agent'] === 'string' ? { agent: value['agent'] } : {}),
  }
}

/** Parses and validates a comments file; throws with the first problem found. */
export function parseFile(text: string): CommentFile {
  const data: unknown = JSON.parse(text)
  if (!isRecord(data) || data['version'] !== 1 || !Array.isArray(data['comments'])) {
    throw new Error('not a comments file (version 1)')
  }
  return {
    version: 1,
    comments: data['comments'].map((value: unknown) => {
      if (!isRecord(value)) throw new Error('comment must be an object')
      const status = value['status']
      if (status !== 'open' && status !== 'resolved') throw new Error('status is open or resolved')
      const replies = value['replies']
      return {
        id: str(value['id'], 'id'),
        status,
        createdAt: str(value['createdAt'], 'createdAt'),
        body: str(value['body'], 'body'),
        anchor: parseAnchor(value['anchor']),
        replies: Array.isArray(replies) ? replies.map(parseReply) : [],
      }
    }),
  }
}

export const serialize = (file: CommentFile): string => `${JSON.stringify(file, null, 2)}\n`

/** The next id: `c1`, `c2`, … Never reused, even after a delete, while higher ids remain. */
export function nextId(file: CommentFile): string {
  const highest = file.comments.reduce((max, comment) => {
    const n = Number.parseInt(comment.id.slice(1), 10)
    return Number.isNaN(n) ? max : Math.max(max, n)
  }, 0)
  return `c${highest + 1}`
}

function update(
  file: CommentFile,
  id: string,
  change: (comment: DesignComment) => DesignComment,
): CommentFile {
  if (!file.comments.some((comment) => comment.id === id)) throw new Error(`no comment ${id}`)
  return {
    ...file,
    comments: file.comments.map((comment) => (comment.id === id ? change(comment) : comment)),
  }
}

export function addComment(
  file: CommentFile,
  input: { body: string; anchor: Anchor },
  now: string,
): { file: CommentFile; comment: DesignComment } {
  const body = input.body.trim()
  if (body === '') throw new Error('a comment needs some text')
  const comment: DesignComment = {
    id: nextId(file),
    status: 'open',
    createdAt: now,
    body,
    anchor: input.anchor,
    replies: [],
  }
  return { file: { ...file, comments: [...file.comments, comment] }, comment }
}

export function addReply(
  file: CommentFile,
  id: string,
  reply: { author: Author; body: string; agent?: string | undefined },
  now: string,
): CommentFile {
  const body = reply.body.trim()
  if (body === '') throw new Error('a reply needs some text')
  const by = reply.author === 'agent' && reply.agent ? { agent: reply.agent } : {}
  return update(file, id, (comment) => ({
    ...comment,
    replies: [...comment.replies, { author: reply.author, body, at: now, ...by }],
  }))
}

export function setStatus(file: CommentFile, id: string, status: Status): CommentFile {
  return update(file, id, (comment) => ({ ...comment, status }))
}

export function removeComment(file: CommentFile, id: string): CommentFile {
  if (!file.comments.some((comment) => comment.id === id)) throw new Error(`no comment ${id}`)
  return { ...file, comments: file.comments.filter((comment) => comment.id !== id) }
}

/** One comment as a few lines of plain text, for an agent's terminal. */
export function describe(comment: DesignComment): string {
  const { anchor } = comment
  const where = anchor.component.length > 0 ? anchor.component.join(' > ') : '(artboard)'
  const lines = [
    `${comment.id} [${comment.status}] ${anchor.board}/${anchor.artboard} @ ${Math.round(anchor.x)},${Math.round(anchor.y)} (${anchor.theme}${anchor.locale ? `, ${anchor.locale}` : ''})`,
    `  file: ${anchor.source}`,
    `  on: ${where}${anchor.element === '' ? '' : ` :: ${anchor.element}`}`,
  ]
  if (anchor.text !== '') lines.push(`  text: "${anchor.text}"`)
  lines.push(`  says: ${comment.body}`)
  for (const reply of comment.replies) lines.push(`  ${reply.agent ?? reply.author}: ${reply.body}`)
  return lines.join('\n')
}
