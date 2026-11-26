import { MINE_THRESHOLD } from './mine-world'
import type { MineMask, MinePoint } from './mine-world'

const RESOLUTION = 320
const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max))

function maskPixel(mask: MineMask, x: number, y: number, width: number, height: number) {
  return mask.data[Math.floor(y * mask.height / height) * mask.width + Math.floor(x * mask.width / width)]!
}

function component(mask: MineMask, point: MinePoint) {
  const { width: w, height: h, data } = mask
  const x = clamp(Math.floor(point.x * w), w - 1), y = clamp(Math.floor(point.y * h), h - 1)
  let seed = -1, nearest = Infinity
  for (let i = 0; i < data.length; i++) {
    if (data[i]! < MINE_THRESHOLD) continue
    const distance = ((i % w - x) / w) ** 2 + ((Math.floor(i / w) - y) / h) ** 2
    if (distance < nearest) { seed = i; nearest = distance }
  }
  if (seed < 0 || nearest > .18 ** 2) return null
  const part = new Uint8Array(w * h), queue = [seed]
  let sumX = 0, sumY = 0
  part[seed] = 255
  function visit(index: number) {
    if (part[index] || data[index]! < MINE_THRESHOLD) return
    part[index] = 255
    queue.push(index)
  }
  for (let i = 0; i < queue.length; i++) {
    const index = queue[i]!, col = index % w, row = Math.floor(index / w)
    sumX += col; sumY += row
    if (col > 0) visit(index - 1)
    if (col + 1 < w) visit(index + 1)
    if (row > 0) visit(index - w)
    if (row + 1 < h) visit(index + w)
  }
  return { region: { width: w, height: h, data: part }, center: { x: sumX / queue.length / w, y: sumY / queue.length / h } }
}

export function createMineEraser(canvas: HTMLCanvasElement) {
  const frame = document.createElement('canvas')
  const read = frame.getContext('2d', { willReadFrequently: true })!
  const paint = canvas.getContext('2d')!
  const objects: MineMask[] = []
  let human: MinePoint | null = null, width = 0, height = 0
  let background = new Uint8ClampedArray(0), known = new Uint8Array(0)
  let blocked = new Uint8Array(0), alpha = new Uint8Array(0), occupied = new Uint8Array(0)
  let edges: Int32Array[] = [], output: ImageData | null = null
  const active = () => !!human || objects.length > 0

  function clear() {
    objects.length = 0; human = null
    known.fill(0); alpha.fill(0)
    canvas.hidden = true
  }
  function update(source: CanvasImageSource, sw: number, sh: number, mask: MineMask | null, clean?: HTMLCanvasElement) {
    const scale = RESOLUTION / Math.max(sw, sh)
    const w = Math.max(1, Math.round(sw * scale)), h = Math.max(1, Math.round(sh * scale))
    if (w !== width || h !== height) {
      width = w; height = h
      frame.width = canvas.width = w
      frame.height = canvas.height = h
      background = new Uint8ClampedArray(w * h * 4)
      known = new Uint8Array(w * h)
      blocked = new Uint8Array(w * h)
      alpha = new Uint8Array(w * h)
      occupied = new Uint8Array(w * h)
      edges = Array.from({ length: 4 }, () => new Int32Array(w * h))
      output = paint.createImageData(w, h)
    }
    if (!active() && !mask && !clean) return
    read.drawImage(source, 0, 0, w, h)
    const image = read.getImageData(0, 0, w, h).data
    const selected = human && mask ? component(mask, human) : null
    if (selected) human = selected.center
    if (clean) {
      read.drawImage(clean, 0, 0, w, h)
      background.set(read.getImageData(0, 0, w, h).data)
      known.fill(1)
    }
    alpha.fill(0)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      const object = objects.some(region => maskPixel(region, x, y, w, h) > 0)
      const person = mask && maskPixel(mask, x, y, w, h) >= 84
      blocked[i] = person || object ? 1 : 0
      const selectedPerson = selected && maskPixel(selected.region, x, y, w, h) >= MINE_THRESHOLD
      occupied[i] = selectedPerson ? 1 : object ? 2 : 0
    }
    // A moved camera invalidates the stored pixels behind the person.
    if (!clean && mask) {
      let checks = 0, changed = 0
      for (let i = 0; i < known.length; i += 83) {
        if (blocked[i] || !known[i]) continue
        checks++
        const k = i * 4
        if (Math.abs(image[k]! - background[k]!) + Math.abs(image[k + 1]! - background[k + 1]!) + Math.abs(image[k + 2]! - background[k + 2]!) > 95) changed++
      }
      if (checks > 24 && changed / checks > .45) known.fill(0)
      for (let i = 0; i < known.length; i++) {
        if (blocked[i]) continue
        const k = i * 4
        background[k] = image[k]!; background[k + 1] = image[k + 1]!; background[k + 2] = image[k + 2]!
        known[i] = 1
      }
    }
    if (!active()) return
    function bank(i: number, dx: number, dy: number) {
      const x = i % w, y = Math.floor(i / w)
      for (let d = 1; d <= 3; d++) {
        const col = x + d * dx, row = y + d * dy
        if (col < 0 || col >= w || row < 0 || row >= h) return 0
        const kind = occupied[row * w + col]!
        if (kind) return d === 1 ? 255 : d === 2 ? 175 : 65
      }
      return 0
    }
    const [left, right, up, down] = edges as [Int32Array, Int32Array, Int32Array, Int32Array]
    const canBorrow = (i: number) => !blocked[i] && !alpha[i]
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x
      alpha[i] = occupied[i] ? 255 : Math.max(bank(i, 1, 0), bank(i, -1, 0), bank(i, 0, 1), bank(i, 0, -1))
    }
    // Find nearby unmasked scene pixels on each side of the hole.
    for (let y = 0; y < h; y++) {
      let last = -1
      for (let x = 0; x < w; x++) { const i = y * w + x; if (canBorrow(i)) last = i; left[i] = last }
      last = -1
      for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (canBorrow(i)) last = i; right[i] = last }
    }
    for (let x = 0; x < w; x++) {
      let last = -1
      for (let y = 0; y < h; y++) { const i = y * w + x; if (canBorrow(i)) last = i; up[i] = last }
      last = -1
      for (let y = h - 1; y >= 0; y--) { const i = y * w + x; if (canBorrow(i)) last = i; down[i] = last }
    }
    const pixels = output!.data
    for (let i = 0; i < alpha.length; i++) {
      const a = alpha[i]!, k = i * 4
      pixels[k + 3] = a
      if (!a) continue
      if (known[i] && occupied[i] !== 2) {
        pixels[k] = background[k]!; pixels[k + 1] = background[k + 1]!; pixels[k + 2] = background[k + 2]!
        continue
      }
      let weight = 0, red = 0, green = 0, blue = 0
      for (let d = 0; d < edges.length; d++) {
        const edge = edges[d]![i]!
        if (edge < 0) continue
        const step = d === 0 ? -1 : d === 1 ? 1 : d === 2 ? -w : w
        const gap = Math.abs(i - edge) / Math.abs(step)
        const shift = Math.min(8, Math.floor(gap / 3))
        const sample = edge + shift * step
        const valid = sample >= 0 && sample < alpha.length && (d >= 2 || Math.floor(sample / w) === Math.floor(edge / w))
        const pixel = (valid && canBorrow(sample) ? sample : edge) * 4
        const influence = 1 / (1 + gap * gap)
        red += image[pixel]! * influence; green += image[pixel + 1]! * influence; blue += image[pixel + 2]! * influence
        weight += influence
      }
      // With no visible border, leave the original pixels rather than inventing a solid background.
      if (!weight) { pixels[k + 3] = 0; continue }
      pixels[k] = red / weight; pixels[k + 1] = green / weight; pixels[k + 2] = blue / weight
    }
    paint.putImageData(output!, 0, 0)
    canvas.hidden = false
  }

  return {
    active, clear, update,
    erase(region: MineMask, person: boolean, point: MinePoint) {
      if (person) human = point
      else { if (objects.length === 6) objects.shift(); objects.push(region) }
    },
    covers(point: MinePoint) {
      if (!active() || !width || !height) return false
      return occupied[clamp(Math.floor(point.y * height), height - 1) * width + clamp(Math.floor(point.x * width), width - 1)]! > 0
    },
  }
}
