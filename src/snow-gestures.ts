import { waterVideoPoint, type WaterPoint, type WaterFrame } from './water-touch-tracking.ts'

type Pose = 'point' | 'fist' | 'open' | 'unknown'
type Motion = { x: number; y: number; label: string; seen: number; pose: Pose; since: number; startX: number; startY: number; lastRoll: number; opened: boolean }
type Pointer = { x: number; y: number; tx: number; ty: number; seen: number }
export type SnowPointer = { id: number; x: number; y: number; px: number; py: number }
export type SnowHandAction = { kind: 'roll'; handId: number; x: number; y: number; direction: number } | { kind: 'new-ball'; handId: number }
export type SnowMouthPoints = { upper: WaterPoint; lower: WaterPoint; left: WaterPoint; right: WaterPoint }
export type SnowMouth = { x: number; y: number; width: number; ratio: number; open: boolean }

export function snowMouth(points: SnowMouthPoints | null, frame: WaterFrame, wasOpen = false): SnowMouth | null {
  if (!points) return null
  const top = waterVideoPoint(points.upper, frame), bottom = waterVideoPoint(points.lower, frame)
  const left = waterVideoPoint(points.left, frame), right = waterVideoPoint(points.right, frame)
  const width = Math.hypot((left.x - right.x) * frame.width, (left.y - right.y) * frame.height)
  const gap = Math.hypot((top.x - bottom.x) * frame.width, (top.y - bottom.y) * frame.height)
  const ratio = gap / Math.max(1, width)
  return { x: (top.x + bottom.x) * frame.width / 2, y: (top.y + bottom.y) * frame.height / 2, width, ratio, open: ratio > (wasOpen ? .13 : .2) }
}

/** Stable index = poke, closed fist + horizontal travel = roll, spread palm = new ball. */
export function createSnowGestures() {
  const hands: (Motion | null)[] = [null, null], pointers: (Pointer | null)[] = [null, null]
  function cost(slot: number, p: WaterPoint, label: string, now: number) {
    const old = hands[slot]
    return !old || now - old.seen > 400 ? .7 : Math.hypot(old.x - p.x, old.y - p.y) + (label && label !== old.label ? .16 : 0)
  }
  return {
    reset() { hands.fill(null); pointers.fill(null) },
    update(landmarks: WaterPoint[][], labels: string[], now: number, frame: WaterFrame): SnowHandAction[] {
      const valid = landmarks.slice(0, 2).map((points, index) => ({ points, label: labels[index] ?? '' })).filter(hand => hand.points.length >= 21 && hand.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
      const slots = valid.length === 2 && cost(0, valid[0]!.points[0]!, valid[0]!.label, now) + cost(1, valid[1]!.points[0]!, valid[1]!.label, now)
        > cost(1, valid[0]!.points[0]!, valid[0]!.label, now) + cost(0, valid[1]!.points[0]!, valid[1]!.label, now) ? [1, 0] : [0, 1]
      if (valid.length === 1 && cost(1, valid[0]!.points[0]!, valid[0]!.label, now) < cost(0, valid[0]!.points[0]!, valid[0]!.label, now)) slots[0] = 1
      const actions: SnowHandAction[] = []
      valid.forEach(({ points, label }, index) => {
        const slot = slots[index]!, palm = points[0]!, old = hands[slot]
        const distance = (a: WaterPoint, b: WaterPoint) => Math.hypot((a.x - b.x) * frame.videoWidth, (a.y - b.y) * frame.videoHeight)
        const scale = Math.max(1, distance(points[0]!, points[9]!))
        const tips = [8, 12, 16, 20]
        const extended = tips.map(tip => distance(points[tip]!, palm) > distance(points[tip - 2]!, palm) * 1.18 && distance(points[tip]!, points[tip - 3]!) > scale * .55)
        const folded = tips.map((tip, i) => !extended[i] && (distance(points[tip]!, palm) < distance(points[tip - 2]!, palm) * .96 || distance(points[tip]!, points[tip - 3]!) < scale * .8))
        const pointing = extended[0] && folded.slice(1).every(Boolean)
        const fist = folded.every(Boolean) && distance(points[4]!, points[8]!) < scale * 1.5
        const open = extended.every(Boolean) && distance(points[4]!, points[8]!) > scale * .65
        const pose: Pose = pointing ? 'point' : fist ? 'fist' : open ? 'open' : 'unknown'
        const center = waterVideoPoint({ x: (points[0]!.x + points[5]!.x + points[9]!.x + points[17]!.x) / 4, y: (points[0]!.y + points[5]!.y + points[9]!.y + points[17]!.y) / 4 }, frame)
        const hand: Motion = old && now - old.seen < 400 ? old : { ...palm, label, seen: now, pose, since: now, startX: center.x, startY: center.y, lastRoll: now, opened: false }
        if (pose !== hand.pose) { hand.pose = pose; hand.since = now; hand.startX = center.x; hand.startY = center.y; hand.opened = false }
        const stable = now - hand.since >= 120
        if (pointing && stable) {
          const point = waterVideoPoint(points[8]!, frame), pointer = pointers[slot]
          if (point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1) {
            if (!pointer || now - pointer.seen > 220 || Math.hypot(pointer.tx - point.x, pointer.ty - point.y) > .3) pointers[slot] = { ...point, tx: point.x, ty: point.y, seen: now }
            else { pointer.tx = point.x; pointer.ty = point.y; pointer.seen = now }
          }
        } else pointers[slot] = null
        if (fist && stable) {
          const dx = (center.x - hand.startX) * frame.width, dy = (center.y - hand.startY) * frame.height
          const travel = Math.max(18, Math.min(55, frame.width * .045))
          if (Math.abs(dx) >= travel && Math.abs(dx) > Math.abs(dy) * 1.3 && now - hand.lastRoll >= 120) {
            actions.push({ kind: 'roll', handId: slot, x: Math.max(0, Math.min(1, center.x)), y: Math.max(0, Math.min(1, center.y)), direction: Math.sign(dx) })
            hand.startX = center.x; hand.startY = center.y; hand.lastRoll = now
          } else if (Math.abs(dy) > travel || now - hand.lastRoll > 1400) {
            hand.startX = center.x; hand.startY = center.y; hand.lastRoll = now
          }
        }
        if (open && stable && !hand.opened) { actions.push({ kind: 'new-ball', handId: slot }); hand.opened = true }
        hand.x = palm.x; hand.y = palm.y; hand.label = label; hand.seen = now; hands[slot] = hand
      })
      return actions
    },
    sample(now: number, dt: number): SnowPointer[] {
      const output: SnowPointer[] = [], blend = 1 - Math.exp(-Math.min(.05, Math.max(0, dt)) * 28)
      pointers.forEach((p, id) => {
        if (!p || now - p.seen > 220) return
        const px = p.x, py = p.y; p.x += (p.tx - p.x) * blend; p.y += (p.ty - p.y) * blend
        output.push({ id, x: p.x, y: p.y, px, py })
      })
      return output
    },
  }
}
