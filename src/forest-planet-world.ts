export const species = ['양', '강아지', '고양이', '토끼', '너구리', '햄스터'] as const
export type Animal = (typeof species)[number]
export type Mood = '보통' | '기쁨' | '화남' | '슬픔' | '우울'
export type Feature = '동그란 눈' | '날렵한 눈' | '통통한 볼' | '도톰한 입술' | '안경' | ''
export type Place = { lon: number; lat: number }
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
export function makeWorld() {
  const phase = Array.from({ length: 12 }, () => Math.random() * Math.PI * 2)
  const available = [...themes]
  const regions = Array.from(
    { length: 1 + Math.floor(Math.random() * 3) },
    () => available.splice(Math.floor(Math.random() * available.length), 1)[0],
  )
  const season = pick(['봄', '여름', '가을', '겨울'])
  const riverEnd = 0.25 + Math.random() * 0.9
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
    const water = land < -0.23 || (river < 0.027 && Math.abs(lat) < riverEnd)
    const zone = Math.cos(x * 3 + y * 2 + phase[6]) + Math.sin(z * 3 + phase[7])
    const theme = regions[Math.min(regions.length - 1, Math.floor((zone + 2) * 0.25 * regions.length))]
    return { water, land, theme }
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
  return { sample, location, season, regions }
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
