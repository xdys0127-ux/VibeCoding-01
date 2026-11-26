export const voyageIslands = [
  { id: 'lantern', name: '등불섬', x: -2, z: -35, radius: 8.3, color: '#d9bb63', description: '붉은 지붕의 등대가 밤마다 가까운 여울을 비춰요. 첫 항해의 선장들은 이 불빛을 보고 바다로 나섰답니다.' },
  { id: 'coral', name: '산호정원', x: 36, z: -33, radius: 7.5, color: '#e78d98', description: '분홍 산호가 섬 여기저기 꽃처럼 자라요. 물이 가장 맑은 정오엔 얕은 바다 아래까지 산호의 그림자가 보여요.' },
  { id: 'bamboo', name: '대나무섬', x: 52, z: 3, radius: 9, color: '#9ac96e', description: '길게 자란 대나무 숲 사이로 바람이 지나갈 때마다 작은 종소리 같은 소리가 들려요.' },
  { id: 'embers', name: '잿불섬', x: 35, z: 41, radius: 8.7, color: '#ed9567', description: '오래전 화산이 남긴 짙은 바위가 겹겹이 쌓여 있어요. 꼭대기 분화구에는 아직도 작은 잿불이 반짝여요.' },
  { id: 'frost', name: '서리섬', x: -10, z: 52, radius: 9.2, color: '#9edcde', description: '하얀 눈과 푸른 얼음이 뒤덮인 섬이에요. 햇빛이 얼음 기둥에 닿으면 바다에 옅은 무지개가 생겨요.' },
  { id: 'ruins', name: '달문 유적', x: -44, z: 24, radius: 8, color: '#c5a0c9', description: '돌문은 보름달이 뜨는 방향을 향하고 있어요. 문을 세운 사람들의 흔적은 돌에 새겨진 별자리뿐이에요.' },
  { id: 'palms', name: '바람야자섬', x: -40, z: -20, radius: 8.4, color: '#89c78d', description: '비스듬한 야자수 아래엔 작은 선착장이 있어요. 이곳 나무의 잎이 눕는 방향으로 계절풍을 읽을 수 있답니다.' },
] as const

export type VoyageIsland = typeof voyageIslands[number]
export type VoyageIslandId = VoyageIsland['id']
export type VoyageShip = { x: number; z: number; heading: number; speed: number; rudder: number; sailing: boolean }
export const voyageLimit = 76
export const voyageStampKey = 'pixel-voyage.stamps.v1'
export const voyageApproach = 5.1
const hullClearance = 2.2
export const limitVoyage = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const voyageAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle))
export const voyageBearing = (ship: VoyageShip, island: VoyageIsland) => Math.atan2(island.x - ship.x, ship.z - island.z)
export const voyageDistance = (ship: VoyageShip, island: VoyageIsland) => Math.hypot(island.x - ship.x, island.z - ship.z)

export function createVoyage() {
  const initialShip: VoyageShip = { x: 0, z: 0, heading: 0, speed: 0, rudder: 0, sailing: false }
  const ship = { ...initialShip }
  let arrival: VoyageIsland | null = null
  let departureHeading: number | null = null
  return {
    ship,
    reset() {
      Object.assign(ship, initialShip)
      arrival = departureHeading = null
    },
    prepareCoastDeparture() {
      if (!arrival) return
      const outward = voyageBearing(ship, arrival) + Math.PI
      const relative = voyageAngle(ship.heading - outward)
      if (Math.abs(relative) > Math.PI / 2) {
        departureHeading = voyageAngle(outward + Math.sign(relative) * (Math.PI / 2 - .28))
      }
    },
    step(seconds: number, wheel: number, docking: 'approach' | 'contact' = 'approach') {
      const dt = limitVoyage(seconds, 0, .06)
      if (!ship.sailing) departureHeading = null
      if (departureHeading !== null) {
        const delta = voyageAngle(departureHeading - ship.heading)
        const turn = 2.25 * dt
        ship.speed = 0
        ship.heading = voyageAngle(ship.heading + limitVoyage(delta, -turn, turn))
        ship.rudder = Math.abs(delta) > turn ? Math.sign(delta) * .7 : 0
        if (!ship.rudder) departureHeading = null
        return null
      }
      ship.rudder += (limitVoyage(wheel, -1, 1) - ship.rudder) * (1 - Math.exp(-9 * dt))
      const target = ship.sailing ? 7.8 : 0
      ship.speed += (target - ship.speed) * (1 - Math.exp(-(ship.sailing ? 1.9 : 4.5) * dt))
      ship.heading = voyageAngle(ship.heading + ship.rudder * (.81 + ship.speed * .08) * dt)
      let x = ship.x + Math.sin(ship.heading) * ship.speed * dt
      let z = ship.z - Math.cos(ship.heading) * ship.speed * dt
      const edge = Math.hypot(x, z)
      if (edge > voyageLimit) {
        x *= voyageLimit / edge
        z *= voyageLimit / edge
        ship.speed *= .9
      }
      let contact: VoyageIsland | null = null
      for (const island of voyageIslands) {
        const distance = Math.hypot(x - island.x, z - island.z)
        const coast = island.radius + hullClearance
        if (distance <= 0 || distance > coast) continue
        if (ship.speed > 0 && dt > 0) contact = island
        x = island.x + (x - island.x) * coast / distance
        z = island.z + (z - island.z) * coast / distance
        ship.speed *= .84
      }
      ship.x = x
      ship.z = z
      const previous = arrival
      if (arrival && voyageDistance(ship, arrival) > arrival.radius + voyageApproach + 2.2) arrival = null
      arrival ??= docking === 'contact' ? contact :
        voyageIslands.find(island => voyageDistance(ship, island) <= island.radius + voyageApproach) ?? null
      return arrival === previous ? null : arrival
    },
  }
}

export function readVoyageStamps(raw: string | null): Set<VoyageIslandId> {
  try {
    const values: unknown = JSON.parse(raw ?? '[]')
    if (Array.isArray(values)) return new Set(voyageIslands.filter(island => values.includes(island.id)).map(island => island.id))
  } catch { /* An unreadable record starts a fresh passport. */ }
  return new Set()
}
