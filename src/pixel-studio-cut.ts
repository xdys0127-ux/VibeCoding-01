import type { StudioSprite } from './pixel-studio-state'

export type CutPoint = { x: number; y: number }
export type CutFrame = { data: Uint8ClampedArray; width: number; height: number }
export type CutBox = { x: number; y: number; width: number; height: number }
export type CutResult = { crop: CutBox; width: number; height: number; values: Float32Array }

const bound = (value: number, limit: number) => Math.max(0, Math.min(limit - 1, Math.floor(value)))
const contains = (box: CutBox, x: number, y: number) =>
  x >= box.x && y >= box.y && x < box.x + box.width && y < box.y + box.height

export function seedStudioMask(frame: CutFrame, point: CutPoint, region?: CutBox) {
  const { data, width, height } = frame
  const mask = new Uint8Array(width * height), visited = new Uint8Array(width * height)
  const start = bound(point.y * height, height) * width + bound(point.x * width, width)
  const queue = new Int32Array(mask.length)
  const compare = (a: number, b: number) => Math.abs(data[4 * a] - data[4 * b]) +
    Math.abs(data[4 * a + 1] - data[4 * b + 1]) + Math.abs(data[4 * a + 2] - data[4 * b + 2])
  let head = 0, tail = 1
  queue[0] = start
  visited[start] = mask[start] = 1
  function add(index: number, from: number) {
    if (visited[index] || (region && !contains(region, index % width, Math.floor(index / width))) ||
      data[4 * index + 3] < 128 || compare(index, start) > 135 || compare(index, from) > 54) return
    visited[index] = mask[index] = 1
    queue[tail++] = index
  }
  while (head < tail && tail < mask.length * .88) {
    const at = queue[head++], x = at % width
    if (x > 0) add(at - 1, at)
    if (x < width - 1) add(at + 1, at)
    if (at >= width) add(at - width, at)
    if (at + width < mask.length) add(at + width, at)
  }
  if (tail < 12 || tail >= mask.length * .88) mask.fill(0)
  return mask
}

export function studioCutBox(frame: CutFrame, a: CutPoint, b: CutPoint): CutBox {
  const x = bound(Math.min(a.x, b.x) * frame.width, frame.width)
  const y = bound(Math.min(a.y, b.y) * frame.height, frame.height)
  return { x, y, width: bound(Math.max(a.x, b.x) * frame.width, frame.width) - x + 1,
    height: bound(Math.max(a.y, b.y) * frame.height, frame.height) - y + 1 }
}

export function studioCutCrops(frame: CutFrame, point: CutPoint, region?: CutBox): CutBox[] {
  const full = { x: 0, y: 0, width: frame.width, height: frame.height }
  const crop = (cx: number, cy: number, w: number, h: number) => {
    const width = Math.min(frame.width, Math.max(32, Math.round(w)))
    const height = Math.min(frame.height, Math.max(32, Math.round(h)))
    return { x: Math.max(0, Math.min(frame.width - width, Math.round(cx - width / 2))),
      y: Math.max(0, Math.min(frame.height - height, Math.round(cy - height / 2))), width, height }
  }
  if (region) {
    const side = Math.max(region.width, region.height), x = region.x + region.width / 2, y = region.y + region.height / 2
    return [crop(x, y, side * 1.50, side * 1.50), crop(x, y, side * 2.40, side * 2.40)]
      .filter((candidate, index, all) => index === 0 || candidate.width !== all[0].width || candidate.height !== all[0].height)
  }
  const x = point.x * frame.width, y = point.y * frame.height, edge = Math.min(frame.width, frame.height)
  return [full, crop(x, y, edge * .63, edge * .63), crop(x, y, edge * .34, edge * .34)]
}

function connectedMask(confidence: Float32Array, width: number, start: number, threshold: number) {
  if (confidence[start] < threshold) return null
  const mask = new Uint8Array(confidence.length), queue = new Int32Array(confidence.length)
  queue[0] = start
  mask[start] = 1
  let length = 1
  function add(index: number) {
    if (mask[index] || confidence[index] < threshold) return
    queue[length++] = index
    mask[index] = 1
  }
  for (let i = 0; i < length; i++) {
    const p = queue[i], x = p % width
    if (x > 0) add(p - 1)
    if (x < width - 1) add(p + 1)
    if (p >= width) add(p - width)
    if (p + width < mask.length) add(p + width)
  }
  return { mask, queue, length }
}

export function refineStudioMask(frame: CutFrame, point: CutPoint, results: CutResult[], region?: CutBox) {
  const { data, width, height } = frame
  const px = bound(point.x * width, width), py = bound(point.y * height, height)
  const limit = region ?? { x: 0, y: 0, width, height }
  let score = -Infinity, best: Uint8Array | null = null
  for (const result of results) {
    const { crop, values } = result
    if (values.length !== result.width * result.height || !contains(crop, px, py)) continue
    const confidence = new Float32Array(width * height)
    for (let y = Math.max(crop.y, limit.y); y < Math.min(crop.y + crop.height, limit.y + limit.height); y++) {
      const row = bound((y - crop.y + .5) * result.height / crop.height, result.height) * result.width
      for (let x = Math.max(crop.x, limit.x); x < Math.min(crop.x + crop.width, limit.x + limit.width); x++) {
        const index = y * width + x
        if (data[index * 4 + 3] >= 128) confidence[index] = values[row + bound((x - crop.x + .5) * result.width / crop.width, result.width)]
      }
    }
    // A box can be centered on a handle hole or another transparent part. Use the nearest confident point in that case.
    let start = py * width + px, distance = Infinity
    if (region && confidence[start] < .52) {
      for (let y = region.y; y < region.y + region.height; y++) for (let x = region.x; x < region.x + region.width; x++) {
        const index = y * width + x, d = (x - px) ** 2 + (y - py) ** 2
        if (d < distance && confidence[index] >= .58) { start = index; distance = d }
      }
    }
    for (const threshold of [.49, .63]) {
      const component = connectedMask(confidence, width, start, threshold)
      if (!component) continue
      const { mask, queue, length } = component
      const fraction = length / (limit.width * limit.height)
      if (length < 12 || fraction > (region ? .97 : .87)) continue
      let contrast = 0, edges = 0, clipped = 0, certainty = 0
      for (let i = 0; i < length; i++) {
        const p = queue[i], x = p % width, y = Math.floor(p / width), k = 4 * p
        certainty += confidence[p]
        if (x === crop.x || x === crop.x + crop.width - 1 || y === crop.y || y === crop.y + crop.height - 1) clipped++
        const n = x > 0 && !mask[p - 1] ? p - 1 : x + 1 < width && !mask[p + 1] ? p + 1 :
          y > 0 && !mask[p - width] ? p - width : y + 1 < height && !mask[p + width] ? p + width : -1
        if (n < 0) continue
        contrast += Math.min(105, Math.abs(data[k] - data[n * 4]) + Math.abs(data[k + 1] - data[n * 4 + 1]) + Math.abs(data[k + 2] - data[n * 4 + 2]))
        edges++
      }
      const hasContext = crop.width < width || crop.height < height
      if (hasContext && clipped > Math.max(6, edges * .21) && !region) continue
      const rank = certainty / length * .62 + contrast / Math.max(1, edges) / 110
        - .55 * Math.min(1, clipped / Math.max(1, edges)) - Math.max(0, fraction - .65)
        + .07 * Math.min(1, length / (Math.min(width, height) * .6))
      if (rank > score) { score = rank; best = mask }
    }
  }
  return best
}

export function paintStudioMask(mask: Uint8Array, width: number, height: number, point: CutPoint, value: number) {
  const cx = point.x * width, cy = point.y * height
  const radius = Math.max(6, Math.min(width, height) * .052)
  for (let y = bound(cy - radius, height); y <= bound(cy + radius, height); y++) {
    for (let x = bound(cx - radius, width); x <= bound(cx + radius, width); x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2) mask[y * width + x] = value
    }
  }
}

export function makeStudioSprite(frame: CutFrame, mask: Uint8Array, resolution: number): StudioSprite | null {
  let left = frame.width, top = frame.height, right = -1, bottom = -1, area = 0
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p] || frame.data[4 * p + 3] < 128) continue
    const x = p % frame.width, y = Math.floor(p / frame.width)
    left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y)
    area++
  }
  if (area < 12) return null
  const bw = right - left + 1, bh = bottom - top + 1
  const ratio = Math.min(1, Math.max(2, Math.min(resolution, 56)) / Math.max(bw, bh))
  const width = Math.max(1, Math.round(bw * ratio)), height = Math.max(1, Math.round(bh * ratio))
  const rgba = new Uint8ClampedArray(width * height * 4), dither = [-5, 4, 7, -2]
  let visible = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const x0 = left + Math.floor(x * bw / width), x1 = left + Math.ceil((x + 1) * bw / width)
    const y0 = top + Math.floor(y * bh / height), y1 = top + Math.ceil((y + 1) * bh / height)
    let r = 0, g = 0, b = 0, count = 0
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
      const p = j * frame.width + i, k = 4 * p
      if (!mask[p] || frame.data[k + 3] < 128) continue
      r += frame.data[k]; g += frame.data[k + 1]; b += frame.data[k + 2]; count++
    }
    if (!count || count / ((x1 - x0) * (y1 - y0)) < .33) continue
    const k = 4 * (y * width + x), noise = dither[(y % 2) * 2 + x % 2]
    rgba[k] = Math.round((r / count + noise) / 17) * 17
    rgba[k + 1] = Math.round((g / count + noise) / 17) * 17
    rgba[k + 2] = Math.round((b / count + noise) / 17) * 17
    rgba[k + 3] = 255
    visible++
  }
  return visible ? { width, height, pixels: btoa(String.fromCharCode(...rgba)) } : null
}
