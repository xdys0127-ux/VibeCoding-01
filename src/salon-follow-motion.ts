const TAU = Math.PI * 2
const MAX_SPEED = 1.35
const MAX_ACCELERATION = 3
const MAX_STEP = .07
const INPUT_GRACE = .12
const LOOK_GRACE = 1
const EPSILON = 1e-8

function shortestArc(from: number, to: number, previousTurn: number) {
  const difference = (to % TAU) - (from % TAU)
  let arc = (difference + Math.PI) % TAU
  if (arc < 0) arc += TAU
  arc -= Math.PI
  // Near the antipode, tiny heading noise must not reverse a turn every frame.
  // Keep the previous direction while still targeting the exact orientation.
  if (Math.abs(Math.abs(arc) - Math.PI) < .015) {
    if (previousTurn > 0 && arc < 0) arc += TAU
    else if (previousTurn < 0 && arc > 0) arc -= TAU
  }
  return arc
}

/** A camera yaw with bounded angular speed/acceleration and a stable movement basis. */
export function createFollowMotion(options: { maxSpeed?:number; maxAcceleration?:number } = {}) {
  const speedLimit=options.maxSpeed??MAX_SPEED,accelerationLimit=options.maxAcceleration??MAX_ACCELERATION
  let yaw = 0, velocity = 0, previousTurn = 1, lastHeading = 0
  let movementBasis: number | null = null, moving = false, centeredFor = 0
  let manual = false, looking = false, manualTarget = 0
  let releasedFor = 0, releaseHeading = 0, returnRequested = false

  function startManualView() {
    manual = true; releasedFor = 0
    // Grabbing an already moving camera should brake once and stay there.
    // Targeting its current angle would carry it past that target, then reverse.
    manualTarget = yaw + velocity * Math.abs(velocity) / (2 * accelerationLimit)
  }

  // Integrate a bounded acceleration/coast/brake trajectory. Splitting at the
  // braking point avoids frame-rate-dependent overshoot when approaching a target.
  function advance(target: number, elapsed: number) {
    let remaining = elapsed
    for (let phase = 0; phase < 12 && remaining > EPSILON; phase++) {
      const difference = target - yaw
      if (Math.abs(difference) < EPSILON && Math.abs(velocity) < EPSILON) {
        yaw = target; velocity = 0; break
      }
      const direction = Math.sign(difference) || -Math.sign(velocity)
      const speed = velocity * direction, distance = Math.abs(difference)
      let acceleration: number, duration: number
      if (speed < -EPSILON) {
        // First brake any momentum that points away from the new target.
        acceleration = direction * accelerationLimit
        duration = Math.min(remaining, -speed / accelerationLimit)
      } else if (speed * speed / (2 * accelerationLimit) >= distance - EPSILON && speed > EPSILON) {
        acceleration = -direction * accelerationLimit
        duration = Math.min(remaining, speed / accelerationLimit)
      } else if (speed >= speedLimit - EPSILON) {
        acceleration = 0
        duration = Math.min(remaining, Math.max(EPSILON, (distance - speed * speed / (2 * accelerationLimit)) / speed))
      } else {
        acceleration = direction * accelerationLimit
        const untilBrake = (Math.sqrt(speed * speed / 2 + accelerationLimit * distance) - speed) / accelerationLimit
        const untilFullSpeed = (speedLimit - speed) / accelerationLimit
        duration = Math.min(remaining, Math.max(EPSILON, untilBrake), untilFullSpeed)
      }
      yaw += velocity * duration + acceleration * duration * duration / 2
      velocity += acceleration * duration
      if (Math.abs(velocity) < EPSILON) velocity = 0
      remaining -= duration
    }
  }

  return {
    reset(heading: number) {
      if (!Number.isFinite(heading)) return
      yaw = heading; lastHeading = heading; velocity = 0; previousTurn = 1
      movementBasis = null; moving = false; centeredFor = 0
      manual = false; looking = false; manualTarget = heading
      releasedFor = 0; releaseHeading = heading; returnRequested = false
    },
    update(heading: number, dt: number) {
      if (!Number.isFinite(heading) || !Number.isFinite(dt) || dt <= 0) return yaw
      const elapsed = Math.min(dt, MAX_STEP)
      lastHeading = heading
      if (movementBasis !== null && !moving) {
        centeredFor += elapsed
        if (centeredFor >= INPUT_GRACE) movementBasis = null
      }
      if (manual && !looking) {
        releasedFor += elapsed
        if (moving || Math.abs(shortestArc(releaseHeading, heading, previousTurn)) > .015) returnRequested = true
        if (releasedFor >= LOOK_GRACE && returnRequested) manual = false
      }
      const target = manual ? manualTarget : yaw + shortestArc(yaw, heading, previousTurn)
      const before = yaw
      advance(target, elapsed)
      if (Math.abs(yaw - before) > EPSILON) previousTurn = Math.sign(yaw - before)
      return yaw
    },
    beginLook() {
      if (looking) return
      looking = true; startManualView(); returnRequested = false
    },
    endLook() {
      if (!looking) return
      looking = false; releaseHeading = lastHeading
      releasedFor = 0; returnRequested = moving
    },
    orbit(deltaRadians: number) {
      if (!Number.isFinite(deltaRadians)) return
      if (!manual) {
        startManualView()
        releaseHeading = lastHeading; returnRequested = moving
      }
      const next = manualTarget + deltaRadians
      if (Number.isFinite(next)) manualTarget = next
    },
    movement(sx: number, sz: number, viewYaw = yaw) {
      if (!Number.isFinite(sx) || !Number.isFinite(sz)) return { x: 0, z: 0 }
      moving = Math.hypot(sx, sz) > .0001
      if (!moving) return { x: 0, z: 0 }
      // Near walls the camera uses a safe inward orbit. A fresh gesture starts
      // from that visible direction rather than the obstructed ideal orbit.
      movementBasis ??= Number.isFinite(viewYaw) ? viewYaw : yaw
      centeredFor = 0
      if (manual && !looking) returnRequested = true
      const cosine = Math.cos(movementBasis), sine = Math.sin(movementBasis)
      return { x: -sx * cosine - sz * sine, z: sx * sine - sz * cosine }
    },
    endMovement() {
      movementBasis = null; moving = false; centeredFor = 0
    },
  }
}
