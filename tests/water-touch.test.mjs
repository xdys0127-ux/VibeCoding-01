import test from 'node:test'
import assert from 'node:assert/strict'
import { createWaterTipTracker, waterVideoPoint, WATER_TIPS } from '../src/water-touch-tracking.ts'

const frame = { width: 800, height: 600, videoWidth: 640, videoHeight: 480, mirror: true }
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≈ ${b}`)
function hand(x, y = .5) {
  return Array.from({ length: 21 }, (_, index) => ({ x: x + (index % 5 - 2) * .012, y: y + Math.floor(index / 5) * .015 }))
}
test('cover mapping and camera mirroring agree for landscape and portrait', () => {
  const p = waterVideoPoint({ x: .2, y: .3 }, frame)
  near(p.x, .8); near(p.y, .3)
  near(waterVideoPoint({ x: .2, y: .3 }, { ...frame, mirror: false }).x, .2)
  const portrait = { ...frame, width: 300, height: 600 }
  const centre = waterVideoPoint({ x: .5, y: .5 }, portrait)
  near(centre.x, .5); near(centre.y, .5)
  assert.ok(waterVideoPoint({ x: .1, y: .5 }, portrait).x > 1)
})
test('both hands produce exactly all ten fingertip contacts, without palm contacts', () => {
  const tracker = createWaterTipTracker(), a = hand(.25), b = hand(.75)
  assert.equal(tracker.update([a, b], ['Left', 'Right'], 100, frame), 2)
  const contacts = tracker.sample(100, 1 / 60)
  assert.equal(contacts.length, 10)
  assert.equal(new Set(contacts.map(c => c.id)).size, 10)
  for (let i = 0; i < 5; i++) {
    near(contacts[i].x, 1 - a[WATER_TIPS[i]].x)
    near(contacts[i].y, a[WATER_TIPS[i]].y)
    near(contacts[i].px, contacts[i].x)
  }
})
test('result reordering preserves hand identity and never draws a cross-screen wake', () => {
  const tracker = createWaterTipTracker(), a = hand(.25), b = hand(.75)
  tracker.update([a, b], ['Left', 'Right'], 100, frame)
  const before = tracker.sample(100, 1 / 60)
  tracker.update([b, a], ['Right', 'Left'], 150, frame)
  const after = tracker.sample(150, 1 / 60)
  after.forEach((p, i) => { near(p.x, before[i].x); near(p.y, before[i].y); assert.ok(p.force < .01) })
})
test('missing hands fade out, and returning contacts do not connect across the gap', () => {
  const tracker = createWaterTipTracker()
  tracker.update([hand(.25)], ['Left'], 100, frame); tracker.sample(100, 1 / 60)
  tracker.update([], [], 160, frame)
  assert.ok(tracker.sample(300, 1 / 60).every(p => p.opacity < 1))
  assert.equal(tracker.sample(350, 1 / 60).length, 0)
  tracker.update([hand(.8)], ['Left'], 500, frame)
  for (const p of tracker.sample(500, 1 / 60)) { near(p.x, p.px); near(p.y, p.py) }
  tracker.reset(); assert.equal(tracker.sample(501, 1 / 60).length, 0)
})
test('cropped-out or invalid landmarks cannot create phantom touches on the edge', () => {
  const tracker = createWaterTipTracker()
  tracker.update([hand(.08)], ['Left'], 100, { ...frame, width: 300, height: 600 })
  assert.equal(tracker.sample(100, 1 / 60).length, 0)
  const invalid = hand(.5); invalid[8].x = NaN
  assert.equal(tracker.update([invalid], ['Left'], 150, frame), 0)
  assert.equal(tracker.sample(400, 1 / 60).length, 0)
})
