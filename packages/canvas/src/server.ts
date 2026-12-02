// The comment API, served by the dev server and backed by the comments file. When the file changes
// on disk (an agent ran `pinup resolve`), open canvases are told to reload it.
//
//   GET    /__pinup/comments                   the whole file
//   POST   /__pinup/comments                   { body, anchor }   a new comment
//   POST   /__pinup/comments/<id>/replies      { body }           a reviewer's reply
//   PATCH  /__pinup/comments/<id>              { status }         open or resolved
//   DELETE /__pinup/comments/<id>
import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  addComment,
  addReply,
  type CommentFile,
  parseAnchor,
  removeComment,
  serialize,
  setStatus,
} from '@zvirb/pinup-core'
import { load, save } from '@zvirb/pinup-core/node'

export const COMMENTS_PATH = '/__pinup/comments'
export const COMMENTS_EVENT = 'pinup:comments'

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(chunk as Buffer)
  const data: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error('body must be a JSON object')
  }
  return data as Record<string, unknown>
}

function send(response: ServerResponse, status: number, body: string): void {
  response.statusCode = status
  response.setHeader('Content-Type', 'application/json')
  response.end(body)
}

const text = (body: Record<string, unknown>) =>
  typeof body['body'] === 'string' ? body['body'] : ''

/**
 * A connect-style handler, mounted at COMMENTS_PATH. `onSave` runs after every write it makes:
 * the file watcher can miss a save that lands right after another (each is a rename), and the
 * agents must not wait for the next one to notice a comment.
 */
export function commentsHandler(file: string, onSave: () => void = () => {}) {
  return (request: IncomingMessage, response: ServerResponse, next: () => void): void => {
    const url = request.url ?? '/'
    const [, id, sub] = url.split('?')[0]?.split('/') ?? []
    const method = request.method ?? 'GET'
    const write = (change: (current: CommentFile) => CommentFile) => {
      const updated = change(load(file))
      save(file, updated)
      send(response, 200, serialize(updated))
      onSave()
    }
    void (async () => {
      try {
        if (method === 'GET' && !id) return send(response, 200, serialize(load(file)))
        const body = method === 'DELETE' ? {} : await readJson(request)
        const now = new Date().toISOString()
        if (method === 'POST' && !id) {
          const anchor = parseAnchor(body['anchor'])
          return write((current) => addComment(current, { body: text(body), anchor }, now).file)
        }
        if (id && method === 'POST' && sub === 'replies') {
          return write((current) =>
            addReply(current, id, { author: 'reviewer', body: text(body) }, now),
          )
        }
        if (id && method === 'PATCH') {
          const status = body['status']
          if (status !== 'open' && status !== 'resolved')
            throw new Error('status is open or resolved')
          return write((current) => setStatus(current, id, status))
        }
        if (id && method === 'DELETE') return write((current) => removeComment(current, id))
        next()
      } catch (error) {
        send(response, 400, JSON.stringify({ error: (error as Error).message }))
      }
    })()
  }
}
