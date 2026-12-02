// The README's screenshots, taken from the real canvas in a real browser so they never drift from
// the UI: `pnpm screenshots` (or `pnpm screenshots themes` for the ones named like it).
//
// It serves examples/react with the comments in docs/screenshots/comments.json (copied, so the
// canvas never writes to them) and two canvas agents. The agents are real, but the `claude` they
// run is scripts/screenshot-agent.cjs, which streams a few steps and never edits a file.
//
// Chromium: PINUP_CHROMIUM, else /usr/bin/chromium, else Playwright's own (`npx playwright-core
// install chromium`).
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join, resolve } from 'node:path'
import { pinup } from '@zvirb/pinup-canvas/vite'
import { AGENT_PATH, type AgentStatus } from '@zvirb/pinup-core'
import { loadConfig } from '@zvirb/pinup-core/node'
import { chromium, type Page } from 'playwright-core'
import { createServer, type InlineConfig } from 'vite'

const OUT = resolve('docs/screenshots')
const VIEWPORT = { width: 1440, height: 900 }
const PORT = 5199

const example = resolve('examples/react')
// The agents' copies go in the example's .pinup/, removed afterwards: never over someone's own.
const copies = join(example, '.pinup')
if (existsSync(copies)) {
  console.error(`${copies} exists (an agent's work?): move it away first`)
  process.exit(1)
}

const scratch = mkdtempSync(join(tmpdir(), 'pinup-shots-'))
const comments = join(scratch, 'comments.json')
copyFileSync(join(OUT, 'comments.json'), comments)
mkdirSync(join(scratch, 'bin'))
copyFileSync(resolve('scripts/screenshot-agent.cjs'), join(scratch, 'bin/claude'))
chmodSync(join(scratch, 'bin/claude'), 0o755)
process.env['PATH'] = `${join(scratch, 'bin')}${delimiter}${process.env['PATH'] ?? ''}`

const { config, root } = await loadConfig(example)
const extra = (config.vite ?? {}) as InlineConfig
const server = await createServer({
  ...extra,
  configFile: false,
  root,
  appType: 'custom',
  logLevel: 'warn',
  plugins: [
    ...(extra.plugins ?? []),
    pinup({
      config: {
        ...config,
        comments,
        agent: { backend: 'claude', maxAgents: 2, isolation: 'worktree', commands: ['pnpm check'] },
      },
      root,
    }),
  ],
  server: { port: PORT, strictPort: true },
})
await server.listen()

// Both agents on their comment, with their steps in, before the first shot.
for (let tries = 0; ; tries++) {
  const status = (await (
    await fetch(`http://localhost:${PORT}${AGENT_PATH}`)
  ).json()) as AgentStatus
  if (status.workers.filter((w) => w.running && (w.current?.steps.length ?? 0) >= 4).length === 2)
    break
  if (tries > 100)
    throw new Error(`the agents didn't start: ${status.error ?? JSON.stringify(status.workers)}`)
  await new Promise((done) => setTimeout(done, 200))
}

const executablePath =
  process.env['PINUP_CHROMIUM'] ??
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({
  headless: true,
  ...(executablePath === undefined ? {} : { executablePath }),
})

const settle = (page: Page, ms = 700) => page.waitForTimeout(ms)

async function canvas(viewport = VIEWPORT): Promise<Page> {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 })
  await page.goto(`http://localhost:${PORT}/`)
  await page.locator('[data-ui="Artboard"]').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await settle(page)
  return page
}

const openThread = (page: Page, text: string) =>
  page.locator('[data-ui="CommentList"]').getByText(text).click()

/** Zooms to one board, as picking it in the outline does. */
const focus = (page: Page, board: string) =>
  page.locator('[data-ui="Outline"]').getByText(board, { exact: true }).click()

const shots: Record<string, (page: Page) => Promise<void>> = {
  async '1-canvas'() {},
  async '2-thread'(page) {
    await openThread(page, 'The like count')
  },
  async '3-themes'(page) {
    await page.getByRole('button', { name: 'Dark canvas' }).click()
    await page.getByText('All themes', { exact: true }).click()
    await focus(page, 'Feed')
  },
  async '4-languages'(page) {
    await page.getByRole('button', { name: 'Language' }).click()
    await page.getByText('All languages', { exact: true }).click()
    await focus(page, 'Feed')
  },
  async '5-checks'(page) {
    await page.keyboard.press('r')
  },
}

const only = process.argv.slice(2)
try {
  for (const [name, run] of Object.entries(shots)) {
    if (only.length > 0 && !only.some((o) => name.includes(o))) continue
    // The open thread runs long: a taller window keeps the agent's steps in it.
    const page = await canvas(name === '2-thread' ? { ...VIEWPORT, height: 1200 } : VIEWPORT)
    await run(page)
    await settle(page)
    await page.screenshot({ path: join(OUT, `${name}.png`) })
    console.log(`docs/screenshots/${name}.png`)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
  rmSync(copies, { recursive: true, force: true })
  rmSync(scratch, { recursive: true, force: true })
}
