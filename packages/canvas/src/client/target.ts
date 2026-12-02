// WCAG 2.5.8 Target Size (Minimum), with its spacing exception: a target under 24×24 still passes
// when a 24px circle centred on it touches no other target, and no other small target's circle.
// Pure geometry, so it is tested without a browser (target.test.ts).

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const centre = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/** How far a point is from a box: 0 inside it. */
function distance(point: { x: number; y: number }, box: Box): number {
  const dx = Math.max(box.x - point.x, 0, point.x - (box.x + box.width))
  const dy = Math.max(box.y - point.y, 0, point.y - (box.y + box.height))
  return Math.hypot(dx, dy)
}

/** Measured zoomed out, 24px comes back as 23.99: half a pixel short is still 24. */
const SLACK = 0.5

/** For each box: true when it fails, i.e. it is too small and too close to another target. */
export function tooSmall(boxes: Box[], min = 24): boolean[] {
  const small = boxes.map((box) => box.width + SLACK < min || box.height + SLACK < min)
  return boxes.map((box, i) => {
    if (!small[i]) return false
    const c = centre(box)
    return boxes.some((other, j) => {
      if (j === i) return false
      if (distance(c, other) < min / 2) return true
      if (!small[j]) return false
      const o = centre(other)
      return Math.hypot(c.x - o.x, c.y - o.y) < min
    })
  })
}
