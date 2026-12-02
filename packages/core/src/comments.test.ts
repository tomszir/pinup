import { expect, describe as group, it } from 'vitest'
import {
  type Anchor,
  addComment,
  addReply,
  describe,
  emptyFile,
  nextId,
  parseFile,
  removeComment,
  serialize,
  setStatus,
} from './comments.ts'

const anchor: Anchor = {
  board: 'home',
  artboard: 'desktop',
  source: 'packages/ui/src/screens/home.pinup.tsx',
  x: 10,
  y: 20,
  component: ['Screen:Home', 'Hero'],
  element: 'h1',
  text: 'Software that ships',
  theme: 'light',
}
const now = '2026-12-02T12:00:00.000Z'

group('comments', () => {
  it('adds, replies, resolves and round-trips', () => {
    const { file, comment } = addComment(emptyFile(), { body: '  Too loud  ', anchor }, now)
    expect(comment.id).toBe('c1')
    expect(comment.body).toBe('Too loud')
    const replied = addReply(file, 'c1', { author: 'agent', body: 'Toned down' }, now)
    const resolved = setStatus(replied, 'c1', 'resolved')
    expect(parseFile(serialize(resolved))).toEqual(resolved)
    expect(describe(resolved.comments[0] as never)).toContain('Screen:Home > Hero')
  })

  it('never reuses a higher id', () => {
    let file = emptyFile()
    for (let i = 0; i < 3; i++) file = addComment(file, { body: 'x', anchor }, now).file
    file = removeComment(file, 'c2')
    expect(nextId(file)).toBe('c4')
  })

  it('rejects empty text and unknown ids', () => {
    expect(() => addComment(emptyFile(), { body: ' ', anchor }, now)).toThrow()
    expect(() => setStatus(emptyFile(), 'c9', 'open')).toThrow('no comment c9')
  })

  it('rejects a malformed file', () => {
    expect(() => parseFile('{"version":2,"comments":[]}')).toThrow()
    expect(() => parseFile('{"version":1,"comments":[{"id":"c1"}]}')).toThrow()
  })
})
