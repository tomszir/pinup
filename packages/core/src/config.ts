// `pinup.config.ts` at the project root. Read by the CLI and the dev server, never by the browser
// as a whole: only the serialisable parts (`ClientConfig`) reach the canvas.
import type { AgentConfig } from './agent.ts'
import type { Device, Locale, Theme } from './board.ts'

export interface Boundary {
  /** Directories (relative to the project root) that hold the shared UI and its boards. */
  ui: string[]
  /**
   * Files or directories skipped by `pinup check` and default board discovery, as globs relative
   * to the project root (or to a `ui` directory), e.g. `['apps/app/src/features/widget/**']`.
   */
  exclude?: string[]
  /**
   * Files outside `boundary.ui` that relative imports from UI code may reach, as globs relative to
   * the project root, e.g. `['apps/app/src/platform/*\/*.ts']` for pure platform contracts.
   */
  allow?: string[]
  /**
   * Import specifiers UI code must never use: app code, routers, data layers. Globs with `*`.
   * Default: `['apps/*', '**\/apps/*']` plus whatever you add.
   */
  forbid?: string[]
  /**
   * Fail on `@media (min-width|max-width)` in UI CSS. Default off: the canvas adapts width media
   * queries (and vw, vh) to each artboard. Turn it on to have the code itself use `@container`.
   */
  containerQueries?: boolean
  /**
   * Fail when a component file never names itself (files matching `ui/<name>/<name>.<ext>`): no
   * `data-ui`, and no attribute passing its name to a shell (`<Section ui="Team">`). `exempt`
   * lists component folders that have no root of their own (`['container']`).
   */
  dataUi?: boolean | { exempt?: string[] }
}

export type TokenRole = 'surface' | 'fill' | 'text' | 'edge' | 'decor' | 'on'

export interface TokenRoleInput {
  role: TokenRole
  /** For a fill: the colour that goes on it. For an `on` colour: the fill it goes on. */
  pair?: string
  /** For a surface: the surfaces it is placed on. */
  over?: string[]
  description?: string
}

export interface TokensConfig {
  /** The DTCG tokens.json, relative to the project root. */
  source: string
  /** Generated CSS custom properties. */
  css: string
  /** Generated JS values per theme, for React Native. Optional. */
  native?: string
  /** `--<prefix>-color-ink`. Short and the project's own: `chirp`, `kk`, `nb`. */
  prefix: string
  /**
   * `'pinup'` (default) requires Pinup's full scale, type and colour contract. `'custom'` checks
   * contrast pairings, surface steps and the 12px type floor on a project's own token names.
   */
  contract?: 'pinup' | 'custom'
  /**
   * Maps colour token names (e.g. `background`, `foreground`, `primary`) to contrast roles so a
   * project's own tokens are pair-checked without editing tokens.json.
   */
  roles?: Record<string, TokenRole | TokenRoleInput>
}

export interface PinupConfig {
  /** Shown in the canvas toolbar, and the tab's title. */
  name: string
  /**
   * The project's mark, next to `name` in the toolbar and as the tab's icon: an image file relative
   * to the project root (SVG, PNG, ...), or a URL. Square reads best. Default: Pinup's pin.
   */
  logo?: string
  /** Globs (relative to the project root) for board files. Default: every `*.pinup.*` under `ui`. */
  boards?: string[]
  /** Modules imported once before any board: global CSS, fonts, token sheets. */
  setup?: string[]
  themes: Theme[]
  /** Default `light`-ish first theme. */
  defaultTheme?: string
  /** Languages the UI ships in. The canvas gets a language switcher and an "All languages" view. */
  locales?: Locale[]
  defaultLocale?: string
  /** The project's design tokens: built to CSS by `pinup tokens` and the dev server, checked by `pinup check`. */
  tokens?: TokensConfig
  /** Default: desktop 1280×860, tablet 834×1112, mobile 390×844. */
  devices?: Record<string, Device>
  /** The comments file. Default `design/comments.json`. */
  comments?: string
  boundary: Boundary
  /**
   * Extra Vite config for `pinup dev`: framework plugins (`react()`, `solid()`, the React Native
   * preset), aliases. Astro projects use the `@zvirb/pinup-astro` integration instead.
   */
  vite?: Record<string, unknown> & { plugins?: unknown[] }
  /**
   * The canvas agent: `pinup dev` runs one agent process and hands it open comments one at a
   * time; the canvas shows it working. Off unless set.
   */
  agent?: AgentConfig
  /**
   * Adapt the app's CSS to the canvas (default true): rules apply inside artboards only, `html`,
   * `body` and `:root` mean the artboard root, width media queries become container queries, and
   * vw / vh follow the artboard. The app's own pages are never touched.
   */
  adaptCss?: boolean
  /** Dev-server port. Default: stable per checkout, 5200-5799 (`PINUP_PORT` overrides). */
  port?: number
}

export interface PinupConfigInput extends Omit<PinupConfig, 'name' | 'themes' | 'boundary'> {
  /** Defaults to package.json's name, or the folder name. */
  name?: string
  /** Defaults to Light and Dark (`[data-theme]`). */
  themes?: Theme[]
  /** Defaults to `packages/ui/src` (monorepo) or `src/components` (single app). */
  boundary?: Partial<Boundary>
}

export const defineConfig = (config: PinupConfigInput = {}): PinupConfigInput => config

export const DEFAULT_THEMES: Theme[] = [
  { id: 'light', label: 'Light', attributes: { 'data-theme': 'light' } },
  { id: 'dark', label: 'Dark', attributes: { 'data-theme': 'dark' } },
]

export const DEFAULT_DEVICES: Record<string, Device> = {
  desktop: { width: 1280, height: 860 },
  tablet: { width: 834, height: 1112 },
  mobile: { width: 390, height: 844 },
}

/** What the canvas page gets. */
export interface ClientConfig {
  name: string
  /** `config.logo`, as a URL the page can load (the plugin resolves a file through Vite). */
  logo?: string | undefined
  themes: Theme[]
  defaultTheme: string
  devices: Record<string, Device>
  locales: Locale[]
  defaultLocale: string | undefined
  /** `pinup comments` or the like: shown in the panel so a reviewer knows what agents run. */
  agentHint: string
  adaptCss: boolean
}

export function clientConfig(config: PinupConfig): ClientConfig {
  const first = config.themes[0]
  if (first === undefined) throw new Error('pinup.config: `themes` needs at least one theme')
  return {
    name: config.name,
    logo: config.logo,
    themes: config.themes,
    defaultTheme: config.defaultTheme ?? first.id,
    devices: { ...DEFAULT_DEVICES, ...config.devices },
    locales: config.locales ?? [],
    defaultLocale: config.defaultLocale ?? config.locales?.[0]?.id,
    agentHint: 'pinup comments',
    adaptCss: config.adaptCss !== false,
  }
}

export function boardGlobs(config: PinupConfig): string[] {
  return config.boards ?? config.boundary.ui.map((dir) => `${dir.replace(/\/$/, '')}/**/*.pinup.*`)
}

/** Turns a simple path glob (`*`, `**`, `/**`) into a full-path RegExp. */
export function globToRegExp(glob: string): RegExp {
  const trimmed = glob.replaceAll('\\', '/').replace(/\/+$/, '')
  const pattern = trimmed
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '(?:.*/)?')
    .replace(/\/\*\*/g, '(?:/.*)?')
    .replace(/\*\*/g, '.*')
    .replace(/\*/g, '[^/]*')
  return new RegExp(`^${pattern}$`)
}

/** Whether a project-relative path (e.g. `apps/app/src/features/widget/a.tsx`) matches `boundary.exclude`. */
export function isBoundaryExcluded(relPath: string, boundary: Boundary): boolean {
  const patterns = boundary.exclude
  if (patterns === undefined || patterns.length === 0) return false
  const norm = relPath.replaceAll('\\', '/').replace(/^\/+/, '')
  const candidates = [norm]
  for (const uiDir of boundary.ui) {
    const prefix = `${uiDir.replaceAll('\\', '/').replace(/\/+$/, '')}/`
    if (norm.startsWith(prefix)) candidates.push(norm.slice(prefix.length))
  }
  return patterns.some((raw) => {
    const clean = raw.replaceAll('\\', '/').replace(/\/+$/, '')
    const re = globToRegExp(clean)
    return candidates.some(
      (candidate) =>
        re.test(candidate) || (!clean.includes('*') && candidate.startsWith(`${clean}/`)),
    )
  })
}

/** The CSS selector a theme's tokens go under: its attributes, e.g. `[data-theme="dark"]`. */
export function themeSelector(theme: Theme): string {
  const parts = Object.entries(theme.attributes).map(([name, value]) =>
    name === 'class'
      ? value
          .split(/\s+/)
          .filter(Boolean)
          .map((c) => `.${c}`)
          .join('')
      : `[${name}="${value.replaceAll('"', '\\"')}"]`,
  )
  return parts.join('') || ':root'
}
