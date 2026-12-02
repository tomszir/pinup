// Reads and writes the comments file on disk (Node only). Writes go through a temporary file
// and a rename, so a reader never sees half a file.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { type CommentFile, emptyFile, parseFile, serialize } from './comments.ts'

export function load(path: string): CommentFile {
  let text: string
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    return emptyFile()
  }
  return text.trim() === '' ? emptyFile() : parseFile(text)
}

export function save(path: string, file: CommentFile): void {
  mkdirSync(dirname(path), { recursive: true })
  const temporary = `${path}.${process.pid}.tmp`
  writeFileSync(temporary, serialize(file))
  renameSync(temporary, path)
}
