import test from 'node:test'
import assert from 'node:assert/strict'
import { solveSalonCameraOrbit } from '../src/salon-camera-orbit.ts'

const TAU = Math.PI * 2, EPSILON = 1e-7
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < EPSILON, `${actual} should equal ${expected}`)
function valid(result, targetX, targetZ) {
  assert.ok(Number.isFinite(result.x) && Number.isFinite(result.z) && Number.isFinite(result.yaw))
  assert.ok(Math.abs(result.x) <= 8.35 + EPSILON, `camera x=${result.x} is inside the room`)
  assert.ok(Math.abs(result.z) <= 6.35 + EPSILON, `camera z=${result.z} is inside the room`)
  const distance = Math.hypot(result.x - targetX, result.z - targetZ)
  assert.ok(distance >= 2.3 - EPSILON && distance <= 5.2 + EPSILON, `horizontal distance=${distance} stays safe`)
  close(distance, result.radius)
  close(result.x, targetX - Math.sin(result.yaw) * result.radius)
  close(result.z, targetZ - Math.cos(result.yaw) * result.radius)
}

test('the middle of the room allows every orbit direction at full radius', () => {
  for (let index = 0; index < 72; index++) {
    const yaw = index / 72 * TAU
    const result = solveSalonCameraOrbit(0, 0, yaw, yaw, 1 / 60)
    valid(result, 0, 0); close(result.yaw, yaw); close(result.radius, 5.2)
  }
})

test('all edges and corners project into a valid orbit without collapsing onto the target', () => {
  for (const x of [-8.7, -8.35, -8, -7, -6.5, 0, 6.5, 7, 8, 8.35, 8.7]) {
    for (const z of [-6.7, -6.35, -6, -5, -4.5, 0, 4.5, 5, 6, 6.35, 6.7]) {
      for (let index = 0; index < 36; index++) {
        const yaw = index / 36 * TAU
        valid(solveSalonCameraOrbit(x, z, yaw, yaw, 1 / 60), x, z)
      }
    }
  }
})

test('near a wall the camera travels through the long inward arc instead of crossing the forbidden short route', () => {
  const targetX = 7, edge = Math.asin((8.35 - targetX) / 3.8)
  let yaw = -edge
  const goal = Math.PI + edge
  let furthestInside = Infinity
  for (let index = 0; index < 240; index++) {
    const result = solveSalonCameraOrbit(targetX, 0, goal, yaw, 1 / 60)
    valid(result, targetX, 0)
    assert.ok(result.yaw >= yaw - EPSILON, 'the valid arc proceeds inward, not through the wall')
    assert.ok(result.yaw - yaw <= 1.35 / 60 + EPSILON)
    furthestInside = Math.min(furthestInside, result.x)
    yaw = result.yaw
  }
  close(yaw, goal)
  assert.ok(furthestInside < 2, 'the transition passes through the open room')
})

test('turns at all four corners stay within the speed limit after initial projection', () => {
  for (const x of [-8.7, 8.7]) {
    for (const z of [-6.7, 6.7]) {
      let yaw = solveSalonCameraOrbit(x, z, 0, 0, 0).yaw
      for (let index = 0; index < 240; index++) {
        const desired = Math.sin(index / 17) * Math.PI
        const result = solveSalonCameraOrbit(x, z, desired, yaw, 1 / 60)
        valid(result, x, z)
        assert.ok(Math.abs(result.yaw - yaw) <= 1.35 / 60 + EPSILON)
        yaw = result.yaw
      }
    }
  }
})

test('±π and whole-turn equivalents preserve a continuous yaw at the centre and a wall', () => {
  for (const [x, z] of [[0, 0], [0, -6.7]]) {
    let yaw = TAU * 3 + Math.PI - .2
    for (let index = 0; index < 120; index++) {
      const result = solveSalonCameraOrbit(x, z, -Math.PI + .2, yaw, 1 / 60)
      valid(result, x, z)
      assert.ok(result.yaw >= yaw - EPSILON)
      assert.ok(result.yaw - yaw <= 1.35 / 60 + EPSILON)
      yaw = result.yaw
    }
    close(yaw, TAU * 3 + Math.PI + .2)
  }
  const result = solveSalonCameraOrbit(0, 6.7, .4, TAU * 4 - .4, .07)
  close(result.yaw, TAU * 4 - .4 + 1.35 * .07)
  valid(result, 0, 6.7)
})

test('moving targets immediately project old yaw to the new valid arc and retain the minimum radius', () => {
  let yaw = 0
  for (let index = 0; index <= 120; index++) {
    const progress = index / 120, x = progress * 8.7, z = progress * 6.7
    const result = solveSalonCameraOrbit(x, z, -Math.PI / 2, yaw, 1 / 60)
    valid(result, x, z)
    yaw = result.yaw
  }
})

test('idle and oversized time steps cannot rotate unexpectedly', () => {
  close(solveSalonCameraOrbit(0, 0, 1, 0, 0).yaw, 0)
  close(solveSalonCameraOrbit(0, 0, 1, 0, -1).yaw, 0)
  close(solveSalonCameraOrbit(0, 0, 1, 0, 10).yaw, 1.35 * .07)
  close(solveSalonCameraOrbit(0, 0, NaN, .4, .07).yaw, .4)
  close(solveSalonCameraOrbit(0, 0, 1, 0, 0, true).yaw, 1)
  const initial = solveSalonCameraOrbit(8.7, 6.7, -Math.PI / 2, -Math.PI / 2, 0, true)
  valid(initial, 8.7, 6.7)
})

for (const fps of [30, 60]) test(`${fps}fps planning prevents wall and corner snaps while walking at three metres per second`, () => {
  const dt = 1 / fps, speed = 3, paths = []
  for (const sign of [-1, 1]) {
    paths.push({ from: [sign * 3.5, 0], to: [sign * 8.7, 0], yaw: -sign * Math.PI / 2 })
    paths.push({ from: [0, sign * 1.5], to: [0, sign * 6.7], yaw: sign > 0 ? Math.PI : 0 })
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    paths.push({ from: [sx * 3.5, sz * 1.5], to: [sx * 8.7, sz * 6.7], yaw: Math.atan2(-sx, -sz) })
  }
  for (const path of paths) {
    const [startX, startZ] = path.from, dx = path.to[0] - startX, dz = path.to[1] - startZ
    const length = Math.hypot(dx, dz), steps = Math.ceil(length / (speed * dt))
    let yaw = solveSalonCameraOrbit(startX, startZ, path.yaw, path.yaw, 0, true).yaw
    for (let index = 1; index <= steps; index++) {
      const fraction = Math.min(1, index * speed * dt / length), x = startX + dx * fraction, z = startZ + dz * fraction
      const result = solveSalonCameraOrbit(x, z, path.yaw, yaw, dt)
      valid(result, x, z)
      assert.ok(Math.abs(result.yaw - yaw) <= 1.35 * dt + EPSILON, `3m/s approach snapped at (${x}, ${z}): ${result.yaw - yaw}`)
      yaw = result.yaw
    }
  }
})
