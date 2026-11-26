export type Clover = { id: number; leaves: 3 | 4; angle: number; tint: number; size: number; dx: number; dy: number; removed: boolean }
export type CloverPosition = { id: number; x: number; y: number; radius: number }
export type CloverPhase = 'ready' | 'playing' | 'paused' | 'won' | 'lost'

export function cloverRandom(seed: number) {
  let value = seed >>> 0
  return () => { value += 0x6D2B79F5; let t = value; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296 }
}
export function createCloverField(seed: number, count = 240): Clover[] {
  count = Math.max(24, Math.min(420, Math.floor(count)))
  const random = cloverRandom(seed), lucky = new Set<number>()
  // One lucky clover per quarter, with the same size and palette as its neighbours.
  for (let quarter = 0; quarter < 4; quarter++) lucky.add(Math.floor((quarter + .12 + random() * .76) * count / 4))
  return Array.from({ length: count }, (_, id) => ({ id, leaves: lucky.has(id) ? 4 : 3, angle: random() * Math.PI * 2, tint: random(), size: .9 + random() * .16, dx: (random() - .5) * .22, dy: (random() - .5) * .22, removed: false }))
}
export function layoutCloverField(plants: Clover[], width: number, height: number): CloverPosition[] {
  const columns = Math.max(3, Math.round(Math.sqrt(plants.length * width / Math.max(1, height))))
  const rows = Math.ceil(plants.length / columns), perRow = Math.floor(plants.length / rows), extra = plants.length % rows
  const ch = height / (rows + .2), radius = Math.min(width / (Math.ceil(plants.length / rows) + .45), ch) * .55
  return plants.map(p => {
    const longRows = (perRow + 1) * extra, row = p.id < longRows ? Math.floor(p.id / (perRow + 1)) : extra + Math.floor((p.id - longRows) / perRow)
    const rowCount = perRow + (row < extra ? 1 : 0), column = p.id < longRows ? p.id % (perRow + 1) : (p.id - longRows) % perRow
    const cw = width / (rowCount + .45), r = radius * p.size
    return { id: p.id, x: Math.max(r + 1, Math.min(width - r - 1, (column + .5 + (row % 2) * .35 + p.dx) * cw)), y: Math.max(r + 1, Math.min(height - r - 1, (row + .6 + p.dy) * ch)), radius: r }
  })
}
export function cloverAt(plants: Clover[], positions: CloverPosition[], x: number, y: number) {
  let closest = -1, distance = Infinity
  for (const p of positions) {
    if (plants[p.id]?.removed) continue
    const d = Math.hypot(p.x - x, p.y - y) / p.radius
    if (d <= 1 && d < distance) { closest = p.id; distance = d }
  }
  return closest
}
export function cloverTime(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000)
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
export function createCloverGame(seed: number, count?: number) {
  const plants = createCloverField(seed, count)
  let phase: CloverPhase = 'ready', hearts = 3, found = 0, elapsed = 0
  return {
    plants,
    get phase() { return phase }, get hearts() { return hearts }, get found() { return found }, get elapsed() { return elapsed },
    start() { if (phase === 'ready' || phase === 'paused') phase = 'playing' },
    pause() { if (phase === 'playing') phase = 'paused' },
    tick(ms: number) { if (phase === 'playing' && Number.isFinite(ms) && ms > 0) elapsed += ms },
    pick(id: number): 'lucky' | 'wrong' | null {
      const plant = plants[id]
      if (phase !== 'playing' || !plant || plant.removed) return null
      plant.removed = true
      if (plant.leaves === 4) { found++; if (found === 4) phase = 'won'; return 'lucky' }
      hearts--; if (hearts === 0) phase = 'lost'
      return 'wrong'
    },
  }
}
