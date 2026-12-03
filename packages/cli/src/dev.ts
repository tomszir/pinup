// `pinup dev`: a Vite server of Pinup's own, rooted at the project. It loads the UI packages and
// their boards, never an app: that is the separation. Restarts when pinup.config.ts (or the
// person's pinup.local.ts) changes.
import { watch } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { pinup } from '@zvirb/pinup-canvas/vite'
import { checkoutPort } from '@zvirb/pinup-core/node'
import { createServer, type InlineConfig, type PluginOption, type ViteDevServer } from 'vite'
import { type Loaded, loadConfig } from './config.ts'

async function detectPlugins(root: string): Promise<PluginOption[]> {
  const req = createRequire(resolve(root, 'package.json'))
  const load = async (specifier: string, named?: string): Promise<unknown> => {
    try {
      const resolved = req.resolve(specifier)
      const mod = (await import(pathToFileURL(resolved).href)) as Record<string, unknown>
      return named ? mod[named] : mod['default']
    } catch {
      return undefined
    }
  }
  const react = await load('@vitejs/plugin-react')
  if (typeof react === 'function') {
    const plugins: PluginOption[] = [react() as PluginOption]
    const rn = await load('@zvirb/pinup-react-native/vite', 'reactNative')
    if (typeof rn === 'function') plugins.push(rn() as PluginOption)
    return plugins
  }
  const solid = await load('vite-plugin-solid')
  return typeof solid === 'function' ? [solid() as PluginOption] : []
}

async function viteConfig({ config, root }: Loaded): Promise<InlineConfig> {
  const extra = (config.vite ?? {}) as InlineConfig
  const plugins =
    extra.plugins !== undefined && extra.plugins.length > 0
      ? extra.plugins
      : await detectPlugins(root)
  return {
    ...extra,
    configFile: false,
    root,
    appType: 'custom',
    plugins: [...plugins, pinup({ config, root })],
    server: {
      port: config.port ?? checkoutPort(root),
      strictPort: true,
      ...extra.server,
    },
  }
}

export async function dev(): Promise<void> {
  let loaded = await loadConfig()
  let server: ViteDevServer = await createServer(await viteConfig(loaded))
  await server.listen()

  let restarting = false
  const restart = async () => {
    if (restarting) return
    restarting = true
    try {
      loaded = await loadConfig(loaded.root, true)
      await server.close()
      server = await createServer(await viteConfig(loaded))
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
