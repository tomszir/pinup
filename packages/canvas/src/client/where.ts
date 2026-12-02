// What an artboard's frame says about it: the attributes ./live-artboard.tsx puts on it.
import type { Where } from './anchor.ts'

export function frameAttributes(where: Where, key: string, themeLabel: string) {
  return {
    'data-layer': key,
    'data-artboard': `${where.board}/${where.artboard}`,
    'data-artboard-theme': where.theme,
    'data-artboard-locale': where.locale,
    'data-theme-label': themeLabel,
    'data-source': where.source,
  }
}

export function frameWhere(frame: HTMLElement): Where {
  const [board = '', artboard = ''] = (frame.dataset['artboard'] ?? '').split('/')
  const locale = frame.dataset['artboardLocale']
  return {
    board,
    artboard,
    source: frame.dataset['source'] ?? '',
    theme: frame.dataset['artboardTheme'] ?? '',
    ...(locale ? { locale } : {}),
  }
}
