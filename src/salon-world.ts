export type StationKind = 'crystal' | 'tarot' | 'meditation' | 'stars'
export type Station = { id: string; kind: StationKind; x: number; z: number; angle: number; exitX: number; exitZ: number }
export type Avatar = { color: number; outfit: number; hat: number; skin: number; hair: number }
export type SalonPlayer = {
  id: string; nickname: string; avatar: Avatar; x: number; z: number; angle: number
  seat: string | null; pose: 'walk' | 'sit' | 'meditate'; since: number
  effect: { kind: 'tarot' | 'crystal' | 'constellation'; value: number; until: number } | null
}
export type SalonSnapshot = { now: number; players: SalonPlayer[] }
export const SALON_LIMIT = 32
export const WALK_SPEED = 3
export const WORLD_BOUNDS = { x: 8.7, z: 6.7 }
export const CRYSTAL_AREA = { x: -5.6, z: -4.2, innerRadius: 1.3, outerRadius: 2.4 }
export const MEDITATION_GUIDE = { x: -5.1, z: .85 }
export const OUTFIT_COLORS = [0xb5a0db, 0x8bbdb7, 0xde9fb8, 0xe7bd7b, 0x8faed1, 0xbaa8d5, 0xc2c98a, 0xd7aa8f]
export const STATIONS: Station[] = [
  { id: 'crystal', kind: 'crystal', x: -5.6, z: -2.45, angle: Math.PI, exitX: -5.6, exitZ: -1.8 },
  ...[3.2, 6.65].map((x, i) => ({ id: `tarot-${i}`, kind: 'tarot' as const, x, z: -2.35, angle: Math.PI, exitX: x, exitZ: -1.5 })),
  ...Array.from({ length: 8 }, (_, i) => ({ id: `meditation-${i}`, kind: 'meditation' as const, x: -7.25 + i % 4 * 1.45, z: 2.3 + Math.floor(i / 4) * 1.75, angle: Math.PI, exitX: -7.25 + i % 4 * 1.45, exitZ: 2.9 + Math.floor(i / 4) * 1.75 })),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = i * Math.PI / 2, x = 5 + Math.sin(a) * 1.85, z = 3.3 + Math.cos(a) * 1.85
    return { id: `stars-${i}`, kind: 'stars' as const, x, z, angle: a + Math.PI, exitX: x + Math.sin(a) * .7, exitZ: z + Math.cos(a) * .7 }
  }),
]
export const OBSTACLES = [
  { x: MEDITATION_GUIDE.x, z: MEDITATION_GUIDE.z, rx: .55, rz: .48 },
  { x: 3.2, z: -3.95, rx: 1.15, rz: .68 }, { x: 6.65, z: -3.95, rx: 1.15, rz: .68 },
  { x: 5, z: 3.3, rx: 1.05, rz: 1.05 },
  { x: -8.1, z: -5.8, rx: .4, rz: .65 }, { x: -.6, z: -6, rx: .8, rz: .4 },
]
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))
export function canStand(x: number, z: number) {
  return Math.hypot(x - CRYSTAL_AREA.x, z - CRYSTAL_AREA.z) >= CRYSTAL_AREA.innerRadius
    && !OBSTACLES.some(o => Math.abs(x - o.x) < o.rx + .23 && Math.abs(z - o.z) < o.rz + .23)
}
export function moveInSalon(x: number, z: number, dx: number, dz: number, dt: number) {
  const length = Math.max(1, Math.hypot(dx, dz)), step = WALK_SPEED * Math.min(.1, Math.max(0, dt))
  const nx = clamp(x + dx / length * step, -WORLD_BOUNDS.x, WORLD_BOUNDS.x)
  const nz = clamp(z + dz / length * step, -WORLD_BOUNDS.z, WORLD_BOUNDS.z)
  if (canStand(nx, z)) x = nx
  if (canStand(x, nz)) z = nz
  return { x, z }
}
export function nearestStation(x: number, z: number) {
  let result: Station | undefined, nearest = 1.12
  for (const station of STATIONS) {
    if (station.kind === 'crystal') continue
    const distance = Math.hypot(station.x - x, station.z - z)
    if (distance < nearest) { result = station; nearest = distance }
  }
  if (result) return result
  const crystalDistance = Math.hypot(x - CRYSTAL_AREA.x, z - CRYSTAL_AREA.z)
  return crystalDistance >= CRYSTAL_AREA.innerRadius && crystalDistance <= CRYSTAL_AREA.outerRadius
    ? STATIONS.find(station => station.kind === 'crystal') : undefined
}
