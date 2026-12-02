// `pinup()` in an app's vite.config: the canvas at /__pinup/ on the app's own dev server, with the
// app's framework plugin rendering the boards. Dev only: `vite build` never sees it.
//
//   plugins: [react(), pinup()]
//
// It finds pinup.config.ts from Vite's root upward (the monorepo root, usually) and restarts the
// server when it or pinup.local.ts changes. `pinup dev` stays the way to run the canvas on its own,
// where nothing of the app's config can reach the UI packages.
import { resolve } from 'node:path'
import { pinup as canvas } from '@zvirb/pinup-canvas/vite'
import { loadConfig } from '@zvirb/pinup-core/node'
import type { Plugin } from 'vite'

export interface PinupViteOptions {
  /** Where to start looking for pinup.config.ts. Default: the working directory. */
  from?: string
  /** Where the canvas is served. Default `/__pinup/`. */
  base?: string
  /**
   * Run the canvas agents on this server. Default false: starting the app shouldn't start an
   * agent. `pinup dev` runs them either way.
   */
  agents?: boolean
}

export async function pinup(options: PinupViteOptions = {}): Promise<Plugin[]> {
  const loaded = await loadConfig(options.from, true)
  // pinup.local.ts is watched even before it exists: creating one switches backends too.
  const watched = [loaded.path, loaded.localPath ?? resolve(loaded.root, 'pinup.local.ts')]
  return [
    canvas({
      config: loaded.config,
      root: loaded.root,
      base: options.base ?? '/__pinup/',
      agents: options.agents ?? false,
      hosted: true,
    }),
    {
      name: 'pinup:config',
      apply: 'serve',
      configureServer(server) {
        server.watcher.add(watched)
        const restart = (path: string) => {
          if (!watched.includes(path)) return
          server.config.logger.info('  pinup  config changed, restarting')
          void server.restart()
        }
        server.watcher.on('change', restart).on('add', restart).on('unlink', restart)
      },
    },
  ]
}

export default pinup
