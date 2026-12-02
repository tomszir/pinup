// What the canvas shows: the boards from `virtual:pinup` (replaced whenever a board file changes),
// and which themes and languages are on screen.
import * as initial from 'virtual:pinup'
import type { Locale, Theme } from '@zvirb/pinup-core'
import { language, value, view } from './state.ts'

export type Loaded = Pick<
  typeof initial,
  'config' | 'boards' | 'problems' | 'tokenProblems' | 'branches'
>
export type BranchView = Loaded['branches'][number]

export const current = value<Loaded>({
  config: initial.config,
  boards: initial.boards,
  problems: initial.problems,
  tokenProblems: initial.tokenProblems,
  branches: initial.branches ?? [],
})

/** The `view` or `language` that lays every theme or language side by side. */
export const ALL = 'all'

const config = () => current.get().config

export const themeLabels = (): Record<string, string> =>
  Object.fromEntries(config().themes.map((t) => [t.id, t.label]))
export const allThemes = (): boolean => view.get() === ALL
export const allLocales = (): boolean => language.get() === ALL && config().locales.length > 1

export function shownThemes(): Theme[] {
  if (allThemes()) return config().themes
  const theme = config().themes.find((t) => t.id === view.get()) ?? config().themes[0]
  return theme === undefined ? [] : [theme]
}

/** `[undefined]` for a project without locales: one row, no `lang`. */
export function shownLocales(): (Locale | undefined)[] {
  const { locales } = config()
  if (locales.length === 0) return [undefined]
  if (allLocales()) return locales
  return [locales.find((l) => l.id === language.get()) ?? locales[0]]
}

/** After a config change: fall back to the defaults if the remembered view no longer exists. */
export function ensureView(): void {
  const { themes, locales, defaultTheme, defaultLocale } = config()
  if (view.get() !== ALL && !themes.some((t) => t.id === view.get())) view.set(defaultTheme)
  if (locales.length > 0 && !allLocales() && !locales.some((l) => l.id === language.get())) {
    language.set(defaultLocale ?? locales[0]?.id ?? '')
  }
}

/** Next language, then All: one key walks every translation. */
export function cycleLanguage(): void {
  const { locales } = config()
  const ids = [...locales.map((l) => l.id), ...(locales.length > 1 ? [ALL] : [])]
  if (ids.length === 0) return
  language.set(ids[(ids.indexOf(language.get()) + 1) % ids.length] ?? ALL)
}
