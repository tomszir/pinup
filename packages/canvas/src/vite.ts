// Pinup as a Vite plugin. `pinup dev` runs it on a Vite server of its own (so the canvas never
// depends on an app's config); `@zvirb/pinup-vite` adds it to an app's own dev server, and the Astro
// integration to `astro dev`, both at `/__pinup/`.
//
//   <base>                    the canvas page
//   /__pinup/comments         the comment API (./server.ts)
//   virtual:pinup             the config the page needs, and every board file, loaded
import { existsSync, globSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  AGENT_EVENT,
  AGENT_PATH,
  boardGlobs,
  boardIdFromPath,
  clientConfig,
  isBoundaryExcluded,
  type PinupConfig,
} from '@zvirb/pinup-core'
import type { TokenProblem } from '@zvirb/pinup-tokens'
import { buildTokens } from '@zvirb/pinup-tokens/node'
import { type Plugin, searchForWorkspaceRoot, type ViteDevServer } from 'vite'
import { BASES_DIR } from './agent/copies.ts'
import { agentHandler } from './agent/http.ts'
import { createAgent } from './agent/runner.ts'
import { createBranches } from './branches.ts'
import { COMMENTS_EVENT, COMMENTS_PATH, commentsHandler } from './server.ts'

/** Sent with the token problems whenever tokens.json is rebuilt. */
export const TOKENS_EVENT = 'pinup:tokens'

export { COMMENTS_EVENT, COMMENTS_PATH } from './server.ts'

const VIRTUAL = 'virtual:pinup'
const RESOLVED = `\0${VIRTUAL}`
const ENTRY = '/@pinup/entry'
const RESOLVED_ENTRY = '\0pinup-entry'
// The canvas page, prebuilt (`pnpm build` in this package). PINUP_CHROME=source serves its source
// instead, so editing @zvirb/pinup-chrome hot-reloads the live canvas too: Pinup's own design loop.
const SOURCE = fileURLToPath(new URL('./client/main.tsx', import.meta.url))
const DIST = fileURLToPath(new URL('../dist/client.js', import.meta.url))
const DIST_CSS = fileURLToPath(new URL('../dist/client.css', import.meta.url))
const fromSource = process.env['PINUP_CHROME'] === 'source'

/** A logo file, as Vite's URL import; a URL (or nothing) stays as it is. */
export function logoImport(logo: string | undefined, root: string): string | undefined {
  if (logo === undefined || /^(?:https?:|data:|\/\/)/i.test(logo)) return undefined
  return `${resolve(root, logo)}?url`
}

function entryCode(): string {
  if (fromSource) return `import ${JSON.stringify(SOURCE)}\n`
  if (!existsSync(DIST)) {
    throw new Error(
      'The canvas is not built: run `pnpm --filter @zvirb/pinup-canvas build` (or `pnpm build` at the repo root).',
    )
  }
  return `import ${JSON.stringify(DIST_CSS)}\nimport ${JSON.stringify(DIST)}\n`
}
// The virtual module has no importer, so it names core by path: the project needn't depend on it.
const CORE = fileURLToPath(import.meta.resolve('@zvirb/pinup-core'))

export interface PinupPluginOptions {
  config: PinupConfig
  /** The project root: where board globs, setup modules and the comments file resolve from. */
  root: string
  /** Where the canvas page is served. Default `/`; the Astro integration uses `/__pinup/`. */
  base?: string
  /** Board file extensions this host can load in the browser. Default: everything but `.astro`. */
  exclude?: (file: string) => boolean
  /** Extra code appended to `virtual:pinup`, e.g. boards the host renders server-side. */
  extraBoards?: (server: ViteDevServer) => Promise<string> | string
  /**
   * Run the canvas agents on this server. Default true; a host app's dev server turns it off
   * unless asked, so starting the app never starts an agent.
   */
  agents?: boolean
  /**
   * The server is the host's (an app, Astro), not Pinup's own: keep its dependency scan and let it
   * read the project root when that sits above its own.
   */
  hosted?: boolean
}

// assets/favicon.svg, inlined: the canvas tab's icon, following the system's light or dark.
const FAVICON = `data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 64 64%22%3E%3Cstyle%3E.t%7Bfill:%231b1b1a%7D.c%7Bstroke:%231b1b1a%7D%40media %28prefers-color-scheme:dark%29%7B.t%7Bfill:%232c2c2a%7D.c%7Bstroke:%232c2c2a%7D%7D%3C/style%3E%3Crect class=%22t%22 width=%2264%22 height=%2264%22 rx=%2214%22/%3E%3Crect x=%2212%22 y=%2214%22 width=%2234%22 height=%2227%22 rx=%223%22 fill=%22%23fbfbfa%22/%3E%3Cpath d=%22M32 41a11 11 0 0 1 11 -11a11 11 0 0 1 11 11a11 11 0 0 1 -11 11H32Z%22 fill=%22%232f5bff%22 class=%22c%22 stroke-width=%223.5%22 stroke-linejoin=%22round%22 paint-order=%22stroke%22/%3E%3C/svg%3E`

const html = (title: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" type="image/svg+xml" href="${FAVICON}" />
    <title>${title.replace(/</g, '&lt;')} · Pinup</title>
  </head>
  <body>
    <script type="module" src="${ENTRY}"></script>
  </body>
</html>
`

export function findBoards(
  config: PinupConfig,
  root: string,
  exclude: (file: string) => boolean,
): string[] {
  return globSync(boardGlobs(config), {
    cwd: root,
    exclude: (name: string) => name === 'node_modules' || name === 'dist' || name.startsWith('.'),
  })
    .map((file) => file.replaceAll('\\', '/'))
    .filter(
      (file) =>
        !exclude(file) &&
        (config.boards !== undefined || !isBoundaryExcluded(file, config.boundary)),
    )
    .sort()
}

export function pinup(options: PinupPluginOptions): Plugin {
  const { config, root } = options
  const base = options.base ?? '/'
  const exclude = options.exclude ?? ((file: string) => file.endsWith('.astro'))
  const commentsFile = resolve(root, config.comments ?? 'design/comments.json')
  const isBoard = (path: string) => /\.pinup\.[a-z]+$/.test(path) && !path.includes('node_modules')

  let devServer: ViteDevServer | undefined
  const branches = createBranches(root, config.boundary.ui)
  const resolveBare = async (specifier: string, importer: string) =>
    devServer === undefined
      ? undefined
      : ((await devServer.pluginContainer.resolveId(specifier, importer))?.id ?? undefined)
  let scanned: Promise<boolean> | undefined
  const tokensFile = config.tokens === undefined ? undefined : resolve(root, config.tokens.source)
  // tokens.json -> the CSS the setup imports. Vite then hot-swaps that CSS like any other.
  let tokenProblems: TokenProblem[] = []
  const rebuildTokens = (server?: ViteDevServer) => {
    try {
      tokenProblems = buildTokens(config, root)?.problems ?? []
    } catch (error) {
      tokenProblems = [{ message: `tokens.json: ${(error as Error).message}` }]
    }
    for (const p of tokenProblems) {
      ;(server?.config.logger ?? console).warn(
        `  pinup  tokens${p.theme ? ` (${p.theme})` : ''}: ${p.message}`,
      )
    }
    server?.ws.send({ type: 'custom', event: TOKENS_EVENT, data: tokenProblems })
  }
  const virtualCode = async () => {
    scanned ??= branches.refresh(resolveBare)
    await scanned
    const files = findBoards(config, root, exclude)
    const setup = (config.setup ?? []).map(
      (path) => `import ${JSON.stringify(resolve(root, path))}`,
    )
    const entries = files.map(
      (file) =>
        `  [${JSON.stringify(file)}, ${JSON.stringify(boardIdFromPath(file))}, () => import(${JSON.stringify(resolve(root, file))})],`,
    )
    const logo = logoImport(config.logo, root)
    return [
      '// Generated by @zvirb/pinup-canvas.',
      `import { isBoard } from ${JSON.stringify(CORE)}`,
      ...setup,
      ...(logo === undefined ? [] : [`import logo from ${JSON.stringify(logo)}`]),
      `export const config = { ...${JSON.stringify(clientConfig(config))}${logo === undefined ? '' : ', logo'} }`,
      `export const tokenProblems = ${JSON.stringify(tokenProblems)}`,
      'const entries = [',
      ...entries,
      ']',
      'export const boards = []',
      'export const problems = []',
      'const seen = new Map()',
      'const settled = await Promise.allSettled(entries.map(([, , load]) => load()))',
      'settled.forEach((result, index) => {',
      '  const [source, fallbackId] = entries[index]',
      '  if (result.status === "rejected") {',
      '    problems.push({ source, message: String(result.reason?.stack ?? result.reason) })',
      '    return',
      '  }',
      '  const board = result.value.default',
      '  if (!isBoard(board)) {',
      '    problems.push({ source, message: "The default export is not a board: use defineBoard() from your framework adapter (@zvirb/pinup-react, @zvirb/pinup-solid, ...)." })',
      '    return',
      '  }',
      '  const id = board.id ?? fallbackId',
      '  if (seen.has(id)) {',
      // biome-ignore lint/suspicious/noTemplateCurlyInString: generated code, the template runs in the browser
      '    problems.push({ source, message: `Board id "${id}" is also used by ${seen.get(id)}. Board ids must be unique: set id in defineBoard().` })',
      '    return',
      '  }',
      '  seen.set(id, source)',
      '  boards.push({ id, source, board })',
      '})',
      branches.virtualCode(),
      options.extraBoards === undefined || devServer === undefined
        ? ''
        : await options.extraBoards(devServer),
      // The prebuilt canvas has no `import.meta.hot` of its own: it uses this one.
      'export const hot = import.meta.hot',
      'if (import.meta.hot) {',
      '  import.meta.hot.accept((next) => {',
      '    if (next) window.dispatchEvent(new CustomEvent("pinup:boards", { detail: next }))',
      '  })',
      '}',
      '',
    ].join('\n')
  }

  const invalidate = (server: ViteDevServer) => {
    const module = server.moduleGraph.getModuleById(RESOLVED)
    if (module !== undefined) server.moduleGraph.invalidateModule(module)
    server.ws.send({ type: 'full-reload' })
  }

  return {
    name: 'pinup',
    apply: 'serve',
    // Before Vite's own resolver: a branch file's imports are routed here (./branches.ts).
    enforce: 'pre',
    config: (user) => {
      rebuildTokens()
      const viteRoot = resolve(user.root ?? process.cwd())
      // Entries resolve from Vite's root, which in a host app sits below the project root.
      const fromVite = (file: string) =>
        relative(viteRoot, resolve(root, file)).replaceAll('\\', '/')
      const boards = [...findBoards(config, root, exclude), ...(config.setup ?? [])].map(fromVite)
      // Setting entries replaces Vite's default scan (the app's HTML), so a host gets it back. Its
      // own entries, when it has them, are merged in by Vite.
      const hostEntries =
        options.hosted && user.optimizeDeps?.entries === undefined ? ['**/*.html'] : []
      return {
        optimizeDeps: {
          // Scan the boards up front, so their dependencies are pre-bundled before the first load.
          entries: [...boards, ...hostEntries],
          exclude: ['@zvirb/pinup-core', '@zvirb/pinup-canvas', '@zvirb/pinup-tokens'],
        },
        server: {
          // Agents' merge bases change on every copy: nothing there is served.
          watch: { ignored: [`**/${BASES_DIR}/**`] },
          ...(options.hosted
            ? {
                fs: {
                  allow: [
                    searchForWorkspaceRoot(viteRoot),
                    root,
                    ...(user.server?.fs?.allow ?? []),
                  ],
                },
              }
            : {}),
        },
      }
    },
    async resolveId(id, importer) {
      if (id === VIRTUAL) return RESOLVED
      if (id === ENTRY) return RESOLVED_ENTRY
      if (importer === undefined || !branches.isBranchFile(importer)) return undefined
      return branches.resolve(
        id,
        importer.split('?')[0] ?? importer,
        async (source, from) => (await this.resolve(source, from, { skipSelf: true }))?.id,
      )
    },
    transform(code, id) {
      return branches.css(code, id)
    },
    async load(id) {
      if (id === RESOLVED_ENTRY) return entryCode()
      if (id === RESOLVED) return virtualCode()
      return undefined
    },
    configureServer(server) {
      devServer = server
      server.watcher.add(commentsFile)
      if (tokensFile !== undefined) server.watcher.add(tokensFile)
      // A branch's set of changed files moved (a worker touched a new file, or you edited one it
      // also changed): what loads from where changes, so reload. Edits within the set are plain HMR.
      let pending: ReturnType<typeof setTimeout> | undefined
      const rescan = () => {
        clearTimeout(pending)
        pending = setTimeout(async () => {
          scanned = branches.refresh(resolveBare)
          if (await scanned) {
            server.moduleGraph.invalidateAll()
            server.ws.send({ type: 'full-reload' })
          }
        }, 150)
      }
      for (const event of ['add', 'change', 'unlink'] as const) {
        server.watcher.on(event, (path) => {
          const rel = relative(root, path).replaceAll('\\', '/')
          if (
            branches.isBranchFile(path) ||
            config.boundary.ui.some((dir) => rel.startsWith(`${dir}/`))
          )
            rescan()
        })
      }
      // The canvas agents: started with the first comment they get, stopped with the server.
      const agent = createAgent({
        root,
        commentsFile,
        config:
          options.agents === false
            ? config.agent === undefined
              ? undefined
              : { ...config.agent, enabled: false }
            : config.agent,
        persist: true,
        onStatus: (status) => server.ws.send({ type: 'custom', event: AGENT_EVENT, data: status }),
        log: (line) => server.config.logger.info(`  pinup  ${line}`),
      })
      server.httpServer?.once('listening', () => agent.sync())
      server.httpServer?.once('close', () => agent.close())
      server.middlewares.use(AGENT_PATH, agentHandler(agent))
      // Saves are a write and a rename, which the watcher may report as the file added: both count.
      const changed = (path: string) => {
        if (resolve(path) === commentsFile) {
          server.ws.send({ type: 'custom', event: COMMENTS_EVENT })
          agent.sync()
        }
        if (resolve(path) === tokensFile) rebuildTokens(server)
      }
      server.watcher.on('change', changed).on('add', changed)
      // A board added or removed changes the list itself.
      for (const event of ['add', 'unlink'] as const) {
        server.watcher.on(event, (path) => {
          if (isBoard(path)) invalidate(server)
        })
      }
      server.middlewares.use(
        COMMENTS_PATH,
        commentsHandler(commentsFile, () => agent.sync()),
      )
      server.middlewares.use(async (request, response, next) => {
        const path = (request.url ?? '/').split('?')[0]
        if (path !== base && path !== `${base}index.html`) return next()
        try {
          const page = await server.transformIndexHtml(request.url ?? base, html(config.name))
          response.setHeader('Content-Type', 'text/html')
          response.end(page)
        } catch (error) {
          next(error)
        }
      })
      server.httpServer?.once('listening', () => {
        const address = server.httpServer?.address()
        const port = typeof address === 'object' && address !== null ? address.port : undefined
        const rel = relative(process.cwd(), commentsFile) || commentsFile
        server.config.logger.info(
          `\n  pinup  canvas at http://localhost:${port ?? '?'}${base}  comments in ${rel}\n`,
        )
      })
    },
  }
}
