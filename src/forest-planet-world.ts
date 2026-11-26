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
  return b.banks[0] * (1 - t) + b.banks[1] * t + 4 * t * (1 - t) * 0.098
}
function eastOffset(p: Place, center: Place) {
  return Math.atan2(Math.sin(p.lon - center.lon), Math.cos(p.lon - center.lon)) * Math.cos(center.lat)
}
export function makeWorld() {
  const phase = Array.from({ length: 12 }, () => Math.random() * Math.PI * 2)
  const available = [...themes]
  const regions = Array.from(
    { length: 1 + Math.floor(Math.random() * 3) },
    () => available.splice(Math.floor(Math.random() * available.length), 1)[0],
  )
  const season = pick(['봄', '여름', '가을', '겨울'])
  const riverEnd = 0.25 + Math.random() * 0.9
  let paved: Place | undefined
  let plazaHeight = 0
  // Periodic longitude keeps the map continuous across the date line.
  function sample(lon: number, lat: number) {
    const x = Math.cos(lat) * Math.sin(lon),
      y = Math.sin(lat),
      z = Math.cos(lat) * Math.cos(lon)
    const land =
      Math.sin(x * 4 + phase[0]) * 0.42 +
      Math.cos(z * 4 + y * 3 + phase[1]) * 0.38 +
      Math.sin(y * 5 - x * 3 + phase[2]) * 0.28 +
      Math.cos(x * 10 + z * 6 + phase[3]) * 0.12
    const river =
      Math.abs(Math.sin(lon + phase[4] + 0.34 * Math.sin(lat * 6 + phase[5]))) * Math.cos(lat)
    // Signed distances to the coast and the river banks share sea level (height zero).
    const coast = land + 0.23
    const bank = Math.hypot(river, Math.max(0, Math.abs(lat) - riverEnd)) - 0.032
    const ocean = coast < 0
    const water = ocean || bank < 0
    const zone = Math.cos(x * 3 + y * 2 + phase[6]) + Math.sin(z * 3 + phase[7])
    const theme = regions[Math.min(regions.length - 1, Math.floor((zone + 2) * 0.25 * regions.length))]
    const ridge = 1 - Math.abs(Math.sin(x * 5 + z * 3 + 0.8 * Math.cos(y * 6 + phase[8]) + phase[9]))
    const hills =
      0.21 * smooth(coast / 0.68) + (0.16 + ridge * ridge * 0.72) * smooth((coast - 0.28) / 0.94)
    const inland = (0.047 * smooth(coast / 0.12) + hills) * (0.16 + 0.84 * smooth(bank / 0.23))
    const seaBed = -0.58 * smooth(-coast / 0.86)
    const riverBed = -0.105 * smooth(-bank / 0.032)
    let elevation = water ? Math.min(seaBed, riverBed) : inland * smooth(bank / 0.036)
    if (paved && Math.abs(lat - paved.lat) < 0.245) {
      const d = Math.hypot(eastOffset({ lon, lat }, paved), lat - paved.lat)
      if (d < 0.245 && (!water || d < 0.215)) {
        const blend = smooth((0.245 - d) / 0.035)
        elevation += (plazaHeight - elevation) * blend
        if (d < 0.215) return { water: false, ocean: false, land: Math.max(0, land), theme, elevation }
      }
    }
    return {
      water: elevation < 0 || (water && elevation === 0),
      ocean: ocean && elevation <= 0,
      land,
      theme,
      elevation,
    }
  }
  function location(near?: Place, range = 0.64): Place {
    for (let n = 0; n < 500; n++) {
      const lon = near ? near.lon + (Math.random() - 0.5) * range * 2 : Math.random() * Math.PI * 2
      const lat = near
        ? Math.max(-1.35, Math.min(1.35, near.lat + (Math.random() - 0.5) * range))
        : (Math.random() - 0.5) * 2.5
      if (!sample(lon, lat).water) return { lon, lat }
    }
    if (near && !sample(near.lon, near.lat).water) return { ...near }
    // An orbit can be centered on open ocean. Search the whole planet for a shore.
    for (let row = 1; row < 36; row++)
      for (let col = 0; col < 72; col++) {
        const lon = (col * Math.PI) / 36,
          lat = ((row - 18) * Math.PI) / 36
        if (!sample(lon, lat).water) return { lon, lat }
      }
    throw new Error('행성에서 육지를 찾지 못했어요.')
  }
  const bridges: Bridge[] = []
  for (let attempt = 0; attempt < 18 && !bridges.length; attempt++) {
    if (attempt) phase[4] += 0.47
    for (const k of [0, 1])
      for (let lat = -riverEnd + 0.05; lat < riverEnd - 0.04; lat += 0.085) {
        const lon = k * Math.PI - phase[4] - 0.34 * Math.sin(lat * 6 + phase[5]),
          place = { lon, lat }
        if (bridges.some((b) => Math.abs(b.place.lat - lat) < 0.32 && Math.cos(b.place.lon - lon) > 0))
          continue
        const halfSpan = 0.094,
          edge = halfSpan / Math.cos(lat)
        if (sample(lon, lat).ocean || [1, -1].some((s) => sample(lon + s * edge, lat).water)) continue
        const theme = sample(lon, lat).theme
        bridges.push({
          place,
          halfSpan,
          banks: [sample(lon - edge, lat).elevation, sample(lon + edge, lat).elevation],
          style:
            theme === '도시'
              ? '현대식 다리'
              : theme === '숲' || theme === '바닷가'
                ? '나무다리'
                : '돌다리',
        })
      }
  }
  function bridgeAt(p: Place) {
    return bridges.find(
      (b) =>
        Math.abs(p.lat - b.place.lat) <= bridgeHalfWidth &&
        Math.abs(eastOffset(p, b.place)) <= b.halfSpan,
    )
  }
  function walkingHeight(p: Place) {
    const b = bridgeAt(p)
    return b ? deckHeight(b, eastOffset(p, b.place)) : Math.max(0, sample(p.lon, p.lat).elevation)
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
  function plazaClear(p: Place) {
    if (Math.abs(p.lat) > 1.1 || sample(p.lon, p.lat).water) return false
    if (
      bridges.some(
        (b) =>
          Math.abs(b.place.lat - p.lat) < 0.3 && Math.abs(eastOffset(p, b.place)) < 0.26 + b.halfSpan,
      )
    )
      return false
    for (const r of [0.06, 0.13, 0.2, 0.24])
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        if (sample(p.lon + (Math.cos(a) * r) / Math.cos(p.lat), p.lat + Math.sin(a) * r).water)
          return false
      }
    return true
  }
  const crossing = bridges.length ? pick(bridges).place : undefined
  let plaza = location(crossing, 0.68)
  for (let i = 0; !plazaClear(plaza) && i < 1000; i++)
    plaza = location(i < 45 ? crossing : undefined, 0.78)
  plazaHeight = Math.max(0.04, sample(plaza.lon, plaza.lat).elevation)
  paved = plaza
  return { sample, location, season, regions, bridges, bridgeAt, walkingHeight, oceanNear, plaza }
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
