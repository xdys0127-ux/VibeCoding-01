export type RubberPoint = { x: number; y: number }
export type RubberLandmarks = { points: RubberPoint[]; label: string }
export type RubberPose = { origin: RubberPoint; axis: RubberPoint }
export type RubberFace = {
  outline: RubberPoint[]
  pose: RubberPose
}

const faceOval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
export const distance = (a: RubberPoint, b: RubberPoint) => Math.hypot(a.x - b.x, a.y - b.y)
const midpoint = (a: RubberPoint, b: RubberPoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const valid = (point: RubberPoint | undefined) => !!point && Number.isFinite(point.x) && Number.isFinite(point.y)

export function readRubberFace(points: RubberPoint[] | null, aspect: number): RubberFace | null {
  if (!points || !faceOval.every(index => valid(points[index]))) return null
  const point = (index: number) => ({ x: points[index]!.x * aspect, y: points[index]!.y })
  const a = point(234), b = point(454)
  const [left, right] = a.x < b.x ? [a, b] : [b, a]
  const axis = { x: right.x - left.x, y: right.y - left.y }
  if (Math.hypot(axis.x, axis.y) < .045) return null
  return { outline: faceOval.map(point), pose: { origin: midpoint(left, right), axis } }
}

export function inFace(point: RubberPoint, outline: RubberPoint[]) {
  let inside = false
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i]!, b = outline[j]!
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

export function toFaceSpace(point: RubberPoint, pose: RubberPose): RubberPoint {
  const x = point.x - pose.origin.x, y = point.y - pose.origin.y
  const { x: u, y: v } = pose.axis, norm = u * u + v * v
  return { x: (x * u + y * v) / norm, y: (y * u - x * v) / norm }
}

export function fromFaceSpace(point: RubberPoint, pose: RubberPose): RubberPoint {
  const { x: u, y: v } = pose.axis
  return { x: pose.origin.x + u * point.x - v * point.y, y: pose.origin.y + v * point.x + u * point.y }
}

type Hand = {
  id: number
  label: string
  wrist: RubberPoint
  open: boolean
  pinched: boolean
  seenAt: number
}
type PinchEvent = { type: 'grab' | 'move'; id: number; point: RubberPoint } | { type: 'release'; id: number }

export function createRubberPinch() {
  let previous: Hand[] = [], nextId = 0
  return {
    reset() { previous = [] },
    update(hands: RubberLandmarks[], aspect: number, now: number) {
      const current = hands.flatMap(({ points, label }) => {
        if (![0, 4, 5, 8, 9, 17].every(i => valid(points[i]))) return []
        const point = (i: number) => ({ x: points[i]!.x * aspect, y: points[i]!.y })
        const wrist = point(0), palm = (distance(wrist, point(9)) + distance(point(5), point(17))) / 2
        if (palm < .025) return []
        return [{ label, wrist, palm, point: midpoint(point(4), point(8)), ratio: distance(point(4), point(8)) / palm }]
      })
      const candidates = current.flatMap((hand, index) => previous.flatMap(old => {
        const gap = distance(hand.wrist, old.wrist)
        const sameSide = hand.label === old.label
        if (now - old.seenAt >= 420 || gap > (sameSide ? Math.max(.30, hand.palm * 2.3) : .10)) return []
        return [{ index, old, cost: gap + (sameSide ? 0 : .35) }]
      })).sort((a, b) => a.cost - b.cost)
      const matches = new Map<number, Hand>()
      const matchedIds = new Set<number>()
      for (const { index, old } of candidates) {
        if (matches.has(index) || matchedIds.has(old.id)) continue
        matches.set(index, old)
        matchedIds.add(old.id)
      }

      const events: PinchEvent[] = []
      const tracked = current.map((hand, index): Hand => {
        const old = matches.get(index)
        const id = old?.id ?? ++nextId
        const started = !!old?.open && hand.ratio < .31
        const pinched = started || (!!old?.pinched && hand.ratio < .53)
        if (started) events.push({ type: 'grab', id, point: hand.point })
        else if (pinched) events.push({ type: 'move', id, point: hand.point })
        else if (old?.pinched) events.push({ type: 'release', id })
        return { id, label: hand.label, wrist: hand.wrist, seenAt: now, pinched,
          open: hand.ratio >= .53 || (!!old?.open && hand.ratio >= .31) }
      })
      for (const old of previous) {
        if (matchedIds.has(old.id) || !old.pinched) continue
        if (now - old.seenAt < 160) tracked.push(old)
        else events.push({ type: 'release', id: old.id })
      }
      previous = tracked
      return events
    },
  }
}

export function rubberSpring(start: RubberPoint, seconds: number, reducedMotion: boolean): RubberPoint {
  const time = Math.max(0, seconds)
  const factor = reducedMotion
    ? (1 + 15 * time) * Math.exp(-15 * time)
    : Math.exp(-7.6 * time) * (Math.cos(15 * time) + 7.6 / 15 * Math.sin(15 * time))
  return { x: start.x * factor, y: start.y * factor }
}
