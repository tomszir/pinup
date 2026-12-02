// Worktree isolation: each comment an agent takes gets its own copy of the project, under
// `.pinup/branches/<comment>/`, which the canvas already shows as a branch (../branches.ts): the
// change appears as a proposal next to the current design, live. Approve merges it back.
//
//   .pinup/branches/<id>/   the copy the agent edits (the project's files, node_modules linked)
//   .pinup/base/<id>/       the project as it was when the copy was made: the merge base
//
// A plain copy rather than `git worktree`: it carries the reviewer's uncommitted edits, needs no
// commits, and works without git (only a three-way merge of a file both sides changed needs it).
import { spawnSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  globSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, sep } from 'node:path'
import { BASES_DIR, BRANCHES_DIR } from '../branches.ts'

export { BASES_DIR }

const META = 'branch.json'
const SKIP = (name: string) =>
  name === 'node_modules' || name === '.git' || name === '.pinup' || name === 'dist'

export interface CopyMeta {
  /** Shown on the canvas: `Agent 2 · Codex (#14)`. */
  label: string
  comment: string
  /** The worker that made it, and the backend it ran. */
  agent: string
  backend: string
  /** The agent's session, to resume when the reviewer replies. */
  session?: string
  createdAt: string
}

export type Change = { path: string; kind: 'added' | 'modified' | 'deleted' }

export type MergeResult = { applied: string[] } | { conflicts: string[] }

const posix = (path: string) => path.split(sep).join('/')

function read(path: string): Buffer | undefined {
  try {
    return readFileSync(path)
  } catch {
    return undefined
  }
}

const same = (a: Buffer | undefined, b: Buffer | undefined) =>
  a === undefined || b === undefined ? a === b : a.equals(b)

/** The project's own files: git's view when there is one (tracked and untracked, not ignored). */
export function projectFiles(root: string): string[] {
  const git = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const files = git.status === 0 ? git.stdout.split('\0').filter(Boolean) : walk(root)
  return files
    .map(posix)
    .filter(
      (file) =>
        !file.startsWith('.pinup/') &&
        !file.split('/').includes('node_modules') &&
        isFile(join(root, file)),
    )
}

const isFile = (path: string) => {
  try {
    return lstatSync(path).isFile()
  } catch {
    return false
  }
}

const walk = (dir: string): string[] =>
  globSync('**/*', { cwd: dir, exclude: SKIP })
    .map(posix)
    .filter((file) => isFile(join(dir, file)))

/** Files under a copy, project-relative, without its node_modules links or its metadata. */
const filesIn = (dir: string): string[] =>
  existsSync(dir) ? walk(dir).filter((file) => file !== META) : []

function put(path: string, data: Buffer | string) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
}

/** A three-way merge of one file with `git merge-file`: the merged text and whether it conflicts. */
function mergeFile(
  mine: Buffer,
  base: Buffer,
  theirs: Buffer,
): { text: Buffer; conflict: boolean } | undefined {
  const tmp = mkdtempSync(join(tmpdir(), 'pinup-merge-'))
  try {
    const [a, b, c] = ['project', 'base', 'proposal'].map((name) => join(tmp, name)) as [
      string,
      string,
      string,
    ]
    writeFileSync(a, mine)
    writeFileSync(b, base)
    writeFileSync(c, theirs)
    const result = spawnSync('git', [
      'merge-file',
      '-p',
      '-L',
      'project',
      '-L',
      'base',
      '-L',
      'proposal',
      a,
      b,
      c,
    ])
    if (result.error !== undefined || result.status === null || result.status < 0) return undefined
    return { text: result.stdout, conflict: result.status > 0 }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

/**
 * `skip`: project-relative files a copy must not carry. The comments file: agents reply to the real
 * one (PINUP_COMMENTS), and a stale copy would only mislead them.
 */
export function createCopies(root: string, skip: string[] = []) {
  const branches = join(root, BRANCHES_DIR)
  const bases = join(root, BASES_DIR)
  const dirOf = (id: string) => join(branches, id)
  const baseOf = (id: string) => join(bases, id)

  const meta = (id: string): CopyMeta | undefined => {
    const text = read(join(dirOf(id), META))
    if (text === undefined) return undefined
    const data = JSON.parse(text.toString('utf8')) as Partial<CopyMeta>
    return typeof data.comment === 'string' ? (data as CopyMeta) : undefined
  }

  function changes(id: string): Change[] {
    const dir = dirOf(id)
    const base = baseOf(id)
    const now = filesIn(dir)
    const then = new Set(filesIn(base))
    const out: Change[] = []
    for (const file of now) {
      const before = read(join(base, file))
      if (before === undefined) out.push({ path: file, kind: 'added' })
      else if (!same(before, read(join(dir, file)))) out.push({ path: file, kind: 'modified' })
      then.delete(file)
    }
    for (const file of then) out.push({ path: file, kind: 'deleted' })
    return out.sort((a, b) => a.path.localeCompare(b.path))
  }

  return {
    dirOf,
    meta,
    changes,

    /** The comments that have a copy made by an agent. */
    list(): string[] {
      if (!existsSync(branches)) return []
      return readdirSync(branches, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && meta(entry.name) !== undefined)
        .map((entry) => entry.name)
        .sort()
    },

    /** A fresh copy of the project for one comment. */
    create(id: string, info: CopyMeta): string {
      const dir = dirOf(id)
      const base = baseOf(id)
      rmSync(dir, { recursive: true, force: true })
      rmSync(base, { recursive: true, force: true })
      const files = projectFiles(root).filter((file) => !skip.includes(file))
      const folders = new Set([''])
      for (const file of files) {
        const from = join(root, file)
        mkdirSync(dirname(join(dir, file)), { recursive: true })
        mkdirSync(dirname(join(base, file)), { recursive: true })
        copyFileSync(from, join(dir, file))
        copyFileSync(from, join(base, file))
        for (let d = dirname(file); d !== '.' && d !== ''; d = dirname(d)) folders.add(d)
      }
      // Installed packages are shared, not copied: the copy resolves them as the project does.
      for (const folder of folders) {
        const modules = join(root, folder, 'node_modules')
        if (existsSync(modules)) symlinkSync(modules, join(dir, folder, 'node_modules'), 'dir')
      }
      writeFileSync(join(dir, META), `${JSON.stringify(info, null, 2)}\n`)
      return dir
    },

    update(id: string, patch: Partial<CopyMeta>) {
      const current = meta(id)
      if (current === undefined) return
      writeFileSync(join(dirOf(id), META), `${JSON.stringify({ ...current, ...patch }, null, 2)}\n`)
    },

    /**
     * Copies the change into the project. A file the reviewer edited meanwhile is merged three
     * ways; if any file conflicts, nothing is applied, and the conflicted files are left in the
     * copy with conflict markers, over the project's current version, for the agent to resolve.
     */
    merge(id: string): MergeResult {
      const dir = dirOf(id)
      const base = baseOf(id)
      const writes: { path: string; data: Buffer | undefined }[] = []
      const conflicts: { path: string; text?: Buffer; current: Buffer | undefined }[] = []
      for (const change of changes(id)) {
        const mine = read(join(root, change.path))
        const before = read(join(base, change.path))
        const theirs = read(join(dir, change.path))
        if (same(mine, before)) writes.push({ path: change.path, data: theirs })
        else if (same(mine, theirs)) continue
        else if (mine !== undefined && before !== undefined && theirs !== undefined) {
          const merged = mergeFile(mine, before, theirs)
          if (merged !== undefined && !merged.conflict)
            writes.push({ path: change.path, data: merged.text })
          else
            conflicts.push({
              path: change.path,
              current: mine,
              ...(merged === undefined ? {} : { text: merged.text }),
            })
        } else conflicts.push({ path: change.path, current: mine })
      }
      if (conflicts.length > 0) {
        for (const conflict of conflicts) {
          // The base moves to the project's current file, so once resolved the copy applies as is.
          if (conflict.current === undefined) rmSync(join(base, conflict.path), { force: true })
          else put(join(base, conflict.path), conflict.current)
          if (conflict.text !== undefined) put(join(dir, conflict.path), conflict.text)
        }
        return { conflicts: conflicts.map((c) => c.path) }
      }
      for (const write of writes) {
        const target = join(root, write.path)
        if (write.data === undefined) {
          if (existsSync(target)) unlinkSync(target)
        } else put(target, write.data)
      }
      return { applied: writes.map((w) => w.path) }
    },

    discard(id: string) {
      // rm doesn't follow the node_modules links: it removes the links, not the packages.
      rmSync(dirOf(id), { recursive: true, force: true })
      rmSync(baseOf(id), { recursive: true, force: true })
    },
  }
}

export type Copies = ReturnType<typeof createCopies>
