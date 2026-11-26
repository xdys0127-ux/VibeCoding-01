import type { CutFrame, CutPoint } from './pixel-studio-cut'

export type StudioComparison = { width: number; height: number; change: Uint8Array }

function getLuma(frame: CutFrame) {
  const values = new Uint8Array(frame.width * frame.height)
  for (let i = 0; i < values.length; i++) {
    const k = i * 4
    values[i] = (frame.data[k] + frame.data[k + 1] * 2 + frame.data[k + 2]) >> 2
  }
  return values
}

function align(reference: Uint8Array, current: Uint8Array, width: number, height: number) {
  const reach = Math.max(1, Math.min(12, Math.floor(Math.min(width, height) * .025)))
  const stride = Math.max(3, Math.floor(Math.min(width, height) / 60)), margin = reach + 2
  let best = { dx: 0, dy: 0, cost: Infinity }
  function check(dx: number, dy: number) {
    let cost = (dx * dx + dy * dy) * .14
    for (let y = margin; y < height - margin; y += stride) for (let x = margin; x < width - margin; x += stride) {
      const a = y * width + x, b = a + dy * width + dx
      const horizontal = current[a + 1] - current[a - 1] - reference[b + 1] + reference[b - 1]
      const vertical = current[a + width] - current[a - width] - reference[b + width] + reference[b - width]
      cost += Math.min(36, Math.abs(horizontal) + Math.abs(vertical))
    }
    if (cost < best.cost) best = { dx, dy, cost }
  }
  check(0, 0)
  const radius = reach - reach % 2
  for (let dy = -radius; dy <= radius; dy += 2) for (let dx = -radius; dx <= radius; dx += 2) check(dx, dy)
  const { dx, dy } = best
  for (let y = dy - 1; y <= dy + 1; y++) for (let x = dx - 1; x <= dx + 1; x++) {
    if (Math.abs(x) <= reach && Math.abs(y) <= reach) check(x, y)
  }
  return best
}

export function compareStudioFrames(background: CutFrame, foreground: CutFrame): StudioComparison | null {
  const { width, height, data } = foreground
  if (background.width !== width || background.height !== height || width < 12 || height < 12) return null
  const reference = getLuma(background), current = getLuma(foreground)
  const { dx, dy } = align(reference, current, width, height)
  const left = Math.max(1, -dx + 1), right = Math.min(width - 1, width - dx - 1)
  const top = Math.max(1, -dy + 1), bottom = Math.min(height - 1, height - dy - 1)
  const offset = dy * width + dx, old = background.data
  const changes = [[], [], []] as number[][]
  for (let y = top; y < bottom; y += 7) for (let x = left; x < right; x += 7) {
    const i = y * width + x, j = i + offset
    for (let c = 0; c < 3; c++) changes[c].push(data[i * 4 + c] - old[j * 4 + c])
  }
  const [dr, dg, db] = changes.map(channel => {
    channel.sort((a, b) => a - b)
    return Math.max(-26, Math.min(26, channel[channel.length >> 1]))
  })
  const change = new Uint8Array(width * height)
  let broadChange = 0
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    const i = y * width + x, j = i + offset, a = 4 * i, b = 4 * j
    const r = Math.max(0, Math.min(255, old[b] + dr)), g = Math.max(0, Math.min(255, old[b + 1] + dg))
    const blue = Math.max(0, Math.min(255, old[b + 2] + db))
    const redDiff = Math.abs(data[a] - r), greenDiff = Math.abs(data[a + 1] - g), blueDiff = Math.abs(data[a + 2] - blue)
    let contrast = .54 * Math.max(redDiff, greenDiff, blueDiff) + .46 * (redDiff + greenDiff + blueDiff) / 3
    if (contrast > 12) {
      // A soft shadow dims the reference colors and preserves its local texture.
      const ratio = (data[a] + data[a + 1] + data[a + 2]) / Math.max(1, r + g + blue)
      if (ratio > .61 && ratio < .95) {
        const chroma = Math.max(Math.abs(data[a] - r * ratio), Math.abs(data[a + 1] - g * ratio), Math.abs(data[a + 2] - blue * ratio))
        const texture = Math.max(
          Math.abs(current[i + 1] - current[i - 1] - (reference[j + 1] - reference[j - 1]) * ratio),
          Math.abs(current[i + width] - current[i - width] - (reference[j + width] - reference[j - width]) * ratio),
        )
        if (chroma < 10 && texture < 14) contrast = Math.max(chroma * 1.55, contrast * .32)
      }
    }
    change[i] = Math.round(contrast)
    if (contrast > 21) broadChange++
  }
  // Try again when much of the reference has moved or lighting has changed.
  return broadChange > (right - left) * (bottom - top) * .48 ? null : { width, height, change }
}

export function studioDifferenceMask(comparison: StudioComparison, threshold: number, point?: CutPoint) {
  const { change, width, height } = comparison
  const labels = new Int32Array(change.length), queue = new Int32Array(change.length)
  const minimum = Math.max(12, Math.round(change.length * .00035))
  let best = { label: 0, weight: 0 }, label = 0
  const tapX = point ? point.x * (width - 1) : 0, tapY = point ? point.y * (height - 1) : 0
  const radius = Math.min(width, height) * .052
  let closest = radius * radius, tapped = 0
  for (let p = 0; p < change.length; p++) {
    if (labels[p] || change[p] < threshold) continue
    label++
    let head = 0, end = 1, strength = 0, distance = Infinity
    const weak = threshold * .70
    queue[0] = p
    labels[p] = label
    function add(q: number) {
      if (labels[q] || change[q] < weak) return
      labels[q] = label
      queue[end++] = q
    }
    while (head < end) {
      const i = queue[head++], x = i % width, y = Math.floor(i / width)
      if (change[i] >= threshold) strength++
      if (point) distance = Math.min(distance, (x - tapX) ** 2 + (y - tapY) ** 2)
      if (x > 0) add(i - 1)
      if (x < width - 1) add(i + 1)
      if (y > 0) add(i - width)
      if (y < height - 1) add(i + width)
    }
    if (strength < minimum) continue
    if (strength > best.weight) best = { label, weight: strength }
    if (distance < closest) { closest = distance; tapped = label }
  }
  const selected = point ? tapped : best.label
  if (!selected) return null
  return Uint8Array.from(labels, value => Number(value === selected))
}

export function studioOutlineMask(width: number, height: number, points: CutPoint[]) {
  const mask = new Uint8Array(width * height)
  const vertices = points.map(p => ({ x: p.x * width, y: p.y * height }))
  for (let y = 0; y < height; y++) {
    const line = y + .5, intersections: number[] = []
    for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
      const a = vertices[i], b = vertices[j]
      if ((a.y > line) === (b.y > line)) continue
      intersections.push(a.x + (line - a.y) * (b.x - a.x) / (b.y - a.y))
    }
    intersections.sort((a, b) => a - b)
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      const start = Math.max(0, Math.ceil(intersections[i] - .5)), end = Math.min(width, Math.ceil(intersections[i + 1] - .5))
      mask.fill(1, y * width + start, y * width + end)
    }
  }
  return mask
}
