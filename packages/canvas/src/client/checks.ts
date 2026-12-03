// The readability checks on the live canvas: re-run whenever an artboard's page changes, as signals
// the toolbar (count), the left island (list) and each artboard's layer (boxes) read. The rules
// themselves are in ./audit.ts.
import { hot, tokenProblems } from 'virtual:pinup'
import type { CheckedView, IssueView, TokenIssue } from '@zvirb/pinup-chrome'
import { createRoot, createSignal } from 'solid-js'
import { anchorFor, artboardBox } from './anchor.ts'
import { create } from './api.ts'
import { auditRoot, type Issue, type Kind } from './audit.ts'
import type { Board } from './board.ts'
import { camera } from './state.ts'
import { frameWhere } from './where.ts'

const LABELS: Record<Kind, string> = {
  contrast: 'Contrast',
  size: 'Text size',
  target: 'Target size',
  clipped: 'Clipped text',
  measure: 'Line length',
  name: 'No name',
  image: 'No alt',
}

/** What the all-clear says was checked: the rules, by what they look at. */
const RULES = [
  'Contrast',
  'Text size',
  'Target size',
  'Clipped text',
  'Line length',
  'Names',
  'Alt text',
]

interface Found extends Issue {
  key: string
  layer: string
  box: { x: number; y: number; width: number; height: number }
}

/** A stable id per element, so a pinned issue stays pinned when the checks re-run. */
const ids = new WeakMap<Element, number>()
let next = 0
const idOf = (element: Element) => {
  let id = ids.get(element)
  if (id === undefined) {
    id = ++next
    ids.set(element, id)
  }
  return id
}

export const checks = createRoot(() => {
  const [open, setOpen] = createSignal(false)
  const [found, setFound] = createSignal<Found[]>([])
  const [checked, setChecked] = createSignal<CheckedView | undefined>()
  const [tokens, setTokens] = createSignal<TokenIssue[]>(tokenProblems)
  const [pinned, setPinned] = createSignal<ReadonlySet<string>>(new Set())
  let board: Board | undefined

  const run = (world: HTMLElement) => {
    const zoom = camera.get().zoom
    const list: Found[] = []
    const themes = new Set<string>()
    const languages = new Set<string>()
    let artboards = 0
    for (const frame of world.querySelectorAll<HTMLElement>('[data-layer]')) {
      const root = frame.querySelector<HTMLElement>('[data-pinup-root]:not([data-pinup-underlay])')
      if (root === null) continue
      artboards++
      themes.add(frame.dataset['artboardTheme'] ?? '')
      languages.add(frame.dataset['artboardLocale'] ?? '')
      for (const issue of auditRoot(root, frame)) {
        list.push({
          ...issue,
          key: `${issue.kind}:${idOf(issue.element)}`,
          layer: frame.dataset['layer'] ?? '',
          box: artboardBox(issue.element, root, zoom),
        })
      }
    }
    setFound(list)
    setChecked({
      artboards,
      themes: themes.size,
      languages: languages.size,
      rules: RULES,
    })
  }

  const watch = (world: HTMLElement, onto: Board) => {
    board = onto
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(() => requestIdleCallback(() => run(world), { timeout: 1000 }), 400)
    }
    // Only a page changing counts: not the labels, pins and boxes the canvas draws round it.
    new MutationObserver((records) => {
      if (records.some((r) => r.target instanceof Node && inPage(r.target))) schedule()
    }).observe(world, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'hidden'],
    })
    hot?.on('vite:afterUpdate', schedule)
    hot?.on('pinup:tokens', (problems: TokenIssue[]) => setTokens(problems))
    schedule()
  }

  const byKey = (key: string) => found().find((issue) => issue.key === key)
  const where = (issue: Found) => {
    const at = frameWhere(issue.wrap)
    return [`${at.board}/${at.artboard}`, issue.wrap.dataset['themeLabel'], at.locale]
      .filter(Boolean)
      .join(' · ')
  }

  return {
    open,
    toggle: () => setOpen(!open()),
    close: () => setOpen(false),
    watch,
    setTokens,
    tokens,
    checked,
    failing: () => found().filter((i) => i.level === 'error').length + tokens().length,
    views: (): IssueView[] =>
      found().map((issue) => ({
        key: issue.key,
        kind: LABELS[issue.kind],
        level: issue.level,
        where: where(issue),
        message: issue.message,
        pinned: pinned().has(issue.key),
      })),
    boxes: (layer: string) => (open() ? found().filter((issue) => issue.layer === layer) : []),
    label: (issue: Found) => `${LABELS[issue.kind]}: ${issue.message}`,
    go: (key: string) => {
      const issue = byKey(key)
      if (issue === undefined) return
      board?.focus(
        issue.wrap,
        issue.box.x + issue.box.width / 2,
        issue.box.y + issue.box.height / 2,
      )
    },
    pin: async (key: string) => {
      const issue = byKey(key)
      if (issue === undefined) return
      const point = { x: issue.box.x + issue.box.width / 2, y: issue.box.y + issue.box.height / 2 }
      setPinned((set) => new Set([...set, key]))
      try {
        await create(
          `[${LABELS[issue.kind]}] ${issue.message}`,
          anchorFor(issue.element, point, frameWhere(issue.wrap)),
        )
      } catch {
        setPinned((set) => new Set([...set].filter((k) => k !== key)))
      }
    },
  }
})

const inPage = (node: Node): boolean => {
  const element = node instanceof Element ? node : node.parentElement
  const root = element?.closest('[data-pinup-root]') ?? null
  return root !== null && !root.hasAttribute('data-pinup-underlay')
}
