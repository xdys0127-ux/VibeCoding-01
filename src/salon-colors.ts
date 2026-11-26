/** Keep one clearly visible ink colour per face, in the original face-01…09 order. */
export const CHARACTER_INK_COLORS = [
  '#b56b16', // 랏코
  '#356f94', // 모몽가
  '#b76431', // 시사
  '#65509d', // 아노코
  '#a87510', // 우사기
  '#a34879', // 치이카와
  '#b54360', // 카니
  '#8c6038', // 쿠리만쥬
  '#337994', // 하치와레
] as const

/** Deepen the authored sRGB colour by 20% before Three.js converts it to linear light. */
export function deepenAvatarColor(color: number): number {
  const r = Math.round(((color >>> 16) & 255) * .8)
  const g = Math.round(((color >>> 8) & 255) * .8)
  const b = Math.round((color & 255) * .8)
  return (r << 16) | (g << 8) | b
}
