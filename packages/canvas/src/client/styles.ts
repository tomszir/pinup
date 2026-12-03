// The app's stylesheets, adapted for the canvas as they arrive (../adapt-css.ts): Vite's <style>
// tags, their hot updates, the styles an Astro artboard brings, and <link>ed sheets. The canvas's
// own CSS is left alone. `adaptCss: false` in the config turns it off.
import { adaptCss } from '../adapt-css.ts'

/** The canvas's own styles: Pinup's chrome and canvas packages, from npm or from this repo. */
const OWN = /(?:@zvirb\/pinup-|\/packages\/)(?:canvas|chrome)\//

const own = (element: Element) =>
  OWN.test(element.getAttribute('data-vite-dev-id') ?? element.getAttribute('href') ?? '')

function adaptStyle(style: HTMLStyleElement) {
  if (own(style) || style.id === 'react-native-stylesheet') return
  const text = style.textContent ?? ''
  // CSSOM-managed sheets (e.g. react-native-web's `sheet.insertRule`) have empty textContent:
  // assigning to textContent would wipe every inserted rule.
  if (text.trim() === '' && (style.sheet?.cssRules.length ?? 0) > 0) return
  const adapted = adaptCss(text)
  if (adapted !== text) style.textContent = adapted
}

/** A linked sheet: fetched, adapted into a <style> after it, and the link switched off. */
async function adaptLink(link: HTMLLinkElement) {
  if (own(link) || link.dataset['pinupAdapted'] !== undefined) return
  link.dataset['pinupAdapted'] = ''
  try {
    const response = await fetch(link.href)
    if (!response.ok) return
    const base = response.url || link.href
    // url() in the sheet is relative to the sheet, not the page it now sits in.
    const css = (await response.text()).replace(
      /url\(\s*(['"]?)([^'")]+)\1\s*\)/g,
      (match, quote: string, url: string) =>
        /^(?:data:|#|[a-z]+:)/i.test(url)
          ? match
          : `url(${quote}${new URL(url, base).href}${quote})`,
    )
    const style = document.createElement('style')
    style.textContent = adaptCss(css)
    link.after(style)
    link.disabled = true
  } catch {
    // A sheet that can't be fetched stays as it was: unadapted, but there.
  }
}

function adapt(node: Node) {
  if (node instanceof HTMLStyleElement) adaptStyle(node)
  else if (node instanceof HTMLLinkElement && node.rel === 'stylesheet') void adaptLink(node)
  else if (node instanceof Element)
    for (const child of node.querySelectorAll('style, link')) adapt(child)
}

export function adaptStyles(): void {
  adapt(document.head)
  new MutationObserver((records) => {
    for (const record of records) {
      // A hot update rewrites a <style>'s text in place.
      const target = record.target
      if (target instanceof HTMLStyleElement) adaptStyle(target)
      else if (target.parentNode instanceof HTMLStyleElement) adaptStyle(target.parentNode)
      for (const node of record.addedNodes) adapt(node)
    }
  }).observe(document.head, { childList: true, subtree: true, characterData: true })
}
