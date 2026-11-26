export type MinePoint = { x: number; y: number }
export type MineMask = { width: number; height: number; data: Uint8Array }
export type MineItem = 'sword' | 'pick' | 'cookie' | 'bow'
export const MINE_HEARTS = 10
export const MINE_HUNGER = 10
export const MINE_THRESHOLD = 155
export const MINE_CRACKS = 3

export function createMineGame() {
  const state = { hearts: MINE_HEARTS, hunger: MINE_HUNGER, cookies: 4, score: 0, hits: 0 }
  return {
    state,
    reset() { Object.assign(state, { hearts: MINE_HEARTS, hunger: MINE_HUNGER, cookies: 4, score: 0, hits: 0 }) },
    impact(damage: number) {
      if (!state.hearts) return
      state.hearts = Math.max(0, state.hearts - damage)
      if (++state.hits % 2 === 0) state.hunger = Math.max(0, state.hunger - 1)
      state.score += damage * 10
    },
    gather() { state.score += 15 },
    eat() {
      if (!state.hearts || !state.cookies) return false
      state.cookies--
      state.hearts = Math.min(MINE_HEARTS, state.hearts + 2)
      state.hunger = Math.min(MINE_HUNGER, state.hunger + 2)
      return true
    },
  }
}

export function mineProjection(width: number, height: number, videoWidth: number, videoHeight: number) {
  const scale = Math.max(width / videoWidth, height / videoHeight)
  const w = videoWidth * scale, h = videoHeight * scale
  return { x: (width - w) / 2, y: (height - h) / 2, w, h }
}

export function mineSourcePoint(point: MinePoint, bounds: ReturnType<typeof mineProjection>, mirror: boolean): MinePoint {
  const x = (point.x - bounds.x) / bounds.w
  return { x: mirror ? 1 - x : x, y: (point.y - bounds.y) / bounds.h }
}

export function mineMaskAt(mask: MineMask | null, point: MinePoint) {
  if (!mask || point.x < 0 || point.x >= 1 || point.y < 0 || point.y >= 1) return false
  return mask.data[Math.floor(point.y * mask.height) * mask.width + Math.floor(point.x * mask.width)]! >= MINE_THRESHOLD
}
