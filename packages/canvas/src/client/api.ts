// The comments file as served by the dev server (../server.ts). Reloaded whenever the file
// changes on disk, so an agent's replies appear at once.
import { hot } from 'virtual:pinup'
import type { Anchor, CommentFile, Status } from '@zvirb/pinup-core'
import { available, file } from './state.ts'

const API = '/__pinup/comments'

export async function load(): Promise<void> {
  try {
    const response = await fetch(`${API}`)
    if (!response.ok) throw new Error(String(response.status))
    file.set((await response.json()) as CommentFile)
    available.set(true)
  } catch {
    available.set(false)
  }
}

async function call(method: string, path: string, body?: unknown): Promise<void> {
  const init: RequestInit = { method, headers: { 'Content-Type': 'application/json' } }
  if (body !== undefined) init.body = JSON.stringify(body)
  const response = await fetch(`${API}${path}`, init)
  const data = (await response.json()) as CommentFile & { error?: string }
  if (!response.ok) throw new Error(data.error ?? `comments: ${response.status}`)
  file.set(data)
}

export async function create(body: string, anchor: Anchor): Promise<string | undefined> {
  const before = new Set(file.get().comments.map((comment) => comment.id))
  await call('POST', '', { body, anchor })
  return file.get().comments.find((comment) => !before.has(comment.id))?.id
}
export const reply = (id: string, body: string) => call('POST', `/${id}/replies`, { body })
export const setStatus = (id: string, status: Status) => call('PATCH', `/${id}`, { status })
export const remove = (id: string) => call('DELETE', `/${id}`)

hot?.on('pinup:comments', () => void load())
