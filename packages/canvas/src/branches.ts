// Branches on the one canvas: a worker's changes rendered next to yours, in the same page, from the
// same dev server. Each branch is a folder under `.pinup/branches/<id>` mirroring the project (a git
// worktree has this shape). Only the files it changed, and the files that import them, load from
// it; everything else (React, Solid, unchanged components) is shared. Its edits hot-reload through
// the framework's HMR like any file, because they are files.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { boardIdFromPath } from '@zvirb/pinup-core'
import { scopeAwayFrom, scopeToBranch } from './branch-css.ts'
import { type BranchFiles, branchFiles, probe, type Resolver } from './branch-graph.ts'

export const BRANCHES_DIR = '.pinup/branches'
/**
 * Where a branch's starting point is kept, when it has one (agents' copies, ./agent/copies.ts).
 * Changed then means changed since the copy was made, not different from the project: the
 * project moves on while the copy waits, and that isn't the branch's change.
 */
export const BASES_DIR = '.pinup/base'

export interface Branch extends BranchFiles {
  id: string
  label: string
  dir: string
}

const posix = (path: string) => path.split(sep).join('/')
const inside = (dir: string, path: string) => path === dir || path.startsWith(dir + sep)

export function createBranches(root: string, uiDirs: string[]) {
  const base = resolve(root, BRANCHES_DIR)
  let list: Branch[] = []

  const ownerOf = (path: string) => list.find((branch) => inside(branch.dir, path))
  /** A file's project-side path, for a file inside a branch. */
  const mine = (branch: Branch, path: string) => join(root, relative(branch.dir, path))

  async function refresh(resolveBare: Resolver): Promise<boolean> {
    const ids = existsSync(base)
      ? readdirSync(base, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name)
          .sort()
      : []
    const next: Branch[] = []
    for (const id of ids) {
      const dir = join(base, id)
      const meta = join(dir, 'branch.json')
      const label = existsSync(meta)
        ? ((JSON.parse(readFileSync(meta, 'utf8')) as { label?: string }).label ?? id)
        : id
      const start = join(root, BASES_DIR, id)
      const against = existsSync(start) ? start : root
      next.push({ id, label, dir, ...(await branchFiles(root, dir, uiDirs, resolveBare, against)) })
    }
    const before = JSON.stringify(list.map((b) => [b.id, [...b.dirty], [...b.changed]]))
    list = next
    return JSON.stringify(list.map((b) => [b.id, [...b.dirty], [...b.changed]])) !== before
  }

  return {
    base,
    refresh,
    isBranchFile: (path: string) => inside(base, resolve(path)),
    list: () => list,

    /**
     * Imports from a branch file. A dirty target loads from the branch; anything else from the
     * project, so frameworks and unchanged modules exist once.
     */
    async resolve(
      source: string,
      importer: string,
      resolveBare: (source: string, importer: string) => Promise<string | undefined>,
    ): Promise<string | undefined> {
      const branch = ownerOf(importer)
      if (branch === undefined) return undefined
      const [specifier = '', ...rest] = source.split('?')
      const query = rest.length > 0 ? `?${rest.join('?')}` : ''
      if (specifier.startsWith('.')) {
        const found = probe(resolve(dirname(importer), specifier))
        if (found === undefined) return undefined
        const rel = posix(relative(branch.dir, found))
        return (branch.dirty.has(rel) ? found : join(root, rel)) + query
      }
      const found = await resolveBare(source, mine(branch, importer))
      if (found === undefined) return undefined
      const path = found.split('?')[0] ?? found
      const rel = posix(relative(root, path))
      if (inside(root, path) && branch.dirty.has(rel)) return join(branch.dir, rel) + query
      return found
    },

    /** Scopes both copies of every stylesheet a branch changed. */
    css(code: string, id: string): string | undefined {
      const path = id.split('?')[0] ?? id
      if (!path.endsWith('.css')) return undefined
      const branch = ownerOf(path)
      if (branch !== undefined) return scopeToBranch(code, branch.id)
      const rel = posix(relative(root, path))
      const changing = list.filter((b) => b.changed.has(rel)).map((b) => b.id)
      return changing.length === 0 ? undefined : scopeAwayFrom(code, changing)
    },

    /** `virtual:pinup`'s part: each branch's dirty boards, loaded from the branch. */
    virtualCode(): string {
      const entries = list.flatMap((branch, index) =>
        branch.boards.map(
          (file) =>
            `  [${index}, ${JSON.stringify(file)}, ${JSON.stringify(boardIdFromPath(file))}, () => import(${JSON.stringify(join(branch.dir, file))})],`,
        ),
      )
      return [
        `export const branches = ${JSON.stringify(list.map((b) => ({ id: b.id, label: b.label, changed: [...b.changed], boards: [] })))}`,
        'const branchEntries = [',
        ...entries,
        ']',
        'const branchSettled = await Promise.allSettled(branchEntries.map(([, , , load]) => load()))',
        'branchSettled.forEach((result, index) => {',
        '  const [branch, source, fallbackId] = branchEntries[index]',
        '  if (result.status === "rejected") {',
        // biome-ignore lint/suspicious/noTemplateCurlyInString: generated code, the template runs in the browser
        '    problems.push({ source: `${branches[branch].label}: ${source}`, message: String(result.reason?.stack ?? result.reason) })',
        '    return',
        '  }',
        '  const board = result.value.default',
        '  if (!isBoard(board)) return',
        '  branches[branch].boards.push({ id: board.id ?? fallbackId, source, board })',
        '})',
      ].join('\n')
    },
  }
}
