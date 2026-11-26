import { cloverRandom, type Clover, type CloverPosition } from './clover-model'

type PickEffect = { plant: Clover; position: CloverPosition; time: number; lucky: boolean }
export function drawClover(ctx: CanvasRenderingContext2D, plant: Clover, x: number, y: number, radius: number, alpha = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(plant.angle); ctx.globalAlpha = alpha
  ctx.strokeStyle = '#477345'; ctx.lineWidth = Math.max(1, radius * .06)
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(radius * .15, radius * .65, -radius * .15, radius * 1.25); ctx.stroke()
  const hue = 91 + plant.tint * 23, light = 30 + plant.tint * 11
  for (let i = 0; i < plant.leaves; i++) {
    ctx.save(); ctx.rotate(i * Math.PI * 2 / plant.leaves); ctx.scale(radius, radius)
    const shade = ctx.createLinearGradient(-.4, -.8, .35, 0)
    shade.addColorStop(0, `hsl(${hue} 41% ${light + 13}%)`); shade.addColorStop(.6, `hsl(${hue} 43% ${light}%)`); shade.addColorStop(1, `hsl(${hue} 37% ${light - 12}%)`)
    ctx.beginPath(); ctx.moveTo(0, .04)
    ctx.bezierCurveTo(-.18, -.1, -.64, -.46, -.43, -.79)
    ctx.bezierCurveTo(-.29, -1, -.07, -.94, 0, -.76)
    ctx.bezierCurveTo(.13, -.99, .41, -.98, .49, -.73)
    ctx.bezierCurveTo(.59, -.42, .17, -.1, 0, .04)
    ctx.fillStyle = shade; ctx.fill(); ctx.strokeStyle = '#afce7960'; ctx.lineWidth = .025; ctx.stroke()
    // The pale chevron and fine veins make individual leaflets readable.
    ctx.beginPath(); ctx.moveTo(-.25, -.52); ctx.quadraticCurveTo(-.08, -.58, 0, -.42); ctx.quadraticCurveTo(.11, -.58, .29, -.53)
    ctx.strokeStyle = '#d2e7a54a'; ctx.lineWidth = .055; ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, -.06); ctx.lineTo(0, -.72)
    for (let v = 0; v < 3; v++) { const py = -.18 - v * .14; ctx.moveTo(0, py); ctx.lineTo(-.13 - v * .035, py - .15); ctx.moveTo(0, py); ctx.lineTo(.13 + v * .035, py - .15) }
    ctx.strokeStyle = '#d8efac26'; ctx.lineWidth = .015; ctx.stroke(); ctx.restore()
  }
  ctx.beginPath(); ctx.arc(0, 0, radius * .065, 0, Math.PI * 2); ctx.fillStyle = '#cada8e'; ctx.fill(); ctx.restore()
}
export function createCloverRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!, cache = document.createElement('canvas'), bg = cache.getContext('2d')!, ground = document.createElement('canvas'), grass = ground.getContext('2d')!
  let width = 1, height = 1, ratio = 1, dirty = true, effects: PickEffect[] = [], patches: CloverPosition[] = []
  const paintGround = (count: number, seed: number) => {
    grass.setTransform(ratio, 0, 0, ratio, 0, 0)
    const light = grass.createRadialGradient(width * .35, height * .25, 0, width * .5, height * .5, Math.max(width, height) * .8)
    light.addColorStop(0, '#284c31'); light.addColorStop(.55, '#183824'); light.addColorStop(1, '#0d251a'); grass.fillStyle = light; grass.fillRect(0, 0, width, height)
    const random = cloverRandom(seed + 32)
    for (let i = 0; i < count * 5; i++) {
      const x = random() * width, y = random() * height, h = 6 + random() * 20
      grass.beginPath(); grass.moveTo(x, y); grass.quadraticCurveTo(x - h * .2, y - h * .7, x + h * (random() - .5), y - h)
      grass.strokeStyle = i % 3 ? '#71925230' : '#b1b87a20'; grass.lineWidth = .7 + random(); grass.stroke()
    }
  }
  const rebuild = (plants: Clover[], positions: CloverPosition[], seed: number) => {
    bg.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (dirty) paintGround(plants.length, seed)
    // Only repaint the plucked area. Rebuilding hundreds of shadowed leaves
    // between gestures would stall inference and miss the next open-hand frame.
    const regions = dirty ? [{ x: 0, y: 0, w: width, h: height }] : patches.map(p => ({ x: p.x - p.radius * 1.8, y: p.y - p.radius * 1.8, w: p.radius * 3.6, h: p.radius * 3.6 }))
    for (const region of regions) {
      bg.save(); bg.beginPath(); bg.rect(region.x, region.y, region.w, region.h); bg.clip(); bg.drawImage(ground, 0, 0, width, height)
      for (const p of positions) {
      if (p.x + p.radius * 1.8 < region.x || p.x - p.radius * 1.8 > region.x + region.w || p.y + p.radius * 1.8 < region.y || p.y - p.radius * 1.8 > region.y + region.h) continue
      const plant = plants[p.id]!
      if (plant.removed) continue
      bg.save(); bg.shadowColor = '#07170bbb'; bg.shadowBlur = p.radius * .2; bg.shadowOffsetY = p.radius * .1
      drawClover(bg, plant, p.x, p.y, p.radius); bg.restore()
      }
      bg.restore()
    }
    dirty = false; patches = []
  }
  return {
    resize(w: number, h: number) { width = Math.max(1, w); height = Math.max(1, h); ratio = Math.min(devicePixelRatio || 1, 2); for (const c of [canvas, cache, ground]) { c.width = Math.round(width * ratio); c.height = Math.round(height * ratio) }; dirty = true },
    invalidate() { dirty = true },
    clear() { effects = []; patches = []; dirty = true },
    pluck(plant: Clover, position: CloverPosition, time: number, lucky: boolean) { patches.push({ ...position }); effects.push({ plant, position: { ...position }, time, lucky }) },
    render(plants: Clover[], positions: CloverPosition[], seed: number, now: number, target: number, cursor: { x: number; y: number; pinched: boolean } | null, reduced: boolean) {
      if (dirty || patches.length) rebuild(plants, positions, seed)
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height); ctx.drawImage(cache, 0, 0, width, height)
      const hover = positions[target]
      if (hover && !plants[target]?.removed) {
        ctx.beginPath(); ctx.arc(hover.x, hover.y, hover.radius * 1.12, 0, Math.PI * 2); ctx.strokeStyle = '#f1efbdc9'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]); ctx.stroke(); ctx.setLineDash([])
      }
      if (cursor) {
        ctx.beginPath(); ctx.arc(cursor.x, cursor.y, cursor.pinched ? 5 : 9, 0, Math.PI * 2); ctx.strokeStyle = '#fff9d6'; ctx.lineWidth = 1.5; ctx.stroke()
        ctx.beginPath(); ctx.arc(cursor.x, cursor.y, 2, 0, Math.PI * 2); ctx.fillStyle = '#fff9d6'; ctx.fill()
      }
      effects = effects.filter(e => now - e.time < (reduced ? 200 : 850))
      for (const e of effects) {
        const t = Math.min(1, (now - e.time) / 850), p = e.position
        if (!reduced) drawClover(ctx, e.plant, p.x, p.y - t * 65, p.radius * (1 + t * .25), 1 - t)
        ctx.save(); ctx.globalAlpha = 1 - t; ctx.fillStyle = e.lucky ? '#e2eab1' : '#e5a997'; ctx.font = `500 ${Math.max(12, p.radius * .48)}px ui-monospace,monospace`; ctx.textAlign = 'center'; ctx.fillText(e.lucky ? '+1' : '−1 ♥', p.x, p.y - (reduced ? 8 : t * 40)); ctx.restore()
      }
    },
  }
}
