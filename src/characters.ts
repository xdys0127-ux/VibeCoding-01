import originals from './assets/character-points.json'

export type FacePoint = { x: number; y: number; weight: number }
export const CHARACTER_HOLD_MS = 400
export const CHARACTER_CHANCE = .4

const characterNames: Record<string, string> = {
  '하트 집게 게': '카니',
  '긴 귀 토끼': '우사기',
  '별 이마 호랑이': '랏코',
  '말랑한 푸딩': '쿠리만쥬',
  '동글동글 곰': '치이카와',
  '하트 눈썹 사자': '시사',
  '작은 뿔 하얀 친구': '아노코',
  '파란 모자 고양이': '하치와레',
  '동그란 귀 백호': '모몽가',
}

/** Coordinates sampled from the attached images' black pixels, never redrawn paths. */
export const characters = originals.map((original) => {
  const [left, top, right, bottom] = original.bounds as [number, number, number, number]
  const centerX = (left + right) / 2
  const centerY = (top + bottom) / 2
  const radius = Math.max(right - left, bottom - top) / 2
  return {
    name: characterNames[original.name] ?? original.name,
    source: original.source,
    points: original.points.map(([x, y, weight]) => ({
      x: (x! - centerX) / radius,
      y: (y! - centerY) / radius,
      weight: weight!,
    })),
  }
})

export function chooseCharacter(heldMs: number, random: () => number = Math.random): number | undefined {
  if (heldMs < CHARACTER_HOLD_MS || random() >= CHARACTER_CHANCE) return undefined
  return Math.min(characters.length - 1, Math.floor(random() * characters.length))
}

export function getCharacterPoints(index: number): readonly FacePoint[] {
  return characters[index]?.points ?? []
}
