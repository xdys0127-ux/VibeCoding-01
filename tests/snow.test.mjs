import test from 'node:test'
import assert from 'node:assert/strict'
import { SnowWorld } from '../src/snow-world.ts'
import { SnowFog } from '../src/snow-fog.ts'
import { createSnowGestures, snowMouth } from '../src/snow-gestures.ts'

const frame = { width: 640, height: 480, videoWidth: 640, videoHeight: 480, mirror: false }
function random() { let seed = 123; return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) }
function rectangleMask(x0, y0, x1, y1) { const mask = new Uint8Array(64 * 48); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) mask[y * 64 + x] = 255; return mask }
function aboveFloor(world) { let count = 0; for (let y = 0; y < world.floorRow - 15; y++) for (let x = 0; x < world.cols; x++) count += world.snow[y * world.cols + x]; return count }
function ground(world) { world.groundSnow += (world.cols - 16) * 5 }

test('snow is emitted by a poked cloud, rests on a live human boundary, and falls when support leaves', () => {
  const world = new SnowWorld(640, 480, random()), mask = rectangleMask(16, 24, 36, 48)
  assert.equal(world.flakes.length, 0); assert.equal(world.pokeCloud(1), true); assert.equal(world.pokeCloud(1), false)
  for (let i = 0; i < 420; i++) { if (i % 6 === 0) world.setBodyMask(mask, 64, 48, frame); world.step(1 / 60) }
  assert.ok(world.collisions > 100); assert.ok(aboveFloor(world) > 20)
  assert.ok(world.settled - aboveFloor(world) > 20, 'snow also accumulates on the ground')
  const mass = world.mass
  world.clearBody(); for (let i = 0; i < 300; i++) world.step(1 / 60)
  assert.equal(aboveFloor(world), 0); assert.equal(world.mass, mass); assert.equal(world.flakes.length, 0)
})
test('snow sheds from a stationary body after a few seconds and cannot settle on it again', () => {
  const world = new SnowWorld(640, 480, random()), mask = rectangleMask(16, 24, 36, 48)
  world.pokeCloud(1)
  let maxBodySnow = 0
  for (let i = 0; i < 1500; i++) {
    if (i % 6 === 0) world.setBodyMask(mask, 64, 48, frame)
    world.step(1 / 60); maxBodySnow = Math.max(maxBodySnow, aboveFloor(world))
  }
  assert.ok(maxBodySnow > 20); assert.equal(aboveFloor(world), 0)
  assert.equal(world.flakes.length, 0); assert.equal(world.groundSnow, world.mass)
  assert.ok(world.maskCoverage > .1, 'the person is still present')
})
test('a moving body never lifts compact ground snow, and the floor remains a level continuous layer', () => {
  const world = new SnowWorld(640, 480, random())
  ground(world); const mass = world.mass, level = world.groundAt(0)
  for (let i = 0; i < 180; i++) {
    world.setBodyMask(rectangleMask(i % 30, 10, i % 30 + 20, 48), 64, 48, frame); world.step(1 / 60)
  }
  assert.equal(world.mass, mass); assert.equal(world.groundSnow, mass)
  assert.equal(world.flakes.length, 0); assert.equal(aboveFloor(world), 0)
  for (let x = 0; x <= 640; x += 10) assert.equal(world.groundAt(x), level)
})
test('cloud banks cover the viewport width on mobile, desktop and ultrawide screens', () => {
  for (const width of [390, 640, 1280, 2560]) {
    const world = new SnowWorld(width, 900, random())
    assert.ok(world.clouds.length >= 6)
    for (let t = 0; t < 3; t++) {
      const clouds = world.clouds.slice(0, world.clouds.length / 2)
      assert.ok(clouds[0].x - clouds[0].width * .5 < 0)
      assert.ok(clouds.at(-1).x + clouds.at(-1).width * .5 > width)
      for (let i = 1; i < clouds.length; i++) assert.ok(clouds[i].x - clouds[i].width * .5 < clouds[i - 1].x + clouds[i - 1].width * .5)
      for (let i = 0; i < 200; i++) world.step(.05)
    }
  }
})
test('an expired human mask cannot suspend snow on a person who disappeared', () => {
  const world = new SnowWorld(640, 480, random())
  world.setBodyMask(rectangleMask(20, 16, 40, 48), 64, 48, frame)
  assert.ok(world.maskCoverage > .1)
  for (let i = 0; i < 50; i++) world.step(1 / 60)
  assert.equal(world.maskCoverage, 0); assert.equal(world.body.some(Boolean), false)
})
test('snow on a steep body edge keeps falling instead of sticking to a vertical wall', () => {
  const world = new SnowWorld(640, 480, random()), mask = rectangleMask(32, 5, 64, 48)
  world.flakes.push({ x: 318, y: 170, vx: 90, vy: 70, phase: 0, radius: 2, gravity: 120, terminal: 220 })
  for (let i = 0; i < 60; i++) { if (i % 6 === 0) world.setBodyMask(mask, 64, 48, frame); world.step(1 / 60) }
  assert.ok(world.flakes[0].y > 250)
  assert.equal(aboveFloor(world), 0)
})
test('flakes trapped inside a body silhouette also expire and fall all the way to the ground', () => {
  const world = new SnowWorld(640, 480, random()), mask = rectangleMask(0, 0, 64, 48)
  world.flakes.push({ x: 320, y: 200, vx: 0, vy: 30, phase: 0, radius: 2, gravity: 65, terminal: 90 })
  for (let i = 0; i < 900; i++) {
    if (i % 6 === 0) world.setBodyMask(mask, 64, 48, frame)
    world.step(1 / 60)
    if (world.flakes[0]) assert.ok(world.flakes[0].y >= 200, 'mask overlap cannot lift the flake')
  }
  assert.equal(world.flakes.length, 0); assert.equal(world.snow.some(Boolean), false)
  assert.equal(world.groundSnow, 1); assert.equal(world.mass, 1)
})
test('rolling consumes existing snow, two rolling balls merge, and the third separate poke always breaks the snowman', () => {
  const world = new SnowWorld(640, 480, () => .99)
  assert.equal(world.rollSnow(200), null)
  ground(world); const mass = world.mass
  const first = world.rollSnow(170), second = world.rollSnow(470)
  assert.ok(first && second); assert.ok(first.vx > 0 && second.vx < 0); assert.equal(world.mass, mass)
  for (let i = 0; i < 600; i++) world.step(1 / 60)
  assert.equal(world.balls.length, 0); assert.equal(world.snowmen.length, 1); assert.equal(world.merges, 1); assert.equal(world.mass, mass)
  const man = world.snowmen[0]
  assert.deepEqual(world.pokeSnowman(man.id), { broken: false, touches: 1 })
  assert.equal(world.pokeSnowman(man.id), null, 'holding a finger down is a single poke')
  for (let i = 0; i < 20; i++) world.step(1 / 60)
  assert.deepEqual(world.pokeSnowman(man.id), { broken: false, touches: 2 })
  for (let i = 0; i < 20; i++) world.step(1 / 60)
  assert.deepEqual(world.pokeSnowman(man.id), { broken: true, touches: 3 })
  assert.equal(world.snowmen.length, 0); assert.equal(world.shattered, 1); assert.equal(world.mass, mass)
})
test('the first poke may also break a snowman, with the snow returning as particles', () => {
  const world = new SnowWorld(640, 480, () => .1)
  world.snowmen.push({ id: 1, x: 320, baseY: 470, radius: 30, mass: 64, born: 0, touches: 0, lastPoke: -10 })
  assert.deepEqual(world.pokeSnowman(1), { broken: true, touches: 1 }); assert.equal(world.mass, 64)
})
test('continued fist strokes grow and reverse the same ball; only a fresh session creates another', () => {
  const world = new SnowWorld(640, 480, random())
  ground(world); const mass = world.mass, first = world.rollSnow(160, 240, 1), firstMass = first.mass
  for (const direction of [-1, 1, -1]) assert.equal(world.rollSnow(240, 240, direction, first.id).id, first.id)
  assert.equal(world.balls.length, 1); assert.ok(first.mass > firstMass); assert.ok(first.vx < 0)
  assert.equal(world.mass, mass)
  assert.ok(world.rollSnow(500, 240, -1)); assert.equal(world.balls.length, 2)
  assert.equal(world.mass, mass)
  assert.equal(world.rollSnow(200, 240, 1, -1), null, 'a consumed ball never silently starts a new one')
})
test('breath fog diffuses, a continuous finger stroke clears its path, and remaining fog evaporates', () => {
  const fog = new SnowFog(400, 400); fog.breathe(200, 200, 60, 1)
  const initial = fog.amount, centre = 72 * fog.cols + 72
  assert.ok(fog.density[centre] > .9)
  fog.wipe(100, 200, 300, 200, 14)
  assert.equal(fog.density[centre], 0); assert.ok(fog.amount > initial * .6)
  const before = fog.amount
  for (let i = 0; i < 1200; i++) fog.step(1 / 60)
  assert.ok(fog.amount < before * .15); assert.ok(fog.pixels().length === fog.cols * fog.rows * 4)
})
function hand(y = .5, pose = 'fist', xOffset = 0) {
  const p = Array.from({ length: 21 }, () => ({ x: .5, y: y + .12 }))
  p[0] = { x: .5, y: y + .16 }
  for (const [base, x] of [[5, .45], [9, .5], [13, .54], [17, .58]]) {
    p[base] = { x, y: y + .06 }; p[base + 1] = { x, y }; p[base + 2] = { x, y: y + .04 }; p[base + 3] = { x, y: y + .12 }
  }
  p[4] = { x: .43, y: y + .11 }
  if (pose === 'point') p[8] = { x: .45, y: y - .08 }
  if (pose === 'open') {
    for (const tip of [8, 12, 16, 20]) p[tip] = { x: p[tip].x, y: y - .1 }
    p[4] = { x: .32, y: y + .02 }
  }
  return p.map(point => ({ x: point.x + xOffset, y: point.y }))
}
test('only a stable index pokes, a fist rolls horizontally, and a spread palm starts the next ball', () => {
  const gestures = createSnowGestures()
  assert.deepEqual(gestures.update([hand(.35, 'point')], ['Left'], 0, frame), [])
  assert.equal(gestures.sample(0, 1 / 60).length, 0, 'a transient index does not poke')
  gestures.update([hand(.35, 'point')], ['Left'], 150, frame)
  assert.equal(gestures.sample(150, 1 / 60).length, 1)
  gestures.update([hand(.35)], ['Left'], 200, frame)
  assert.equal(gestures.sample(200, 1 / 60).length, 0)
  assert.deepEqual(gestures.update([hand(.5)], ['Left'], 400, frame), [], 'downward motion is not a roll')
  const rolled = gestures.update([hand(.5, 'fist', .08)], ['Left'], 600, frame)
  assert.equal(rolled.length, 1); assert.equal(rolled[0].kind, 'roll'); assert.equal(rolled[0].direction, 1)
  assert.equal(gestures.update([hand(.5, 'fist', .08)], ['Left'], 800, frame).length, 0, 'a stationary fist does not roll')
  const reversed = gestures.update([hand(.5, 'fist', -.02)], ['Left'], 1000, frame)
  assert.equal(reversed[0].direction, -1); assert.equal(reversed[0].handId, rolled[0].handId)
  gestures.update([hand(.5, 'open')], ['Left'], 1100, frame)
  assert.deepEqual(gestures.update([hand(.5, 'open')], ['Left'], 1250, frame), [{ kind: 'new-ball', handId: 0 }])
  assert.deepEqual(gestures.update([hand(.5, 'open', .1)], ['Left'], 1450, frame), [], 'holding a palm open only resets once')
  assert.equal(gestures.sample(1450, 1 / 60).length, 0)
})
test('gesture jitter and lost tracking do not produce a roll; mirrored motion follows the screen', () => {
  const gestures = createSnowGestures(), mirrored = { ...frame, mirror: true }
  for (let t = 0; t < 1000; t += 50) {
    assert.deepEqual(gestures.update([hand(.5, t % 100 ? 'point' : 'fist', t % 100 ? .01 : -.01)], ['Left'], t, mirrored), [])
    assert.equal(gestures.sample(t, 1 / 60).length, 0)
  }
  gestures.reset(); gestures.update([hand(.5)], ['Left'], 0, mirrored)
  assert.equal(gestures.update([hand(.5, 'fist', .1)], ['Left'], 150, mirrored)[0].direction, -1)
  assert.deepEqual(gestures.update([hand(.5, 'fist', -.2)], ['Left'], 1000, mirrored), [])
})
test('hand identity and new-ball signals survive the detector swapping left/right array order', () => {
  const gestures = createSnowGestures()
  gestures.update([hand(.5, 'fist', -.2), hand(.5, 'open', .2)], ['Left', 'Right'], 0, frame)
  const actions = gestures.update([hand(.5, 'open', .2), hand(.5, 'fist', -.1)], ['Right', 'Left'], 200, frame)
  assert.equal(actions.find(a => a.kind === 'roll').handId, 0)
  assert.equal(actions.find(a => a.kind === 'new-ball').handId, 1)
})
test('mouth opening uses pixel-correct lip proportions and hysteresis', () => {
  const lips = { upper: { x: .5, y: .4 }, lower: { x: .5, y: .47 }, left: { x: .4, y: .43 }, right: { x: .6, y: .43 } }
  assert.equal(snowMouth(lips, frame).open, true)
  lips.lower.y = .44
  assert.equal(snowMouth(lips, frame).open, false)
  assert.equal(snowMouth(lips, frame, true).open, true)
  lips.lower.y = .41
  assert.equal(snowMouth(lips, frame, true).open, false)
  assert.equal(snowMouth(null, frame), null)
})
