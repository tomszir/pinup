// `pinup check`: the separation, enforced. UI packages render on the canvas with nothing but their
// props, so they must never reach into an app, and must lay out by container, not by window.
//
//   boundary   no UI file imports a forbidden specifier (apps, routers, data layers) or reaches
//              outside its own package by relative path
//   boards     board files live in a UI package, never in an app
//   container  with `containerQueries: true`, no `@media (min-width|max-width)` in UI styles
//   data-ui    every `<name>/<name>.<ext>` component names itself so comments can find it: sets
//              `data-ui`, or hands its name to a shell (`<Section ui="Team">`)
//   tokens     tokens.json meets the contract: every role, every contrast pairing, the type floor;
//              and the generated CSS is up to date
//   raw        with tokens configured, UI styles use them: no literal colours, no ad-hoc radii.
//              A line with `pinup-allow` in a comment is exempt (say why).
import { existsSync, globSync, readFileSync } from 'node:fs'
import { dirname, relative, resolve, sep } from 'node:path'
import { boardGlobs, globToRegExp, isBoundaryExcluded } from '@zvirb/pinup-core'
import { buildTokens } from '@zvirb/pinup-tokens/node'
import type { Loaded } from './config.ts'

export interface Problem {
  rule: 'boundary' | 'boards' | 'container' | 'data-ui' | 'tokens' | 'raw'
  file: string
  line: number
  message: string
}

const CODE = /\.(m?[jt]sx?|astro|vue|svelte)$/
const STYLE = /\.(css|scss|sass|less|pcss)$/
const COMPONENT = /\.(tsx|jsx|astro|vue|svelte)$/

/** The file sets `data-ui`, RN `dataSet={{ ui: '...' }}`, or passes its name to a shell (`ui="Team"`). */
const names = (text: string, name: string) =>
  text.includes('data-ui') ||
  /\bdataSet\s*=\s*\{[\s\S]*?\b(?:ui|Ui)\s*:/.test(text) ||
  (name !== '' &&
    (new RegExp(`[\\s{(][\\w-]*(?:ui|Ui)=(?:"${name}"|'${name}'|\\{['"\`]${name}['"\`]\\})`).test(
      text,
    ) ||
      new RegExp(`\\b(?:ui|Ui)\\s*:\\s*(?:"${name}"|'${name}'|\`${name}\`)`).test(text)))
const IGNORED = (name: string) => name === 'node_modules' || name === 'dist' || name.startsWith('.')
const DEFAULT_FORBID = ['apps/*', '**/apps/*', '@*/app', '@*/app/*', '@*/web', '@*/mobile']
const RESOLVE_SUFFIXES = [
  '',
  '.ts',
  '.tsx',
  '.mts',
  '.js',
  '.jsx',
  '.mjs',
  '/index.ts',
  '/index.tsx',
  '/index.js',
]

const RAW_COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/gi
const RAW_RADIUS = /border-(?:[a-z-]*-)?radius\s*:\s*([^;]+)/g

/** Literal colours and radii in a stylesheet, outside comments and `pinup-allow` lines. */
export function rawValues(
  text: string,
  options: { prefix?: string | undefined; checkRadius?: boolean | undefined } = {},
): { index: number; message: string }[] {
  const prefix = options.prefix ?? '<prefix>'
  const found: { index: number; message: string }[] = []
  const stripped = text.replace(/\/\*[\s\S]*?\*\//g, (c) =>
    c.includes('pinup-allow') ? c : ' '.repeat(c.length),
  )
  const allowed = (index: number) => {
    const start = stripped.lastIndexOf('\n', index) + 1
    const end = stripped.indexOf('\n', index)
    return stripped.slice(start, end === -1 ? undefined : end).includes('pinup-allow')
  }
  for (const match of stripped.matchAll(RAW_COLOR)) {
    if (allowed(match.index)) continue
    found.push({
      index: match.index,
      message: `Literal colour ${match[0]}… Use a colour token (var(--${prefix}-*)): it is contrast-checked, a literal is not.`,
    })
  }
  if (options.checkRadius !== false) {
    for (const match of stripped.matchAll(RAW_RADIUS)) {
      const value = match[1]?.trim() ?? ''
      if (allowed(match.index) || /^(0|inherit|initial|unset|var\(|calc\(|max\(|min\()/.test(value))
        continue
      found.push({
        index: match.index,
        message: `Radius ${value}: use the radius scale (var(--${prefix}-radius-sm|md|lg|full)), or calc() it from one for a nested corner.`,
      })
    }
  }
  return found
}

const IMPORT =
  /(?:import|export)\s+(?:type\s+)?(?:[^'"`;]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)|@import\s+(?:url\()?['"]([^'"]+)['"]/g

function lineOf(text: string, index: number): number {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

/** The UI package a file belongs to: the deepest configured `ui` dir containing it. */
function packageOf(file: string, roots: string[]): string | undefined {
  return roots
    .filter((dir) => file === dir || file.startsWith(dir + sep))
    .sort((a, b) => b.length - a.length)[0]
}

/** Nearest enclosing directory with a `package.json`, stopping at `projectRoot`. */
function nearestPackage(from: string, projectRoot: string): string {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    if (existsSync(resolve(dir, 'package.json')) || dir === projectRoot || dirname(dir) === dir) {
      return dir
    }
  }
}

/** Candidate project-relative paths for a resolved import target (handling extensionless imports). */
function candidateRelPaths(target: string, root: string): string[] {
  const base = relative(root, target).replaceAll('\\', '/')
  const found = RESOLVE_SUFFIXES.filter(
    (suffix) => suffix !== '' && existsSync(`${target}${suffix}`),
  ).map((suffix) => `${base}${suffix}`)
  return [base, ...found]
}

export function check({ config, root }: Loaded): Problem[] {
  const problems: Problem[] = []
  const { boundary } = config
  const uiRoots = boundary.ui.map((dir) => resolve(root, dir))
  const forbid = [...DEFAULT_FORBID, ...(boundary.forbid ?? [])].map(globToRegExp)
  const allow = (boundary.allow ?? []).map(globToRegExp)
  const rel = (path: string) => relative(root, path).replaceAll('\\', '/')

  for (const dir of uiRoots) {
    const files = globSync('**/*', { cwd: dir, exclude: IGNORED }).map((f) => resolve(dir, f))
    for (const path of files) {
      if (isBoundaryExcluded(rel(path), boundary)) continue
      const isCode = CODE.test(path)
      const isStyle = STYLE.test(path)
      if (!isCode && !isStyle) continue
      const text = readFileSync(path, 'utf8')

      for (const match of text.matchAll(IMPORT)) {
        const specifier = match[1] ?? match[2] ?? match[3] ?? match[4]
        if (specifier === undefined) continue
        const line = lineOf(text, match.index)
        if (specifier.startsWith('.')) {
          const target = resolve(path, '..', specifier)
          const targetUi = packageOf(target, uiRoots)
          const samePackageUi =
            targetUi !== undefined &&
            (targetUi === dir || nearestPackage(targetUi, root) === nearestPackage(dir, root))
          const allowedOutside =
            allow.length > 0 &&
            candidateRelPaths(target, root).some((candidate) =>
              allow.some((re) => re.test(candidate)),
            )
          if (!samePackageUi && !allowedOutside) {
            problems.push({
              rule: 'boundary',
              file: rel(path),
              line,
              message: `"${specifier}" leaves the package (${rel(target)}). Import other packages by name, and never an app.`,
            })
          }
        } else if (forbid.some((re) => re.test(specifier))) {
          problems.push({
            rule: 'boundary',
            file: rel(path),
            line,
            message: `"${specifier}" is app territory. UI takes data and callbacks as props; the app shell wires them.`,
          })
        }
      }

      if (
        boundary.containerQueries === true &&
        (isStyle || /\.(astro|vue|svelte|[jt]sx)$/.test(path))
      ) {
        for (const match of text.matchAll(/@media[^{]*\b(?:min|max)-width/g)) {
          problems.push({
            rule: 'container',
            file: rel(path),
            line: lineOf(text, match.index),
            message:
              'Width media query. Artboards are containers, not windows: use `@container (min-width: ...)`.',
          })
        }
      }

      if (config.tokens !== undefined && isStyle && resolve(root, config.tokens.css) !== path) {
        for (const raw of rawValues(text, {
          prefix: config.tokens.prefix,
          checkRadius: config.tokens.contract !== 'custom',
        })) {
          problems.push({
            rule: 'raw',
            file: rel(path),
            line: lineOf(text, raw.index),
            message: raw.message,
          })
        }
      }

      if (boundary.dataUi !== false && COMPONENT.test(path) && !/\.pinup\./.test(path)) {
        const parts = rel(path).split('/')
        const folder = parts.at(-2)
        const name = parts.at(-1)?.replace(COMPONENT, '')
        const kebab = name?.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()
        const pascal = kebab?.replace(/(^|-)([a-z])/g, (_, __, c: string) => c.toUpperCase())
        const exempt = typeof boundary.dataUi === 'object' ? (boundary.dataUi.exempt ?? []) : []
        if (
          folder !== undefined &&
          kebab === folder &&
          !exempt.includes(folder) &&
          !names(text, pascal ?? '')
        ) {
          problems.push({
            rule: 'data-ui',
            file: rel(path),
            line: 1,
            message: `Component root never sets data-ui. Add data-ui="${pascal}" so a comment names it, or list "${folder}" in boundary.dataUi.exempt if it has no root of its own.`,
          })
        }
      }
    }
  }

  // Every board file in the project, not just the configured globs: a board in an app is the
  // mistake this rule exists for.
  const found = globSync(['**/*.pinup.*', ...boardGlobs(config)], { cwd: root, exclude: IGNORED })
  // A directory with its own pinup.config is its own project, checked on its own.
  const nested = globSync('**/pinup.config.{ts,mts,js,mjs}', { cwd: root, exclude: IGNORED })
    .map((f) => resolve(root, f, '..'))
    .filter((dir) => dir !== root)
  const boards = [...new Set(found.map((f) => resolve(root, f)))].filter(
    (path) => !nested.some((dir) => path.startsWith(dir + sep)),
  )
  for (const path of boards) {
    if (isBoundaryExcluded(rel(path), boundary)) continue
    if (packageOf(path, uiRoots) === undefined) {
      problems.push({
        rule: 'boards',
        file: rel(path),
        line: 1,
        message: `Board outside the UI packages (${boundary.ui.join(', ')}). Boards sit next to the components they show.`,
      })
    }
  }

  if (config.tokens !== undefined) {
    const file = config.tokens.source
    try {
      const result = buildTokens(config, root, { write: false })
      for (const p of result?.problems ?? []) {
        problems.push({
          rule: 'tokens',
          file,
          line: 1,
          message: `${p.theme ? `${p.theme}: ` : ''}${p.message}`,
        })
      }
      for (const stale of result?.changed ?? []) {
        problems.push({
          rule: 'tokens',
          file: stale,
          line: 1,
          message: `Out of date with ${file}. Run \`pinup tokens\`.`,
        })
      }
    } catch (error) {
      problems.push({ rule: 'tokens', file, line: 1, message: (error as Error).message })
    }
  }
  return problems
}

export function report(problems: Problem[]): number {
  if (problems.length === 0) {
    console.log('pinup check: UI is cleanly separated.')
    return 0
  }
  for (const p of problems) console.error(`${p.file}:${p.line}  [${p.rule}] ${p.message}`)
  console.error(`\npinup check: ${problems.length} problem${problems.length === 1 ? '' : 's'}.`)
  return 1
}
