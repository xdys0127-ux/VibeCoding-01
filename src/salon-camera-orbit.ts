const TAU = Math.PI * 2
const CAMERA_X = 8.35
const CAMERA_Z = 6.35
const MIN_RADIUS = 2.3
const PLANNING_RADIUS = 3.8
const CORNER_PLANNING_RADIUS = 4.3
const MAX_RADIUS = 5.2
const TURN_SPEED = 1.35
const EPSILON = 1e-9
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const positiveAngle = (angle: number) => (angle % TAU + TAU) % TAU

type Arc = { start: number; end: number }
export type SalonCameraOrbit = { x: number; z: number; yaw: number; radius: number }

function validArc(x: number, z: number, radius: number): Arc {
  const cuts = [0, TAU]
  // Every change in validity is an intersection of this orbit circle
  // with a rectangle edge. Testing between these exact cuts avoids angle sampling.
  for (const edge of [-CAMERA_X, CAMERA_X]) {
    const sine = (x - edge) / radius
    if (Math.abs(sine) < 1) {
      const angle = Math.asin(sine)
      cuts.push(positiveAngle(angle), positiveAngle(Math.PI - angle))
    }
  }
  for (const edge of [-CAMERA_Z, CAMERA_Z]) {
    const cosine = (z - edge) / radius
    if (Math.abs(cosine) < 1) {
      const angle = Math.acos(cosine)
      cuts.push(angle, TAU - angle)
    }
  }
  cuts.sort((a, b) => a - b)
  const arcs: Arc[] = []
  for (let index = 0; index < cuts.length - 1; index++) {
    const start = cuts[index]!, end = cuts[index + 1]!
    if (end - start < EPSILON) continue
    const middle = (start + end) / 2
    const cx = x - Math.sin(middle) * radius, cz = z - Math.cos(middle) * radius
    if (Math.abs(cx) > CAMERA_X + EPSILON || Math.abs(cz) > CAMERA_Z + EPSILON) continue
    const previous = arcs.at(-1)
    if (previous && Math.abs(previous.end - start) < EPSILON) previous.end = end
    else arcs.push({ start, end })
  }
  const first = arcs[0], last = arcs.at(-1)
  if (arcs.length > 1 && first && last && first.start < EPSILON && TAU - last.end < EPSILON) {
    last.end = first.end + TAU
    arcs.shift()
  }
  // Near an inset corner a tiny isolated outward-facing pocket can exist.
  // The largest connected arc always leads through the open room, not that pocket.
  return arcs.reduce((best, arc) => arc.end - arc.start > best.end - best.start ? arc : best)
}

function shortestArc(from: number, to: number) {
  const raw = (to % TAU) - (from % TAU)
  const arc = positiveAngle(raw + Math.PI) - Math.PI
  return Math.abs(Math.abs(arc) - Math.PI) < EPSILON ? Math.PI * (Math.sign(to - from) || 1) : arc
}

function projectArc(arc: Arc, previous: number, desired: number) {
  if (arc.end - arc.start >= TAU - EPSILON) return { origin: previous, goal: previous + shortestArc(previous, desired) }
  const centre = (arc.start + arc.end) / 2
  const shift = Math.round((previous - centre) / TAU) * TAU
  const low = arc.start + shift, high = arc.end + shift, middle = centre + shift
  const difference = shortestArc(middle, desired)
  // At a diagonal corner the forbidden outward view is exactly opposite the
  // inward arc's centre. Floating-point noise must not alternate its two ends.
  const goal = Math.abs(Math.abs(difference) - Math.PI) < .015
    ? (Math.abs(previous - low) <= Math.abs(previous - high) ? low : high)
    : clamp(middle + difference, low, high)
  return { origin: clamp(previous, low, high), goal }
}

/** Projects and moves the camera along one valid room-facing orbit arc. */
export function solveSalonCameraOrbit(
  targetX: number, targetZ: number, desiredYaw: number, previousYaw: number, dt: number, initialize = false,
): SalonCameraOrbit {
  const x = clamp(Number.isFinite(targetX) ? targetX : 0, -8.7, 8.7)
  const z = clamp(Number.isFinite(targetZ) ? targetZ : 0, -6.7, 6.7)
  const previous = Number.isFinite(previousYaw) ? previousYaw : 0
  const desired = Number.isFinite(desiredYaw) ? desiredYaw : previous
  const elapsed = Number.isFinite(dt) ? clamp(dt, 0, .07) : 0
  // Begin steering well before the minimum-distance circle reaches a wall.
  // Only the hard arc may immediately move an invalid previous camera angle.
  // Two approaching walls need more lead time than one: at walking speed the
  // corner's valid arc narrows faster than a 3.8m warning alone can accommodate.
  const nearCorner = CAMERA_X - Math.abs(x) < CORNER_PLANNING_RADIUS && CAMERA_Z - Math.abs(z) < CORNER_PLANNING_RADIUS
  const planningRadius = nearCorner ? CORNER_PLANNING_RADIUS : PLANNING_RADIUS
  const planned = projectArc(validArc(x, z, planningRadius), previous, desired).goal
  const { origin, goal } = projectArc(validArc(x, z, MIN_RADIUS), previous, planned)
  const yaw = initialize ? goal : origin + clamp(goal - origin, -TURN_SPEED * elapsed, TURN_SPEED * elapsed)
  const dx = -Math.sin(yaw), dz = -Math.cos(yaw)
  let radius = MAX_RADIUS
  if (Math.abs(dx) > EPSILON) radius = Math.min(radius, ((dx > 0 ? CAMERA_X : -CAMERA_X) - x) / dx)
  if (Math.abs(dz) > EPSILON) radius = Math.min(radius, ((dz > 0 ? CAMERA_Z : -CAMERA_Z) - z) / dz)
  radius = Math.max(MIN_RADIUS, radius)
  return { x: x + dx * radius, z: z + dz * radius, yaw, radius }
}
