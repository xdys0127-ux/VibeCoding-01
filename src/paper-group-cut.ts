import { paperCutMargin } from './paper-cut-mask'

type Point = { x: number; y: number }
type Bounds = { left: number; right: number; top: number; bottom: number }
export type MaskGrid = { width: number; height: number; data: Uint8Array }
export type PaperMask = MaskGrid & { faces?: MaskGrid; shoulders?: Point[] }

function neighbors(a: Bounds, b: Bounds, mask: MaskGrid) {
  const aHeight = a.bottom - a.top, bHeight = b.bottom - b.top
  const shorter = Math.min(aHeight, bHeight)
  const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
  const gap = Math.max(a.left - b.right, b.left - a.right) * mask.width
  return shorter >= .43 * Math.max(aHeight, bHeight) && overlap >= .55 * shorter &&
    gap <= .24 * shorter * mask.height
}

function containsPair(centers: Point[], mask: MaskGrid, separation: number) {
  return centers.some((p, i) => centers.some((q, j) => j > i &&
    Math.hypot((p.x - q.x) * mask.width, (p.y - q.y) * mask.height) > separation))
}

// Overlapping faces can hide a person from both upper-body cues. Look for
// several leg-width runs persisting through the calves of the same silhouette.
function hasMultipleLegs(mask: MaskGrid, box: Bounds, hasUpperBody: boolean) {
  const height = (box.bottom - box.top) * mask.height
  const x0 = Math.floor(box.left * mask.width), x1 = Math.min(mask.width, Math.ceil(box.right * mask.width))
  const minLeg = Math.max(3, height * .033), minGap = Math.max(2, height * .021)
  let crowdedRows = 0
  for (const level of [.73, .79, .85, .89]) {
    const y = Math.min(mask.height - 1, Math.floor(box.top * mask.height + height * level))
    const row = y * mask.width
    let legs = 0, lastEnd = -Infinity, x = x0
    while (x < x1) {
      while (x < x1 && mask.data[row + x] < 148) x++
      const start = x
      while (x < x1 && mask.data[row + x] >= 148) x++
      if (x - start >= minLeg) {
        if (start - lastEnd >= minGap) legs++
        lastEnd = x
      }
    }
    if (legs >= (hasUpperBody ? 3 : 4)) crowdedRows++
  }
  return crowdedRows >= 3
}

// A convex envelope of the occupied lower rows turns notches into straight cuts.
// Interior clutter never becomes a vertex. Two adjacent samples support each tip.
function fillLowerHull(ctx: CanvasRenderingContext2D, mask: MaskGrid, box: Bounds) {
  const { width, height, data } = mask
  const x0 = Math.max(0, Math.floor(box.left * width)), x1 = Math.min(width - 1, Math.ceil(box.right * width))
  const y0 = Math.floor((box.top + .63 * (box.bottom - box.top)) * height)
  const y1 = Math.min(height - 1, Math.ceil(box.bottom * height))
  const left: Point[] = [], right: Point[] = []
  function vertex(chain: Point[], x: number, y: number, side: number) {
    while (chain.length >= 2) {
      const a = chain[chain.length - 2], b = chain[chain.length - 1]
      const turn = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
      if (turn * side > 0) break
      chain.pop()
    }
    chain.push({ x, y })
  }
  for (let y = y0; y <= y1; y++) {
    const row = y * width
    let lo = x0, hi = x1
    while (lo < hi && (data[row + lo] < 148 || data[row + lo + 1] < 148)) lo++
    if (lo >= hi) continue
    while (hi > lo && (data[row + hi] < 148 || data[row + hi - 1] < 148)) hi--
    vertex(left, lo + .5, y + .5, -1)
    vertex(right, hi + .5, y + .5, 1)
  }
  if (left.length < 2) return
  ctx.beginPath()
  ctx.moveTo(left[0].x, left[0].y)
  for (const point of left.slice(1)) ctx.lineTo(point.x, point.y)
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y)
  // Across a wide opening, join two supported points on the inner legs so the
  // angle of the cut follows the pose.
  const top = Math.floor(left[0].y), first = Math.floor(left[0].x)
  for (let x = Math.floor(right[0].x); x > first;) {
    while (x > first && data[top * width + x] >= 148) x--
    const end = x + 1
    while (x > first && data[top * width + x] < 148) x--
    const gap = end - x - 1
    if (gap < Math.max(4, (y1 - top) * .12)) continue
    const depth = Math.min(gap, (y1 - top) * .65)
    function anchor(edge: number, side: number, reach: number) {
      const low = Math.max(x0, edge - (side < 0 ? gap/3 : gap/2))
      const high = Math.min(x1, edge + (side < 0 ? gap/2 : gap/3))
      for (let y = Math.floor(top + reach); y > top; y--) {
        let col = side < 0 ? Math.floor(high) : Math.ceil(low)
        for (; col >= low && col <= high; col += side) {
          if (data[y * width + col] >= 148) return { x: col + .5, y: y + .5 }
        }
      }
      return { x: edge + .5, y: top + .5 }
    }
    const a = anchor(end, 1, depth * .60), b = anchor(x, -1, depth)
    ctx.lineTo(end + .5, top + .5); ctx.lineTo(a.x, a.y)
    ctx.lineTo(b.x, b.y); ctx.lineTo(x + .5, top + .5)
  }
  ctx.closePath()
  ctx.fill()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 2 * paperCutMargin(width, height)
  ctx.stroke()
}

export function createPaperGroupCut() {
  let previous: (Bounds & { seen: number })[] = []
  return {
    clear() { previous = [] },
    draw(ctx: CanvasRenderingContext2D, mask: PaperMask, bodies: Bounds[], faces: Point[]) {
      const now = performance.now(), pending = [...bodies], next: typeof previous = []
      while (pending.length) {
        const group = [pending.pop()!]
        for (const body of group) {
          for (let i = pending.length - 1; i >= 0; i--) {
            if (neighbors(body, pending[i], mask)) group.push(pending.splice(i, 1)[0])
          }
        }
        const box = {
          left: Math.min(...group.map(b => b.left)), top: Math.min(...group.map(b => b.top)),
          right: Math.max(...group.map(b => b.right)), bottom: Math.max(...group.map(b => b.bottom)),
        }
        const inBox = (p: Point) => p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom
        const heads = faces.filter(inBox), shoulders = mask.shoulders?.filter(inBox) ?? []
        const separation = (box.bottom - box.top) * mask.height * .12
        const crowded = group.length > 1 || containsPair(heads, mask, separation) || containsPair(shoulders, mask, separation) ||
          hasMultipleLegs(mask, box, heads.length + shoulders.length > 0)
        // A brief detection dropout keeps the group classification. Its polygon is always rebuilt from this frame.
        const prior = previous.find(b => now - b.seen < 300 &&
          Math.max(Math.abs(box.left - b.left), Math.abs(box.right - b.right)) < .10 * (b.right - b.left) &&
          Math.max(Math.abs(box.top - b.top), Math.abs(box.bottom - b.bottom)) < .10 * (b.bottom - b.top))
        if (!crowded && !prior) continue
        next.push({ ...box, seen: crowded ? now : prior!.seen })
        fillLowerHull(ctx, mask, box)
      }
      previous = next
    },
  }
}
