export const landSpecies = ['양', '강아지', '고양이', '토끼', '너구리', '햄스터'] as const
export const seaSpecies = ['돌고래', '물고기', '수달', '상어'] as const
export const species = [...landSpecies, ...seaSpecies] as const
export const isMarine = (animal: Animal) => seaSpecies.some((s) => s === animal)
export type Animal = (typeof species)[number]
export type Mood = '보통' | '기쁨' | '화남' | '슬픔' | '우울'
export type Feature = '동그란 눈' | '날렵한 눈' | '통통한 볼' | '도톰한 입술' | ''
export type Place = { lon: number; lat: number }
export function habitatAllows(
  animal: Animal,
  bubble: boolean,
  ground: { ocean: boolean; water: boolean },
  bridge: boolean,
) {
  if (isMarine(animal)) return ground.ocean || bubble
  return !ground.water || bridge
}
export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]
export const names = [
  '보리',
  '모루',
  '단추',
  '구름',
  '두리',
  '나리',
  '초롱',
  '소복',
  '여울',
  '라온',
  '밤솔',
  '토리',
]
const themes = ['숲', '초원', '사막', '도시', '바닷가']
export const planetRadius = 3
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
function smooth(n: number) {
  const t = clamp01(n)
  return t * t * (3 - 2 * t)
}
export type Bridge = { place: Place; style: string; halfSpan: number; banks: [number, number] }
export const bridgeHalfWidth = 0.033
export function bridgePoint(b: Bridge, along: number, across = 0): Place {
  return { lon: b.place.lon + along / Math.cos(b.place.lat), lat: b.place.lat + across }
}
// Both the planks and the walkable surface use the same two bank heights and arch.
export function deckHeight(b: Bridge, along: number) {
  const t = clamp01((along / b.halfSpan + 1) / 2)
  const arch = b.style === '나무다리' ? 0.067 : 0.055
  return b.banks[0] * (1 - t) + b.banks[1] * t + Math.sin(Math.PI * t) ** 2 * arch
}
function eastOffset(p: Place, center: Place) {
  return Math.atan2(Math.sin(p.lon - center.lon), Math.cos(p.lon - center.lon)) * Math.cos(center.lat)
}
const grassHeight = 0.065
const terraceRise = 0.15
const ledges = [-0.20, 0.15]
export const riverSource = 0.59
export const riverMouth = -0.81
export const riverHalfWidth = 0.037
export const stairHalfWidth = 0.046
export const stairRim = 0.009
export const stairHalfRun = 0.072
export const stairLandingRun = 0.025
export const stairSteps = 7
export type Stair = { place: Place; bottom: number }
export function stepHeight(stair: Stair, step: number) {
  return stair.bottom + (terraceRise * step) / stairSteps
}
export function stairPoint(stair: Stair, along: number, across = 0): Place {
  return { lon: stair.place.lon + across / Math.cos(stair.place.lat), lat: stair.place.lat + along }
}

function makeTrails(routes: Place[][], origin: Place) {
  const segments = routes.flatMap((route) =>
    route.slice(1).map((end, i) => {
      const start = route[i]
      const x = start.lon - origin.lon, y = start.lat
      const dx = end.lon - start.lon, dy = end.lat - y
      return { x, y, dx, dy }
    }),
  )
  return (lon: number, lat: number) => {
    if (lat < -0.76 || lat > 0.78) return Infinity
    const east = eastOffset({ lon, lat }, origin)
    if (Math.abs(east) > 0.72) return Infinity
    const latScale = Math.cos(lat)
    let distanceSquared = Infinity
    for (const { x, y, dx, dy } of segments) {
      const a = (east - x) * latScale, b = lat - y, run = dx * latScale
      const t = clamp01((a * run + b * dy) / (run * run + dy * dy))
      distanceSquared = Math.min(distanceSquared, (a - t * run) ** 2 + (b - t * dy) ** 2)
    }
    return Math.sqrt(distanceSquared) - 0.033
  }
}

export function makeWorld() {
  const phase = Array.from({ length: 8 }, () => Math.random() * Math.PI * 2)
  const available = themes.filter((theme) => theme !== '숲')
  const regions = [
    '숲',
    ...Array.from(
      { length: Math.floor(Math.random() * 3) },
      () => available.splice(Math.floor(Math.random() * available.length), 1)[0],
    ),
  ]
  const season = pick(['봄', '여름', '가을', '겨울'])
  const riverLon = phase[4] - Math.PI
  const bend = (lat: number) => 0.065 * Math.sin(lat * 7 + phase[5])
  const riverPoint = (lat: number, across = 0): Place => ({
    lon: riverLon + bend(lat) + across / Math.cos(lat),
    lat,
  })
  const ledgeBend = (east: number) => 0.033 * (1 - Math.cos(east * 6))
  const stairLon = riverLon + 0.222
  const stairs = ledges.map((lat, i): Stair => ({
    place: { lon: stairLon, lat: lat + ledgeBend(stairLon - riverLon) },
    bottom: grassHeight + i * terraceRise,
  }))
  const walkStart = stairPoint(stairs[0], -stairHalfRun - 0.12)
  const overlook = { lon: riverLon, lat: -0.04 }
  const plaza = { lon: riverLon - 0.44, lat: -0.49 }
  const riverBase = (lat: number) => 0.027 * smooth((lat + 0.64) / 0.12)
  function stairAt(p: Place) {
    return stairs.find(
      (s) =>
        Math.abs(p.lat - s.place.lat) <= stairHalfRun &&
        Math.abs(eastOffset(p, s.place)) <= stairHalfWidth,
    )
  }
  function riverLevel(lon: number, lat: number) {
    const east = Math.atan2(Math.sin(lon - riverLon), Math.cos(lon - riverLon))
    const grade = lat - ledgeBend(east)
    return riverBase(lat) + terraceBlend(grade) * terraceRise
  }
  // Periodic longitude keeps the map continuous across the date line.
  function sample(lon: number, lat: number) {
    const x = Math.cos(lat) * Math.sin(lon),
      y = Math.sin(lat),
      z = Math.cos(lat) * Math.cos(lon)
    const naturalLand =
      Math.sin(x * 4 + phase[0]) * 0.42 +
      Math.cos(z * 4 + y * 3 + phase[1]) * 0.38 +
      Math.sin(y * 5 - x * 3 + phase[2]) * 0.28 +
      Math.cos(x * 10 + z * 6 + phase[3]) * 0.12
    const east = Math.atan2(Math.sin(lon - riverLon), Math.cos(lon - riverLon))
    const coastBasin = 1 - Math.hypot(east / 0.91, (lat + 0.02) / 1.02)
    const inlet = Math.hypot((east - bend(riverMouth)) / 0.25, (lat + 0.97) / 0.37) - 1
    const coast = Math.min(Math.max(naturalLand + 0.23, coastBasin), inlet * 2.4)
    const land = coast - 0.23
    const river = (east - bend(lat)) * Math.cos(lat)
    const bank = Math.hypot(river, Math.max(0, lat - riverSource, riverMouth - lat)) - riverHalfWidth
    const ocean = coast < 0
    const water = ocean || bank < 0
    const zone = Math.cos(x * 3 + y * 2 + phase[6]) + Math.sin(z * 3 + phase[7])
    const valley = Math.hypot(east / 0.70, (lat + 0.06) / 0.88) < 1
    const theme = valley
      ? '숲'
      : regions[Math.min(regions.length - 1, Math.floor((zone + 2) * 0.25 * regions.length))]
    const grade = lat - ledgeBend(east)
    const tier = grade < ledges[0] ? 0 : grade < ledges[1] ? 1 : 2
    const terraceWeight = smooth((0.85 - Math.abs(east)) / 0.44) * smooth((0.94 - lat) / 0.27)
    const rise = terraceRise * terraceBlend(grade)
    const coastBlend = smooth(coast / 0.14)
    const surface = (rise * terraceWeight + grassHeight) * coastBlend
    const bankHeight = Math.min(surface, riverBase(lat) + rise)
    let elevation = ocean
      ? -0.58 * smooth(-coast / 0.86) - 0.064 * smooth(-bank / riverHalfWidth)
      : bank < 0
        ? bankHeight - 0.064 * smooth(-bank / riverHalfWidth)
        : bankHeight + (surface - bankHeight) * smooth(bank / 0.016)
    let cliff =
      terraceWeight * coastBlend > 0.48 &&
      ledges.some((ledge) => Math.abs(grade - ledge) < 0.017)
    if (!water && Math.abs(east) < 0.31) {
      for (const stair of stairs) {
        const along = lat - stair.place.lat
        if (Math.abs(along) > stairHalfRun) continue
        const across = Math.abs((east - (stairLon - riverLon)) * Math.cos(stair.place.lat))
        const cutWidth = stairHalfWidth + stairRim + 0.018
        if (across >= cutWidth) continue
        // Cut a slot under the stone treads. Leave the sides of the cliff intact.
        const t = clamp01((along / stairHalfRun + 1) / 2)
        const cut = stair.bottom + terraceRise * t - 0.025 * Math.sin(t * Math.PI)
        const blend = smooth((cutWidth - across) / 0.018)
        elevation -= Math.max(0, elevation - cut) * blend
        if (across > stairHalfWidth && Math.abs(along) < 0.047) cliff = true
      }
    }
    if (!water && Math.abs(lat - plaza.lat) < 0.245) {
      const d = Math.hypot(eastOffset({ lon, lat }, plaza), lat - plaza.lat)
      elevation += (grassHeight - elevation) * smooth((0.245 - d) / 0.035)
      if (d < 0.215) cliff = false
    }
    return { water, ocean, land, theme, elevation, cliff, tier: valley ? tier : null }
  }
  function dryGround(p: Place) {
    const ground = sample(p.lon, p.lat)
    return !ground.water && !ground.cliff
  }
  function location(near?: Place, range = 0.64): Place {
    for (let n = 0; n < 500; n++) {
      const lon = near ? near.lon + (Math.random() - 0.5) * range * 2 : Math.random() * Math.PI * 2
      const lat = near
        ? Math.max(-1.35, Math.min(1.35, near.lat + (Math.random() - 0.5) * range))
        : (Math.random() - 0.5) * 2.5
      if (dryGround({ lon, lat })) return { lon, lat }
    }
    if (near && dryGround(near)) return { ...near }
    // An orbit can be centered on open ocean. Search the whole planet for a shore.
    for (let row = 1; row < 36; row++)
      for (let col = 0; col < 72; col++) {
        const lon = (col * Math.PI) / 36,
          lat = ((row - 18) * Math.PI) / 36
        if (dryGround({ lon, lat })) return { lon, lat }
      }
    throw new Error('행성에서 육지를 찾지 못했어요.')
  }
  const bridges = [-0.44, -0.057].map((lat, i): Bridge => {
    const place = riverPoint(lat)
    const halfSpan = 0.081
    const west = riverPoint(lat, -halfSpan)
    const east = riverPoint(lat, halfSpan)
    return {
      place,
      halfSpan,
      banks: [sample(west.lon, lat).elevation, sample(east.lon, lat).elevation],
      style: i === 0 ? '나무다리' : '돌다리',
    }
  })
  const lowBridge = bridges[0], midBridge = bridges[1]
  const local = (east: number, lat: number): Place => ({ lon: riverLon + east, lat })
  const alongBank = (lat: number): Place => ({ lon: stairLon, lat })
  const trailDistance = makeTrails([
    [alongBank(-0.39), walkStart, alongBank(0.34), local(0.20, 0.41), local(0.15, 0.47)],
    [
      plaza, local(-0.29, -0.47), bridgePoint(lowBridge, -lowBridge.halfSpan - 0.027),
      bridgePoint(lowBridge, lowBridge.halfSpan + 0.024), local(0.181, -0.422), alongBank(-0.39),
    ],
    [
      local(-0.36, -0.070), bridgePoint(midBridge, -midBridge.halfSpan - 0.034),
      bridgePoint(midBridge, midBridge.halfSpan + 0.023), local(0.177, -0.042), alongBank(-0.003),
    ],
  ], { lon: riverLon, lat: 0 })
  function bridgeAt(p: Place) {
    return bridges.find(
      (b) =>
        Math.abs(p.lat - b.place.lat) <= bridgeHalfWidth &&
        Math.abs(eastOffset(p, b.place)) <= b.halfSpan,
    )
  }
  function walkingHeight(p: Place) {
    const stair = stairAt(p)
    if (stair) {
      const t = clamp01(((p.lat - stair.place.lat) / stairHalfRun + 1) / 2)
      return stepHeight(stair, Math.ceil(t * stairSteps))
    }
    const b = bridgeAt(p)
    if (b) return deckHeight(b, eastOffset(p, b.place))
    const ground = sample(p.lon, p.lat)
    if (ground.ocean) return 0
    return ground.water ? riverLevel(p.lon, p.lat) : ground.elevation
  }
  function canStand(p: Place) {
    return !!bridgeAt(p) || !!stairAt(p) || dryGround(p)
  }
  function oceanNear(center: Place) {
    for (let ring = 0; ring < 60; ring++)
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12,
          lat = Math.max(-1.45, Math.min(1.45, center.lat + Math.sin(a) * ring * 0.055))
        const lon = center.lon + (Math.cos(a) * ring * 0.055) / Math.max(0.2, Math.cos(lat))
        if (sample(lon, lat).ocean) return { lon, lat }
      }
    for (let lat = -1.45; lat < 1.46; lat += 0.06)
      for (let lon = -Math.PI; lon < Math.PI; lon += 0.06)
        if (sample(lon, lat).ocean) return { lon, lat }
    throw Error('바다 생성 실패')
  }
  return {
    sample, location, season, regions, bridges, bridgeAt, stairs, stairAt, canStand, walkingHeight,
    oceanNear, plaza, overlook, walkStart, riverPoint, riverLevel, trailDistance,
  }
}

function terraceBlend(grade: number) {
  return smooth((grade - ledges[0] + 0.018) / 0.036) +
    smooth((grade - ledges[1] + 0.018) / 0.036)
}

export function localSky(date = new Date()) {
  const hour = date.getHours() + date.getMinutes() / 60
  const night = hour < 6 || hour >= 19.5
  const twilight = !night && (hour < 8 || hour > 17)
  return { hour, night, twilight, label: night ? '밤' : twilight ? (hour < 12 ? '아침' : '노을') : '낮' }
}

export function sharedMoods(): [Mood, Mood] {
  if (Math.random() < 0.58) return ['기쁨', '기쁨']
  const negative = ['화남', '슬픔', '우울'] as const
  return [pick(negative), pick(negative)]
}
export const chats = [
  [
    ['길가에 작은 싹이 났어. 뭘 심은 걸까?', '같이 관찰해 보자!', '무슨 색이야?', '그냥 밟고 가자.'],
    ['내일도 싹을 보러 올 거야?', '물뿌리개를 가져올게.', '시간을 보고 올게.', '그게 뭐가 재밌어?'],
    [
      '꽃이 피면 누구한테 먼저 보여줄까?',
      '우리 이웃을 다 부르자!',
      '사진으로 남겨 봐.',
      '아무도 궁금해하지 않아.',
    ],
  ],
  [
    ['산책하다 예쁜 돌을 주웠어. 볼래?', '빛깔이 정말 근사해!', '어디서 찾았어?', '그걸 왜 주워?'],
    ['이 돌로 뭘 만들면 좋을까?', '너를 닮은 작은 별!', '문 앞에 놓아 볼까?', '멀리 던져 버려.'],
    ['다음에 같이 보물을 찾을래?', '응, 도시락은 내가 쌀게!', '날씨부터 보자.', '혼자 가면 되잖아.'],
  ],
  [
    ['오늘은 발걸음이 조금 무거워.', '내가 옆에서 걸을게.', '무슨 일이 있었어?', '그 정도로 힘들어?'],
    ['친구한테 하려던 말을 잊었어.', '천천히 떠올려도 돼.', '첫 단어가 뭐였지?', '그것도 기억 못 해?'],
    ['아, 고맙다고 말하고 싶었어.', '나도 네가 있어서 좋아.', '다음에 꼭 전해 봐.', '이제 그만 얘기해.'],
  ],
]
