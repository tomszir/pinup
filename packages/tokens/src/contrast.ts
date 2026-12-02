// WCAG 2 contrast, with translucent colours composited onto what is under them first: a
// `#0000001a` line means nothing until you know what it lies on.
export type Rgba = [number, number, number, number]

/** `#rgb`, `#rrggbb` or `#rrggbbaa`. Other formats are refused so every colour can be checked. */
export function parseHex(value: string): Rgba {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value)?.[1]
  if (hex === undefined) throw new Error(`"${value}" is not a #rgb, #rrggbb or #rrggbbaa colour`)
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
  const at = (i: number) => Number.parseInt(full.slice(i, i + 2), 16)
  return [at(0), at(2), at(4), full.length === 8 ? at(6) / 255 : 1]
}

/** A translucent colour as it actually appears over an opaque one. */
export function composite(top: Rgba, under: Rgba): Rgba {
  const a = top[3]
  return [0, 1, 2]
    .map((i) => Math.round((top[i] as number) * a + (under[i] as number) * (1 - a)))
    .concat(1) as Rgba
}

export function luminance([r, g, b]: Rgba | [number, number, number]): number {
  const channel = (c: number) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function ratio(
  a: Rgba | [number, number, number],
  b: Rgba | [number, number, number],
): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** WCAG 2 contrast of `fg` over `bg`, compositing translucency over `base` (the page). */
export function contrast(fg: string, bg: string, base = '#ffffff'): number {
  const page = parseHex(base)
  const under = composite(parseHex(bg), page)
  return ratio(composite(parseHex(fg), under), under)
}
