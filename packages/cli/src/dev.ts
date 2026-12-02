// `pinup dev`: a Vite server of Pinup's own, rooted at the project. It loads the UI packages and
// their boards, never an app: that is the separation. Restarts when pinup.config.ts (or the
// person's pinup.local.ts) changes.
import { watch } from 'node:fs'
import { pinup } from '@zvirb/pinup-canvas/vite'
import { checkoutPort } from '@zvirb/pinup-core/node'
import { createServer, type InlineConfig, type ViteDevServer } from 'vite'
import { type Loaded, loadConfig } from './config.ts'

function viteConfig({ config, root }: Loaded): InlineConfig {
  const extra = (config.vite ?? {}) as InlineConfig
  return {
    ...extra,
    configFile: false,
    root,
    appType: 'custom',
    plugins: [...(extra.plugins ?? []), pinup({ config, root })],
    server: {
      port: config.port ?? checkoutPort(root),
      strictPort: true,
      ...extra.server,
    },
  }
}

export async function dev(): Promise<void> {
  let loaded = await loadConfig()
  let server: ViteDevServer = await createServer(viteConfig(loaded))
  await server.listen()

  let restarting = false
  const restart = async () => {
    if (restarting) return
    restarting = true
    try {
      loaded = await loadConfig(loaded.root, true)
      await server.close()
      server = await createServer(viteConfig(loaded))
      await server.listen()
      server.config.logger.info('  pinup  config changed, restarted')
    } catch (error) {
      console.error(`[pinup] ${(error as Error).message}`)
    } finally {
      restarting = false
    }
  }
  // The committed config and the person's own over it: either changing restarts the canvas.
  watch(loaded.root, (_event, name) => {
    if (name !== null && /^pinup\.(config|local)\.m?[jt]s$/.test(name)) void restart()
  })
}
