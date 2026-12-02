// Which files a branch changed, and which of its files must therefore load from the branch too.
// A branch is a folder that mirrors the project (`.pinup/branches/<id>`, the shape of a git
// worktree). Only UI files count: boards render UI packages, nothing else.
//
//   changed  files that differ from the project's copy (or the branch's starting point, when it
//            has one), or exist only in the branch
//   dirty    changed files, plus every file that imports one, up to the board files: an
//            unchanged parent would otherwise import the unchanged child
import { existsSync, globSync, readFileSync, statSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const CODE = /\.(m?[jt]sx?|css)$/
// `import type` is erased at runtime: it never makes a file load, so it never makes one dirty.
const IMPORT =
  /(?:import|export)\s+(type\s+)?(?:[^'"`;]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|@import\s+(?:url\()?['"]([^'"]+)['"]/g
const PROBE = ['', '.ts', '.tsx', '.js', '.jsx', '.mjs', '/index.ts', '/index.tsx', '/index.js']

/** Resolves a bare specifier as the project would, from a file in the project. */
export type Resolver = (specifier: string, importer: string) => Promise<string | undefined>

export interface BranchFiles {
  changed: Set<string>
  dirty: Set<string>
  /** Dirty board files, project-relative. */
  boards: string[]
}

/** A relative import, resolved inside `dir`: the first file that exists. */
export function probe(path: string): string | undefined {
  for (const suffix of PROBE) {
    const candidate = path + suffix
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate
  }
  return undefined
}

const inside = (dir: string, path: string) => path === dir || path.startsWith(dir + sep)
const posix = (path: string) => path.split(sep).join('/')

export async function branchFiles(
  root: string,
  dir: string,
  uiDirs: string[],
  resolveBare: Resolver,
  /** What the branch is compared with: the project, or the branch's own starting point. */
  against: string = root,
): Promise<BranchFiles> {
  const files = uiDirs.flatMap((ui) =>
    globSync(`${ui}/**/*`, {
      cwd: dir,
      exclude: (name: string) => name === 'node_modules' || name === 'dist',
    })
      .map(posix)
      .filter((file) => CODE.test(file)),
  )
  const known = new Set(files)

  const changed = new Set<string>()
  for (const file of files) {
    const mine = join(against, file)
    if (!existsSync(mine) || readFileSync(mine, 'utf8') !== readFileSync(join(dir, file), 'utf8'))
      changed.add(file)
  }

  // Who imports whom, in the branch's own code: the branch may add or move imports.
  const importers = new Map<string, Set<string>>()
  for (const file of files) {
    const text = readFileSync(join(dir, file), 'utf8')
    for (const match of text.matchAll(IMPORT)) {
      if (match[1] !== undefined) continue
      const specifier = (match[2] ?? match[3] ?? match[4] ?? '').split('?')[0] ?? ''
      if (specifier === '') continue
      let target: string | undefined
      if (specifier.startsWith('.')) {
        const found = probe(resolve(dir, dirname(file), specifier))
        target = found === undefined ? undefined : posix(relative(dir, found))
      } else {
        const found = await resolveBare(specifier, join(root, file))
        if (found !== undefined && isAbsolute(found) && inside(root, found))
          target = posix(relative(root, found))
      }
      if (target === undefined || !known.has(target)) continue
      importers.set(target, (importers.get(target) ?? new Set()).add(file))
    }
  }

  const dirty = new Set<string>()
  const visit = (file: string) => {
    if (dirty.has(file)) return
    dirty.add(file)
    for (const parent of importers.get(file) ?? []) visit(parent)
  }
  for (const file of changed) visit(file)

  return {
    changed,
    dirty,
    boards: [...dirty].filter((file) => /\.pinup\.[a-z]+$/.test(file)).sort(),
  }
}
