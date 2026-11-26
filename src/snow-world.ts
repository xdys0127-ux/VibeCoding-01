import type { WaterFrame } from './water-touch-tracking'

export type SnowFlake = { x: number; y: number; vx: number; vy: number; phase: number; radius: number; gravity: number; terminal: number; shedding?: boolean; bodyUntil?: number }
export type SnowCloud = { id: number; x: number; y: number; width: number; height: number; until: number; flash: number; budget: number }
export type SnowBall = { id: number; x: number; y: number; vx: number; vy: number; radius: number; angle: number; mass: number }
export type Snowman = { id: number; x: number; baseY: number; radius: number; mass: number; born: number; touches: number; lastPoke: number }
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))

/** Airborne flakes, temporary body deposits, and a permanent, level ground layer. */
export class SnowWorld {
  readonly width: number
  readonly height: number
  readonly cols: number
  readonly rows: number
  readonly cell: number
  readonly floorRow: number
  readonly snow: Uint8Array
  readonly body: Uint8Array
  private readonly expires: Float64Array
  groundSnow = 0
  readonly flakes: SnowFlake[] = []
  readonly clouds: SnowCloud[] = []
  readonly balls: SnowBall[] = []
  readonly snowmen: Snowman[] = []
  time = 0
  collisions = 0
  merges = 0
  shattered = 0
  maskCoverage = 0
  private maskTime = -100
  private grainTime = 0
  private id = 0
  private readonly random: () => number
  private readonly maxFlakes: number

  constructor(width: number, height: number, random = Math.random) {
    this.width = width; this.height = height; this.random = random
    this.cols = Math.max(64, Math.min(240, Math.round(width / 4)))
    this.cell = width / this.cols; this.rows = Math.ceil(height / this.cell)
    this.floorRow = Math.max(1, Math.min(this.rows - 1, Math.floor((height - 6) / this.cell)))
    this.snow = new Uint8Array(this.cols * this.rows); this.body = new Uint8Array(this.snow.length); this.expires = new Float64Array(this.snow.length)
    this.maxFlakes = width < 760 ? 950 : 1600
    const columns = width < 600 ? 3 : width < 1000 ? 4 : 5
    for (let i = 0; i < columns * 2; i++) this.clouds.push({ id: i, x: 0, y: 0, width: width / columns * (i < columns ? 1.48 : 1.36), height: 0, until: 0, flash: 0, budget: 0 })
    this.moveClouds()
  }
  get snowing() { return this.clouds.some(c => c.until > this.time) || this.flakes.length > 0 }
  get settled() { return this.groundSnow + this.snow.reduce((sum, value) => sum + value, 0) }
  get mass() { return this.settled + this.flakes.length + this.balls.reduce((n, b) => n + b.mass, 0) + this.snowmen.reduce((n, s) => n + s.mass, 0) }
  private moveClouds() {
    const columns = this.clouds.length / 2
    this.clouds.forEach((cloud, i) => {
      cloud.height = Math.min(cloud.width * .4, Math.max(42, this.height * .16))
      const row = Math.floor(i / columns), col = i % columns
      cloud.x = this.width * ((col + .5 + (row ? .08 : -.08)) / columns) + Math.sin(this.time * .13 + i * 2.1) * this.width * .012
      const top = this.height < 550 ? 110 : Math.max(142, Math.min(180, this.height * .18))
      cloud.y = top + row * cloud.height * .4 + Math.sin(this.time * .2 + i * 1.7) * 9
    })
  }
  cloudAt(x: number, y: number) {
    return this.clouds.findLast(c => ((x - c.x) / (c.width * .55)) ** 2 + ((y - c.y) / (c.height * .62)) ** 2 < 1)
  }
  pokeCloud(id: number) {
    const cloud = this.clouds[id]
    if (!cloud || cloud.flash > this.time) return false
    cloud.until = this.time + 6; cloud.flash = this.time + .65; return true
  }
  setBodyMask(mask: Uint8Array, mw: number, mh: number, frame: WaterFrame) {
    if (!mw || !mh || mask.length < mw * mh) return
    const aspect = frame.width / frame.height, source = frame.videoWidth / frame.videoHeight
    const sx = Math.min(1, aspect / source), sy = Math.min(1, source / aspect)
    let count = 0
    for (let y = 0; y < this.floorRow; y++) for (let x = 0; x < this.cols; x++) {
      const px = ((x + .5) * this.cell / this.width - .5) * sx + .5
      const py = ((y + .5) * this.cell / this.height - .5) * sy + .5
      const mx = clamp(Math.floor((frame.mirror ? 1 - px : px) * mw), 0, mw - 1), my = clamp(Math.floor(py * mh), 0, mh - 1)
      const index = y * this.cols + x
      this.body[index] = mask[my * mw + mx]! > (this.body[index] ? 112 : 146) ? 1 : 0
      count += this.body[index]!
    }
    this.maskCoverage = count / (this.cols * this.floorRow); this.maskTime = this.time
  }
  clearBody() { this.body.fill(0); this.maskCoverage = 0; this.maskTime = -100 }
  private solid(x: number, y: number) {
    if ((y + .5) * this.cell >= this.groundAt(x * this.cell)) return true
    if (x < 0 || x >= this.cols || y < 0) return false
    const index = y * this.cols + x
    return !!(this.body[index] || this.snow[index])
  }
  private normal(x: number, y: number) {
    let nx = 0, ny = 0
    for (let d = -2; d <= 2; d++) {
      nx += Number(this.solid(x - 2, y + d)) - Number(this.solid(x + 2, y + d))
      ny += Number(this.solid(x + d, y - 2)) - Number(this.solid(x + d, y + 2))
    }
    const length = Math.hypot(nx, ny)
    return length > .1 ? { x: nx / length, y: ny / length } : { x: 0, y: -1 }
  }
  private flake(x: number, y: number, released = false, vx = 0, vy = 0, shedding = false) {
    if (this.flakes.length >= this.maxFlakes) return false
    this.flakes.push({ x, y, vx: vx || (this.random() - .5) * 22, vy: vy || 12 + this.random() * 18, phase: this.random() * Math.PI * 2, radius: this.cell * (.3 + this.random() * .3), gravity: released ? 240 : 65, terminal: released ? 240 : 75 + this.random() * 65, shedding })
    return true
  }
  private settle(x: number, y: number, bodyUntil: number) {
    const cx = clamp(Math.floor(x / this.cell), 0, this.cols - 1), cy = Math.min(this.floorRow - 1, Math.floor(y / this.cell))
    for (let dy = 0; dy >= -4; dy--) for (const dx of [0, -1, 1, -2, 2]) {
      const xx = cx + dx, yy = cy + dy
      if (xx < 0 || xx >= this.cols || yy < 0 || this.solid(xx, yy) || !this.solid(xx, yy + 1)) continue
      const index = yy * this.cols + xx
      this.snow[index] = 1
      // A stack shares its support's deadline, so stationary shoulders cannot
      // keep receiving the same shed snow indefinitely.
      this.expires[index] = Math.min(bodyUntil, this.expires[index + this.cols] || Infinity)
      return true
    }
    return false
  }
  groundAt(_x: number) {
    return Math.max(0, this.floorRow * this.cell - this.groundSnow / this.cols * this.cell)
  }
  private deposit(mass: number) {
    // Once on the ground, snow is compact material, never a body collider or
    // a particle again. Fractional layer height preserves every unit of mass.
    this.groundSnow += mass
  }
  private relaxGrains() {
    const reverse = Math.floor(this.time * 20) % 2 === 0
    for (let y = this.floorRow - 1; y >= 0; y--) for (let j = 0; j < this.cols; j++) {
      const x = reverse ? this.cols - 1 - j : j, index = y * this.cols + x
      if (!this.snow[index]) continue
      if ((y + 1.5) * this.cell >= this.groundAt(x * this.cell)) {
        this.deposit(1); this.snow[index] = 0; this.expires[index] = 0
      } else if (this.body[index] || !this.solid(x, y + 1) || this.time >= this.expires[index]) {
        // Shed downward, ignoring the live mask until reaching the ground.
        // Moving silhouettes must never push resting snow upward.
        if (!this.flake((x + .5) * this.cell, (y + .5) * this.cell, true, 0, 24, true)) this.deposit(1)
        this.snow[index] = 0; this.expires[index] = 0
      } else if (y < this.floorRow - 1) {
        const direction = this.random() < .5 ? -1 : 1
        for (const dx of [direction, -direction]) {
          const xx = x + dx
          if (xx <= 0 || xx >= this.cols - 1 || this.solid(xx, y) || this.solid(xx, y + 1)) continue
          // Granular friction gives a finite angle of repose rather than a liquid.
          if (this.random() < .35) {
            const next = (y + 1) * this.cols + xx
            this.snow[index] = 0; this.snow[next] = 1; this.expires[next] = this.expires[index]!; this.expires[index] = 0
          }
          break
        }
      }
    }
  }
  private moveFlakes(dt: number) {
    for (let i = this.flakes.length - 1; i >= 0; i--) {
      const f = this.flakes[i]!, ox = f.x, oy = f.y
      if (!f.shedding && f.bodyUntil !== undefined && this.time >= f.bodyUntil) {
        // Concave/noisy silhouettes can trap a flake before it ever settles.
        // Bound total body contact time as well as the resting deposit's age.
        f.shedding = true; f.gravity = 240; f.terminal = 240; f.vy = Math.max(24, f.vy)
      }
      f.vx += (Math.sin(this.time * 1.9 + f.phase) * 18 - f.vx) * dt * .5
      f.vy = Math.min(f.terminal, f.vy + f.gravity * dt)
      f.x += f.vx * dt; f.y += f.vy * dt
      f.x = clamp(f.x, this.cell * .5, this.width - this.cell * .5)
      if (f.y + f.radius * .4 >= this.groundAt(f.x)) {
        this.collisions++; this.deposit(1); this.flakes.splice(i, 1); continue
      }
      const cx = Math.floor(f.x / this.cell), cy = Math.floor((f.y + f.radius * .4) / this.cell)
      if (!f.shedding && this.solid(cx, cy)) {
        this.collisions++
        f.bodyUntil ??= this.time + 4 + this.random() * 2
        const n = this.normal(cx, cy), vn = Math.min(0, f.vx * n.x + f.vy * n.y)
        let tx = f.vx - vn * n.x, ty = f.vy - vn * n.y
        const tangentSpeed = Math.hypot(tx, ty), friction = f.gravity * Math.max(0, -n.y) * .58 * dt
        const factor = Math.max(0, 1 - friction / Math.max(.01, tangentSpeed)); tx *= factor; ty *= factor
        // Coulomb static friction retains snow on head/shoulder tops; gravity
        // wins on steep boundaries, where only tangential motion is retained.
        const stable = n.y < -.58 && (Math.abs(n.x) <= .65 * -n.y || tangentSpeed < 18)
        if ((cy >= this.floorRow || stable) && this.settle(ox, oy, f.bodyUntil)) { this.flakes.splice(i, 1); continue }
        // Mask overlap can stop or slide falling snow, but cannot pump it upward
        // on every physics substep as a moving/concave boundary presses into it.
        f.x = ox + n.x * this.cell * .45; f.y = oy + Math.max(0, n.y) * this.cell * .45
        f.vx = tx + n.x * 7; f.vy = Math.max(0, ty + n.y * 7)
      }
      if (f.y > this.height + this.cell) { this.flakes.splice(i, 1); this.deposit(1) }
    }
  }
  rollSnow(x: number, _y = this.height, direction = 0, ballId?: number) {
    const existing = ballId === undefined ? undefined : this.balls.find(ball => ball.id === ballId)
    if ((ballId !== undefined && !existing) || (!existing && this.balls.length >= 6)) return null
    const picked = Math.min(existing ? 48 : 180, Math.floor(this.groundSnow * Math.min(1, Math.max(170, this.width * .28) / this.width)), existing ? Math.max(0, 600 - existing.mass) : Infinity)
    if (existing) {
      this.groundSnow -= picked; existing.mass += picked; existing.radius = Math.sqrt(existing.mass) * this.cell * .68
      existing.vx = (direction || Math.sign(existing.vx) || 1) * 155
      return existing
    }
    if (picked < 24) return null
    this.groundSnow -= picked
    const radius = Math.sqrt(picked) * this.cell * .68, xx = clamp(x, radius + 2, this.width - radius - 2)
    const other = this.balls.reduce<SnowBall | undefined>((best, ball) => !best || Math.abs(ball.x - xx) < Math.abs(best.x - xx) ? ball : best, undefined)
    const dir = direction || (other ? Math.sign(other.x - xx) || 1 : xx < this.width / 2 ? 1 : -1)
    const ball = { id: ++this.id, x: xx, y: this.groundAt(xx) - radius, vx: dir * (other ? Math.abs(other.vx) + 100 : 155), vy: 0, radius, angle: 0, mass: picked }
    this.balls.push(ball); return ball
  }
  snowmanAt(x: number, y: number) {
    return this.snowmen.find(s => Math.hypot(x - s.x, y - (s.baseY - s.radius * .82)) < s.radius * .82 + 13
      || Math.hypot(x - s.x, y - (s.baseY - s.radius * 2.02)) < s.radius * .56 + 13)
  }
  pokeSnowman(id: number) {
    const man = this.snowmen.find(s => s.id === id)
    if (!man || this.time - man.lastPoke < .28) return null
    man.touches++; man.lastPoke = this.time
    if (man.touches >= 3 || this.random() < (man.touches === 1 ? .28 : .45)) {
      this.snowmen.splice(this.snowmen.indexOf(man), 1); this.shattered++
      for (let i = 0; i < man.mass; i++) {
        const angle = this.random() * Math.PI * 2, radius = Math.sqrt(this.random()) * man.radius
        if (!this.flake(man.x + Math.cos(angle) * radius, man.baseY - man.radius * (this.random() < .3 ? 2.02 : .82) + Math.sin(angle) * radius * .7, true, Math.cos(angle) * (35 + this.random() * 130), -60 - this.random() * 150, true)) this.deposit(1)
      }
      return { broken: true, touches: man.touches }
    }
    return { broken: false, touches: man.touches }
  }
  private moveBalls(dt: number) {
    for (const ball of this.balls) {
      const oldX = ball.x
      ball.vx *= Math.max(0, 1 - dt * .035)
      ball.vx -= Math.sign(ball.vx) * Math.min(Math.abs(ball.vx), 450 * .03 * dt)
      ball.vy += 450 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt
      if (ball.x < ball.radius || ball.x > this.width - ball.radius) { ball.x = clamp(ball.x, ball.radius, this.width - ball.radius); ball.vx *= -.45 }
      const ground = this.groundAt(ball.x)
      if (ball.y + ball.radius >= ground) {
        ball.y = ground - ball.radius; ball.vy = 0
        // Collect in proportion to distance crossed, rather than frame rate.
        const crossed = Math.abs(Math.floor(ball.x / this.cell) - Math.floor(oldX / this.cell))
        const picked = Math.min(crossed, this.groundSnow, Math.max(0, 600 - ball.mass))
        this.groundSnow -= picked; ball.vx *= ball.mass / (ball.mass + picked); ball.mass += picked; ball.radius = Math.sqrt(ball.mass) * this.cell * .68
      }
      ball.angle += (ball.x - oldX) / ball.radius
    }
    for (let a = this.balls.length - 1; a >= 0; a--) for (let b = a - 1; b >= 0; b--) {
      const one = this.balls[a], two = this.balls[b]
      if (!one || !two || Math.hypot(one.x - two.x, one.y - two.y) > one.radius + two.radius + 2) continue
      const mass = one.mass + two.mass, x = (one.x * one.mass + two.x * two.mass) / mass
      this.snowmen.push({ id: ++this.id, x, baseY: this.groundAt(x), radius: Math.sqrt(mass) * this.cell * .68, mass, born: this.time, touches: 0, lastPoke: -10 })
      this.balls.splice(a, 1); this.balls.splice(b, 1); this.merges++; break
    }
    for (const man of this.snowmen) man.baseY += (this.groundAt(man.x) - man.baseY) * Math.min(1, dt * 8)
  }
  step(elapsed: number) {
    const dt = clamp(elapsed, 0, .05); this.time += dt; this.moveClouds()
    if (this.time - this.maskTime > .65 && this.maskCoverage) this.clearBody()
    for (const cloud of this.clouds) if (cloud.until > this.time) {
      cloud.budget += dt * 48
      while (cloud.budget >= 1) { this.flake(cloud.x + (this.random() - .5) * cloud.width * .88, cloud.y + cloud.height * .27); cloud.budget-- }
    }
    const steps = Math.max(1, Math.ceil(dt * 120)), sub = dt / steps
    for (let i = 0; i < steps; i++) { this.moveFlakes(sub); this.moveBalls(sub) }
    this.grainTime += dt
    if (this.grainTime >= .05) { this.grainTime %= .05; this.relaxGrains() }
  }
}
