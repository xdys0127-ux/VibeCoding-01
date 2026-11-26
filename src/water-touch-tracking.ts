export const WATER_TIPS = [4, 8, 12, 16, 20] as const
export type WaterPoint = { x: number; y: number }
export type WaterContact = WaterPoint & { id: number; px: number; py: number; force: number; opacity: number }
export type WaterFrame = { width: number; height: number; videoWidth: number; videoHeight: number; mirror: boolean }
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))

/** The same centred object-fit:cover transform used by the video shader. */
export function waterVideoPoint(point: WaterPoint, frame: WaterFrame): WaterPoint {
  const aspect = frame.width / Math.max(1, frame.height), videoAspect = frame.videoWidth / Math.max(1, frame.videoHeight)
  const sx = Math.min(1, aspect / videoAspect), sy = Math.min(1, videoAspect / aspect)
  return { x: ((frame.mirror ? 1 - point.x : point.x) - .5) / sx + .5, y: (point.y - .5) / sy + .5 }
}

type Tip = { x: number; y: number; tx: number; ty: number; seen: number; fresh: boolean }
type Hand = { x: number; y: number; label: string; seen: number }

/** Associates both hands across result reordering and smooths all ten tips. */
export function createWaterTipTracker() {
  let hands: (Hand | null)[] = [null, null]
  const tips: (Tip | null)[] = Array.from({ length: 10 }, () => null)
  function cost(slot: number, palm: WaterPoint, label: string, now: number) {
    const hand = hands[slot]
    return !hand || now - hand.seen > 350 ? .5 : Math.hypot(palm.x - hand.x, palm.y - hand.y) + (label && hand.label !== label ? .12 : 0)
  }
  return {
    reset() { hands = [null, null]; tips.fill(null) },
    update(landmarks: WaterPoint[][], labels: string[], now: number, frame: WaterFrame) {
      const detected = landmarks.slice(0, 2).map((points, index) => ({ points, label: labels[index] ?? '' }))
        .filter(({ points }) => points.length >= 21 && points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
      let slots: number[] = []
      if (detected.length === 2) {
        const a = detected[0]!, b = detected[1]!
        slots = cost(0, a.points[0]!, a.label, now) + cost(1, b.points[0]!, b.label, now)
          <= cost(1, a.points[0]!, a.label, now) + cost(0, b.points[0]!, b.label, now) ? [0, 1] : [1, 0]
      } else if (detected.length === 1) {
        const a = detected[0]!
        slots = [cost(0, a.points[0]!, a.label, now) <= cost(1, a.points[0]!, a.label, now) ? 0 : 1]
      }
      detected.forEach(({ points, label }, index) => {
        const slot = slots[index]!, palm = points[0]!
        hands[slot] = { ...palm, label, seen: now }
        WATER_TIPS.forEach((landmark, finger) => {
          const point = waterVideoPoint(points[landmark]!, frame), id = slot * 5 + finger
          if (point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return
          const old = tips[id]
          if (!old || now - old.seen > 200 || Math.hypot(point.x - old.tx, point.y - old.ty) > .24)
            tips[id] = { ...point, tx: point.x, ty: point.y, seen: now, fresh: true }
          else { old.tx = point.x; old.ty = point.y; old.seen = now }
        })
      })
      return detected.length
    },
    sample(now: number, dt: number): WaterContact[] {
      const contacts: WaterContact[] = [], elapsed = clamp(dt, 1 / 240, .05)
      tips.forEach((tip, id) => {
        if (!tip || now - tip.seen > 240) return
        const px = tip.x, py = tip.y, speed = Math.hypot(tip.tx - px, tip.ty - py) / elapsed
        const blend = 1 - Math.exp(-elapsed * (24 + Math.min(2, speed) * 16))
        tip.x += (tip.tx - px) * blend; tip.y += (tip.ty - py) * blend
        const opacity = clamp((240 - (now - tip.seen)) / 100, 0, 1)
        contacts.push({ id, x: tip.x, y: tip.y, px, py, opacity, force: (tip.fresh ? .17 : .003 + Math.min(2, Math.hypot(tip.x - px, tip.y - py) / elapsed) * .045) * opacity })
        tip.fresh = false
      })
      return contacts
    },
  }
}
