import test from 'node:test'
import assert from 'node:assert/strict'
import { createFollowMotion } from '../src/salon-follow-motion.ts'

const close = (actual, expected, tolerance = 1e-7) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be close to ${expected}`)
const vectorClose = (actual, expected) => { close(actual.x, expected.x); close(actual.z, expected.z) }
function advance(motion, heading, seconds, fps = 60) {
  let yaw
  for (let i = 0; i < Math.round(seconds * fps); i++) yaw = motion.update(heading, 1 / fps)
  return yaw
}

for (const fps of [30, 60]) {
  test(`${fps}fps: a quarter turn converges without overshoot, excessive speed or acceleration`, () => {
    const motion = createFollowMotion(), dt = 1 / fps, target = Math.PI / 2
    motion.reset(0)
    let yaw = 0, previousSpeed = 0
    for (let frame = 0; frame < fps * 4; frame++) {
      const next = motion.update(target, dt), speed = (next - yaw) / dt
      assert.ok(next >= yaw - 1e-8 && next <= target + 1e-8)
      assert.ok(Math.abs(speed) <= 1.35 + 1e-8)
      assert.ok(Math.abs(speed - previousSpeed) <= 3 * dt + 1e-7)
      yaw = next; previousSpeed = speed
    }
    close(yaw, target)
    close(previousSpeed, 0)
  })
}

test('30 and 60fps follow the same angular trajectory at matched times', () => {
  const slow = createFollowMotion(), fast = createFollowMotion()
  slow.reset(.3); fast.reset(.3)
  for (let i = 0; i < 90; i++) {
    const a = slow.update(1.8, 1 / 30)
    fast.update(1.8, 1 / 60)
    close(a, fast.update(1.8, 1 / 60), 1e-6)
  }
})

test('crossing ±π uses the short arc in both directions', () => {
  const positive = createFollowMotion(), negative = createFollowMotion()
  positive.reset(Math.PI - .1); negative.reset(-Math.PI + .1)
  let a = Math.PI - .1, b = -Math.PI + .1
  for (let i = 0; i < 120; i++) {
    const nextA = positive.update(-Math.PI + .1, 1 / 60), nextB = negative.update(Math.PI - .1, 1 / 60)
    assert.ok(nextA >= a - 1e-8); assert.ok(nextB <= b + 1e-8)
    a = nextA; b = nextB
  }
  close(a, Math.PI + .1); close(b, -Math.PI - .1)
})

test('equivalent 180-degree targets never reverse the turn, and retain the previous direction at a tie', () => {
  const motion = createFollowMotion()
  motion.reset(0)
  let yaw = 0
  for (let i = 0; i < 240; i++) {
    const next = motion.update(i % 2 ? -Math.PI : Math.PI, 1 / 60)
    assert.ok(next >= yaw - 1e-8); assert.ok(next <= Math.PI + 1e-8)
    yaw = next
  }
  close(yaw, Math.PI)
  motion.reset(0); close(advance(motion, -.2, 2), -.2)
  yaw = -.2
  for (let i = 0; i < 240; i++) {
    const next = motion.update(Math.PI - .2, 1 / 60)
    assert.ok(next <= yaw + 1e-8)
    yaw = next
  }
  close(yaw, -.2 - Math.PI)
})

test('120fps antipodal heading noise retains the turn until safely outside the ambiguous corridor', () => {
  for (const noise of [.001, .005]) {
    for (const direction of [-1, 1]) {
      const motion = createFollowMotion(), startingHeading = direction * .2
      motion.reset(0); advance(motion, startingHeading, 2, 120)
      let yaw = startingHeading
      for (let frame = 0; frame < 120; frame++) {
        const target = startingHeading + Math.PI + (frame % 2 ? noise : -noise)
        const next = motion.update(target, 1 / 120)
        assert.ok((next - yaw) * direction >= -1e-8, 'small opposite-side noise cannot flip the ongoing turn')
        yaw = next
      }
      close(advance(motion, startingHeading + Math.PI, 4, 120), startingHeading + direction * Math.PI)
    }
  }
})

test('holding ArrowRight keeps a fixed world direction throughout automatic camera following', () => {
  const motion = createFollowMotion()
  motion.reset(0)
  let yaw = 0
  for (let i = 0; i < 240; i++) {
    const direction = motion.movement(1, 0)
    vectorClose(direction, { x: -1, z: 0 })
    yaw = motion.update(Math.atan2(direction.x, direction.z), 1 / 60)
  }
  close(yaw, -Math.PI / 2)
  // Changing direction without releasing still uses the original gesture basis.
  vectorClose(motion.movement(0, -1), { x: 0, z: 1 })
  motion.endMovement()
  vectorClose(motion.movement(1, 0), { x: 0, z: -1 })
})

test('a brief joystick centre retains its basis, while a settled centre and explicit release reset it', () => {
  const motion = createFollowMotion()
  motion.reset(0); motion.movement(1, 0)
  close(advance(motion, Math.PI / 2, 2), Math.PI / 2)
  motion.movement(0, 0); motion.update(Math.PI / 2, .05)
  vectorClose(motion.movement(1, 0), { x: -1, z: 0 })
  motion.movement(0, 0); motion.update(Math.PI / 2, .07); motion.update(Math.PI / 2, .06)
  vectorClose(motion.movement(1, 0), { x: 0, z: 1 })
  motion.endMovement(); motion.reset(-.4)
  vectorClose(motion.movement(0, -1), { x: Math.sin(-.4), z: Math.cos(-.4) })
})

test('manual drag is smooth, repeated beginLook is harmless, and idle release retains the view', () => {
  const motion = createFollowMotion()
  motion.reset(0); motion.beginLook(); motion.orbit(.7)
  close(motion.update(0, 0), 0, 0)
  motion.beginLook(); motion.orbit(.7)
  const first = motion.update(-1, 1 / 60)
  assert.ok(first > 0 && first < .01, 'orbit changes the target, not the rendered yaw')
  close(advance(motion, -1, 3), 1.4)
  motion.endLook()
  close(advance(motion, -1, 5), 1.4, 1e-6)
  // A subsequent heading change can resume automatic following while standing.
  close(advance(motion, -.4, 3), -.4, 1e-6)
})

test('grabbing an ongoing auto turn brakes once without reversing, including direct orbit activation', () => {
  for (const activation of ['beginLook', 'orbit']) {
    for (const direction of [-1, 1]) {
      const motion = createFollowMotion(), heading = direction * 2.8, dt = 1 / 60
      motion.reset(0)
      let yaw = advance(motion, heading, 1), previousSpeed = direction * 1.35
      const grabYaw = yaw, stoppingYaw = grabYaw + direction * 1.35 ** 2 / (2 * 3)
      if (activation === 'beginLook') motion.beginLook()
      else motion.orbit(0)
      for (let frame = 0; frame < 120; frame++) {
        const next = motion.update(heading, dt), speed = (next - yaw) / dt
        assert.ok((next - yaw) * direction >= -1e-8, 'taking control cannot produce a reverse swing')
        assert.ok((next - stoppingYaw) * direction <= 1e-8, 'braking cannot pass its stopping target')
        assert.ok(Math.abs(speed - previousSpeed) <= 3 * dt + 1e-7)
        yaw = next; previousSpeed = speed
      }
      close(yaw, stoppingYaw)
      close(previousSpeed, 0)
      motion.endLook()
      close(advance(motion, heading, 3), stoppingYaw)
    }
  }
})

test('moving after a drag respects the release grace, then returns behind the character', () => {
  const motion = createFollowMotion()
  motion.reset(0); motion.beginLook(); motion.orbit(Math.PI / 2)
  close(advance(motion, 0, 2), Math.PI / 2)
  motion.movement(0, -1)
  motion.endLook()
  close(advance(motion, 0, .9), Math.PI / 2)
  assert.ok(advance(motion, 0, .2) < Math.PI / 2)
  close(advance(motion, 0, 2), 0)
})

test('held dragging blocks auto-follow even during movement; moving later restores follow immediately after grace', () => {
  const motion = createFollowMotion()
  motion.reset(0); motion.beginLook(); motion.orbit(.8); motion.movement(1, 0)
  close(advance(motion, -Math.PI / 2, 4), .8)
  motion.endMovement(); motion.endLook()
  close(advance(motion, -Math.PI / 2, 2), .8)
  motion.movement(0, -1)
  assert.ok(motion.update(-Math.PI / 2, 1 / 60) < .8)
  close(advance(motion, -Math.PI / 2, 3), -Math.PI / 2)
})

test('invalid inputs are ignored, reset clears manual and movement state, and large dt is capped', () => {
  const motion = createFollowMotion(), capped = createFollowMotion()
  motion.reset(.2); capped.reset(.2)
  motion.reset(NaN); motion.orbit(Infinity)
  vectorClose(motion.movement(NaN, 1), { x: 0, z: 0 })
  close(motion.update(Infinity, .1), .2)
  close(motion.update(1, NaN), .2); close(motion.update(1, -1), .2)
  close(motion.update(1, 5), capped.update(1, .07))
  motion.beginLook(); motion.orbit(1); motion.movement(1, 0)
  motion.reset(-.6)
  close(advance(motion, .4, 3), .4)
  vectorClose(motion.movement(0, -1), { x: Math.sin(.4), z: Math.cos(.4) })
})

test('a new gesture follows the visible wall-safe camera and keeps that basis while it turns', () => {
  const motion = createFollowMotion()
  motion.reset(0)
  vectorClose(motion.movement(0, -1, Math.PI / 2), { x: 1, z: 0 })
  advance(motion, Math.PI, 2)
  vectorClose(motion.movement(0, -1, Math.PI), { x: 1, z: 0 })
  motion.endMovement()
  vectorClose(motion.movement(0, -1, Math.PI), { x: 0, z: -1 })
})
