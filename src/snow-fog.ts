/** A low-resolution density field: diffusion, evaporation and finger erasure. */
export class SnowFog {
  readonly cols: number
  readonly rows: number
  readonly density: Float32Array
  private readonly next: Float32Array
  private readonly width: number
  private readonly height: number
  private elapsed = 0
  constructor(width: number, height: number) {
    this.width = width; this.height = height
    this.cols = 144; this.rows = Math.max(48, Math.min(360, Math.round(144 * height / width)))
    this.density = new Float32Array(this.cols * this.rows); this.next = new Float32Array(this.density.length)
  }
  get amount() { return this.density.reduce((sum, value) => sum + value, 0) }
  clear() { this.density.fill(0); this.next.fill(0) }
  breathe(x: number, y: number, radius: number, amount: number) {
    const sx = this.width / this.cols, sy = this.height / this.rows, rx = radius * 1.5, ry = radius
    const x0 = Math.max(0, Math.floor((x - rx * 2) / sx)), x1 = Math.min(this.cols - 1, Math.ceil((x + rx * 2) / sx))
    const y0 = Math.max(0, Math.floor((y - ry * 2) / sy)), y1 = Math.min(this.rows - 1, Math.ceil((y + ry * 2) / sy))
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = ((i + .5) * sx - x) / rx, dy = ((j + .5) * sy - y) / ry, index = j * this.cols + i
      this.density[index] = Math.min(1, this.density[index]! + amount * Math.exp(-(dx * dx + dy * dy) * 2.5))
    }
  }
  wipe(ax: number, ay: number, bx: number, by: number, radius: number) {
    const sx = this.width / this.cols, sy = this.height / this.rows, vx = bx - ax, vy = by - ay, length = vx * vx + vy * vy
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - radius) / sx)), x1 = Math.min(this.cols - 1, Math.ceil((Math.max(ax, bx) + radius) / sx))
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - radius) / sy)), y1 = Math.min(this.rows - 1, Math.ceil((Math.max(ay, by) + radius) / sy))
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = (x + .5) * sx - ax, py = (y + .5) * sy - ay, t = Math.max(0, Math.min(1, length > 0 ? (px * vx + py * vy) / length : 0))
      const distance = Math.hypot(px - t * vx, py - t * vy) / radius
      if (distance < 1) this.density[y * this.cols + x] *= Math.max(0, (distance - .72) / .28)
    }
  }
  step(dt: number) {
    this.elapsed += Math.max(0, Math.min(.05, dt))
    while (this.elapsed >= .05) {
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x, c = this.density[i]!
        const l = this.density[y * this.cols + Math.max(0, x - 1)]!, r = this.density[y * this.cols + Math.min(this.cols - 1, x + 1)]!
        const u = this.density[Math.max(0, y - 1) * this.cols + x]!, d = this.density[Math.min(this.rows - 1, y + 1) * this.cols + x]!
        const value = (c + (l + r + u + d - 4 * c) * .09) * Math.exp(-.05 * .105)
        this.next[i] = value < .0001 ? 0 : value
      }
      this.density.set(this.next); this.elapsed -= .05
    }
  }
  pixels() {
    const data = new Uint8ClampedArray(this.density.length * 4)
    for (let i = 0; i < this.density.length; i++) {
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 255
      data[i * 4 + 3] = Math.round(Math.pow(this.density[i]!, .75) * 215)
    }
    return data
  }
}
