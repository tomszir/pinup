// Types for the CSS Modules in packages/chrome: `x.module.d.css.ts` next to each `x.module.css`,
// listing its classes, so `styles.lable` is a type error instead of a silent `undefined` class.
//
//   node packages/chrome/css-types.ts           write them
//   node packages/chrome/css-types.ts --check   fail if any is missing or stale (pnpm check)
import { existsSync, globSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SRC = join(dirname(fileURLToPath(import.meta.url)), 'src')

const camel = (name: string) => name.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())

/** The class names a stylesheet defines, as `localsConvention: 'camelCaseOnly'` exports them. */
export function classesOf(css: string): string[] {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""')
  return [...new Set([...code.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => camel(m[1] ?? '')))]
    .filter(Boolean)
    .sort()
}

export function typesFor(cssPath: string): string {
  const name = cssPath.split('/').pop()
  const lines = classesOf(readFileSync(cssPath, 'utf8')).map((c) => `  readonly ${c}: string\n`)
  return `// Generated from ${name} by packages/chrome/css-types.ts. Don't edit.\ndeclare const styles: {\n${lines.join('')}}\nexport default styles\n`
}

const typesPath = (cssPath: string) => cssPath.replace(/\.css$/, '.d.css.ts')

/** Writes the types for one stylesheet, or for all of them. Returns the files that changed. */
export function writeTypes(
  paths = globSync('**/*.module.css', { cwd: SRC }).map((p) => join(SRC, p)),
) {
  const changed: string[] = []
  // Only the chrome's own source: a branch's copy (.pinup/branches) is never written to.
  for (const path of paths.filter((p) => p.startsWith(`${SRC}/`))) {
    const target = typesPath(path)
    const next = typesFor(path)
    if (existsSync(target) && readFileSync(target, 'utf8') === next) continue
    writeFileSync(target, next)
    changed.push(target)
  }
  for (const orphan of globSync('**/*.module.d.css.ts', { cwd: SRC })) {
    if (!existsSync(join(SRC, orphan.replace(/\.d\.css\.ts$/, '.css')))) {
      unlinkSync(join(SRC, orphan))
      changed.push(join(SRC, orphan))
    }
  }
  return changed
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const stale = globSync('**/*.module.css', { cwd: SRC })
      .map((p) => join(SRC, p))
      .filter(
        (p) => !existsSync(typesPath(p)) || readFileSync(typesPath(p), 'utf8') !== typesFor(p),
      )
    if (stale.length > 0) {
      console.error(
        `Stale CSS module types, run node packages/chrome/css-types.ts:\n${stale.join('\n')}`,
      )
      process.exit(1)
    }
  } else {
    for (const file of writeTypes()) console.log(`wrote ${file}`)
  }
}
