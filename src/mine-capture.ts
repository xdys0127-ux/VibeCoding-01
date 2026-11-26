import { MINE_THRESHOLD, mineMaskAt } from './mine-world'
import type { MineMask, MinePoint } from './mine-world'

const SIZE = 192
export type MineCapture = { image: HTMLCanvasElement; human: boolean; region: MineMask; bounds: { x: number; y: number; w: number; h: number } }

export function createMineMaskCanvas(mask: MineMask, canvas: HTMLCanvasElement) {
  canvas.width = mask.width; canvas.height = mask.height
  const ctx = canvas.getContext('2d')!
  const pixels = ctx.createImageData(mask.width, mask.height)
  for (let i = 0; i < mask.data.length; i++) {
    pixels.data[i * 4] = 255
    pixels.data[i * 4 + 1] = 39
    pixels.data[i * 4 + 2] = 48
    pixels.data[i * 4 + 3] = mask.data[i]! >= MINE_THRESHOLD ? 255 : 0
  }
  ctx.putImageData(pixels, 0, 0)
}

export function captureMineTarget(source: CanvasImageSource, sw: number, sh: number, point: MinePoint, mask: MineMask | null, mirror: boolean): MineCapture {
  const human = !!mask && mineMaskAt(mask, point)
  const work = document.createElement('canvas')
  work.width = Math.max(1, Math.round(SIZE * Math.min(1, sw / sh)))
  work.height = Math.max(1, Math.round(SIZE * Math.min(1, sh / sw)))
  const w = work.width, h = work.height
  const ctx = work.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, w, h)
  const packed = ctx.getImageData(0, 0, w, h)
  const seen = new Uint8Array(w * h)
  const seedX = Math.min(w - 1, Math.max(0, Math.floor(point.x * w)))
  const seedY = Math.min(h - 1, Math.max(0, Math.floor(point.y * h)))
  const seed = (seedY * w + seedX) * 4
  const rx = Math.max(10, Math.round(w * .16)), ry = Math.max(10, Math.round(h * .19))
  const eligible = (x: number, y: number) => {
    if (human) return mineMaskAt(mask, { x: (x + .5) / w, y: (y + .5) / h })
    if (Math.abs(x - seedX) > rx || Math.abs(y - seedY) > ry) return false
    const i = (y * w + x) * 4
    return Math.abs(packed.data[i]! - packed.data[seed]!) + Math.abs(packed.data[i + 1]! - packed.data[seed + 1]!) +
      Math.abs(packed.data[i + 2]! - packed.data[seed + 2]!) < 119
  }
  const queue = [seedY * w + seedX]
  seen[queue[0]!] = 1
  let left = seedX, right = seedX, top = seedY, bottom = seedY
  for (let n = 0; n < queue.length; n++) {
    const i = queue[n]!, x = i % w, y = Math.floor(i / w)
    left = Math.min(left, x); right = Math.max(right, x)
    top = Math.min(top, y); bottom = Math.max(bottom, y)
    for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue
      const next = ny * w + nx
      if (!seen[next] && eligible(nx, ny)) { seen[next] = 1; queue.push(next) }
    }
  }
  if (!human && queue.length < 35) {
    left = Math.max(0, seedX - rx); right = Math.min(w - 1, seedX + rx)
    top = Math.max(0, seedY - ry); bottom = Math.min(h - 1, seedY + ry)
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      if (Math.abs((x - seedX) / rx) ** 4 + Math.abs((y - seedY) / ry) ** 4 <= 1) seen[y * w + x] = 1
    }
  }
  for (let i = 0; i < seen.length; i++) if (!seen[i]) packed.data[i * 4 + 3] = 0
  ctx.putImageData(packed, 0, 0)
  const image = document.createElement('canvas')
  image.width = right - left + 1; image.height = bottom - top + 1
  const output = image.getContext('2d')!
  if (mirror) output.setTransform(-1, 0, 0, 1, image.width, 0)
  output.drawImage(work, left, top, image.width, image.height, 0, 0, image.width, image.height)
  const x = (mirror ? w - right - 1 : left) / w
  return { image, human, region: { width: w, height: h, data: seen }, bounds: { x, y: top / h, w: image.width / w, h: image.height / h } }
}

export function mineDemo(canvas: HTMLCanvasElement, clean?: HTMLCanvasElement): MineMask {
  canvas.width = 720; canvas.height = 480
  const ctx = canvas.getContext('2d')!
  const sky = ctx.createLinearGradient(0, 0, 0, 480)
  sky.addColorStop(0, '#273e50'); sky.addColorStop(1, '#779c93')
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 720, 480)
  ctx.fillStyle = '#f4d493'; ctx.fillRect(548, 55, 48, 48)
  for (let x = 0; x < 720; x += 36) {
    const y = 295 + Math.round(Math.sin(x * .017) * 3) * 17
    ctx.fillStyle = '#3f665f'; ctx.fillRect(x, y - 40, 36, 150)
    ctx.fillStyle = x % 72 ? '#384b43' : '#42564a'; ctx.fillRect(x, 386, 36, 94)
  }
  ctx.fillStyle = '#cd9264'; ctx.fillRect(517, 330, 65, 59)
  ctx.fillStyle = '#ecc291'; ctx.fillRect(517, 330, 65, 12)
  if (clean) {
    clean.width = canvas.width; clean.height = canvas.height
    clean.getContext('2d')!.drawImage(canvas, 0, 0)
  }
  const mask: MineMask = { width: 90, height: 60, data: new Uint8Array(90 * 60) }
  for (const [x, y, w, h, color] of [
    [40, 17, 10, 10, '#d4a580'], [37, 27, 16, 13, '#5b9b91'],
    [34, 28, 3, 13, '#ad7e69'], [53, 28, 3, 13, '#ad7e69'],
    [38, 40, 6, 10, '#32434e'], [46, 40, 6, 10, '#32434e'],
  ] as const) {
    ctx.fillStyle = color; ctx.fillRect(x * 8, y * 8, w * 8, h * 8)
    for (let row = y; row < y + h; row++) mask.data.fill(255, row * mask.width + x, row * mask.width + x + w)
  }
  ctx.fillStyle = '#553e42'; ctx.fillRect(333, 163, 8, 9); ctx.fillRect(378, 163, 8, 9)
  ctx.fillStyle = '#f0ce9c'; ctx.fillRect(347, 189, 25, 5)
  return mask
}

export function mineTitleBackdrop(canvas: HTMLCanvasElement) {
  canvas.width = 320; canvas.height = 180
  const ctx = canvas.getContext('2d')!
  let seed = 2039
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
  function rect(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const sky = ['#284550', '#31545b', '#405f65', '#536e70', '#6b807d', '#819187', '#9c9e86']
  for (let i = 0; i < sky.length; i++) rect(sky[i]!, 0, i * 16, 320, 16)
  for (let i = 0; i < 36; i++) rect('#72908c', 14 + Math.floor(random() * 290), 6 + Math.floor(random() * 48), i % 9 ? 1 : 2, 1)
  rect('#e9b77f', 247, 28, 21, 21)
  rect('#f0cc92', 250, 25, 15, 24)
  for (const [x, y, w] of [[12, 34, 68], [226, 53, 44], [242, 64, 72], [74, 69, 35]] as const) {
    rect('#a3a28c', x, y, w, 3)
    rect('#919787', x + 8, y + 3, w - 13, 2)
    rect('#b8ad93', x + 17, y - 2, w - 23, 2)
  }
  for (const [layer, color, high] of [[0, '#4b6d6e', 81], [1, '#3e625e', 98], [2, '#2e5148', 118]] as const) {
    for (let x = 0; x < 320; x += 5) {
      const y = high + Math.round((Math.sin(x * .034 + layer * 2) * 9 + Math.cos(x * .017 - layer) * 17) / 3) * 3
      rect(color, x, y, 5, 180 - y)
    }
  }
  for (let x = 0; x < 320; x += 8) {
    const y = 130 + Math.round((Math.cos(x * .055) * 7 + Math.sin(x * .019) * 8) / 3) * 3
    rect('#273e34', x, y, 8, 180 - y)
    rect(x % 24 ? '#425d43' : '#537052', x, y, 8, 4)
    for (let i = 0; i < 7; i++) {
      const dy = 6 + Math.floor(random() * (173 - y))
      rect(i % 2 ? '#344d3b' : '#24382f', x + Math.floor(random() * 5), y + dy, 2 + i % 3, 2)
    }
  }
  for (let i = 0; i < 27; i++) {
    const x = i < 14 ? i * 4 + Math.floor(random() * 4) : 218 + (i - 14) * 8 + Math.floor(random() * 7)
    const base = 127 + Math.floor(random() * 17)
    const height = 22 + Math.floor(random() * 25)
    rect('#493d30', x, base - 9, 3, 12)
    for (let row = 0; row < 6; row++) {
      const w = row * 2 + 4
      const y = base - height + row * Math.floor(height / 8)
      rect('#1c3c34', x - Math.floor(w / 2), y, w, Math.ceil(height / 8) + 2)
      rect('#305947', x - Math.floor(w / 2) + 1, y, Math.ceil(w / 2), 2)
      if (row > 1) rect('#3b6b4d', x - 3, y + 2, 2, 2)
    }
  }
}
