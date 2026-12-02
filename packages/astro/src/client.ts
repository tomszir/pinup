// The browser half: fetches an artboard's HTML from astro dev and mounts it without an iframe.
// Styles and scripts from the rendered page are hoisted into the canvas once, deduplicated.
import type { Renderer } from '@zvirb/pinup-core'

const hoisted = new Set<string>()

function hoist(node: Element): void {
  const key =
    node.getAttribute('data-vite-dev-id') ??
    node.getAttribute('href') ??
    node.getAttribute('src') ??
    node.textContent ??
    ''
  if (hoisted.has(key)) return
  hoisted.add(key)
  document.head.append(revive(node))
}

/** Scripts parsed by DOMParser never run: rebuild them so they do. */
function revive(node: Element): Element {
  if (node.tagName !== 'SCRIPT') return document.importNode(node, true)
  const script = document.createElement('script')
  for (const attribute of node.attributes) script.setAttribute(attribute.name, attribute.value)
  script.textContent = node.textContent
  return script
}

export function astroRenderer(
  path: (board: string, artboard: string) => string,
  board: string,
): Renderer<string> {
  return {
    name: 'astro',
    async mount(target, render, context) {
      const artboard = render(context)
      const query = new URLSearchParams({ theme: context.theme.id })
      if (context.locale !== undefined) query.set('locale', context.locale.id)
      const response = await fetch(`${path(board, artboard)}?${query}`)
      const text = await response.text()
      if (!response.ok)
        throw new Error(
          `astro dev answered ${response.status} for ${board}/${artboard}:\n${text.slice(0, 2000)}`,
        )
      const doc = new DOMParser().parseFromString(text, 'text/html')
      for (const node of doc.head.querySelectorAll('style, link[rel="stylesheet"], script'))
        hoist(node)
      const scripts = [...doc.body.querySelectorAll('script')]
      for (const script of scripts) script.remove()
      target.replaceChildren(
        ...[...doc.body.childNodes].map((node) => document.importNode(node, true)),
      )
      for (const script of scripts) {
        if (script.type === 'module' || script.src) hoist(script)
        else target.append(revive(script))
      }
      return () => target.replaceChildren()
    },
  }
}
