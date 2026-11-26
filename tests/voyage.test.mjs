import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createVoyage, readVoyageStamps, voyageAngle, voyageApproach, voyageBearing, voyageDistance, voyageIslands, voyageLimit } from '../src/voyage-world.ts'
import { createVoyageDepartureGesture, createVoyageGesture, voyageFist } from '../src/voyage-gestures.ts'

test('the helm turns in either direction and the sea has a navigable boundary', () => {
  for (const turn of [-1, 1]) {
    const { ship, step } = createVoyage()
    ship.sailing = true
    for (let i = 0; i < 18; i++) step(1 / 60, turn)
    assert.equal(Math.sign(ship.heading), turn)
    assert.equal(Math.sign(ship.x), turn)
  }
  const { ship, step } = createVoyage()
  ship.heading = Math.PI / 2
  ship.sailing = true
  for (let i = 0; i < 1000; i++) step(1 / 60, 0)
  assert.ok(Math.hypot(ship.x, ship.z) <= voyageLimit + 1e-9)
})

test('a ship can sail to all seven shores and reports an arrival once per approach', () => {
  const { ship, step } = createVoyage()
  const stamps = new Set()
  assert.equal(voyageIslands.length, 7)
  for (const island of voyageIslands) {
    ship.heading = voyageBearing(ship, island)
    ship.rudder = 0
    ship.sailing = true
    let arrived = null
    for (let i = 0; i < 900 && !arrived; i++) arrived = step(1 / 60, 0)
    assert.equal(arrived?.id, island.id)
    stamps.add(arrived.id)
    ship.sailing = false
    for (let i = 0; i < 30; i++) assert.equal(step(1 / 60, 0), null)
    assert.ok(voyageDistance(ship, island) >= island.radius + 2.2 - 1e-9)
  }
  assert.equal(stamps.size, 7)
  assert.deepEqual(readVoyageStamps(JSON.stringify([...stamps, 'unknown', 'coral'])), stamps)
  assert.equal(readVoyageStamps('{broken').size, 0)
  assert.equal(readVoyageStamps('{"lantern":true}').size, 0)
  assert.ok(Math.abs(voyageAngle(7) - (7 - 2 * Math.PI)) < 1e-9)
})

test('first-person docking is triggered by contact and departure clears a head-on collision', () => {
  const voyage = createVoyage(), { ship, step } = voyage
  const island = voyageIslands[0]
  const seconds = 1 / 60
  ship.heading = voyageBearing(ship, island)
  ship.sailing = true
  while (voyageDistance(ship, island) > island.radius + voyageApproach) {
    assert.equal(step(seconds, 0, 'contact'), null)
  }
  let arrived = null
  for (let frame = 0; frame < 120 && !arrived; frame++) arrived = step(seconds, 0, 'contact')
  assert.equal(arrived, island)
  const dockDistance = voyageDistance(ship, island)
  assert.ok(Math.abs(dockDistance - island.radius - 2.2) < 1e-8)
  ship.sailing = false
  ship.speed = 0
  voyage.prepareCoastDeparture()
  ship.sailing = true
  for (let frame = 0; frame < 180; frame++) assert.equal(step(seconds, 0, 'contact'), null)
  assert.ok(voyageDistance(ship, island) > dockDistance + 4)
  assert.ok(ship.speed > 5)

  ship.heading = voyageBearing(ship, island)
  arrived = null
  for (let frame = 0; frame < 240 && !arrived; frame++) arrived = step(seconds, 0, 'contact')
  assert.equal(arrived, island)

  ship.heading = voyageAngle(voyageBearing(ship, island) + Math.PI)
  const outward = ship.heading
  voyage.prepareCoastDeparture()
  step(seconds, 0, 'contact')
  assert.equal(ship.heading, outward, 'no departure assistance needed when the bow faces away from land')
})

test('restart resets the ship, the arrival latch, and the pending departure turn', () => {
  const voyage = createVoyage(), { ship } = voyage
  const island = voyageIslands[0]
  const approach = () => {
    ship.sailing = true
    ship.heading = voyageBearing(ship, island)
    for (let frame = 0; frame < 400; frame++) {
      const arrived = voyage.step(1 / 60, 0, 'contact')
      if (arrived) return arrived
    }
    return null
  }
  assert.equal(approach(), island)
  voyage.prepareCoastDeparture()
  voyage.reset()
  assert.deepEqual(ship, { x: 0, z: 0, heading: 0, speed: 0, rudder: 0, sailing: false })
  assert.equal(approach(), island)
})

function hand(x, y, closed) {
  const points = Array.from({ length: 21 }, () => ({ x, y }))
  points[0] = { x, y: y + .09 }
  for (let j = 0; j < 4; j++) {
    const fx = x + (j - 1) * .013
    points[5 + j * 4] = { x: fx, y }
    points[6 + j * 4] = { x: fx, y: y - .045 }
    points[8 + j * 4] = { x: fx, y: y + (closed ? .02 : -.11) }
  }
  points[4] = { x: x + .08, y: y - .05 }
  return points
}

test('a raised fist is distinguished from an open hand and camera steering resets after losing the grip', () => {
  const tracker = createVoyageGesture()
  const left = hand(.67, .5, true), right = hand(.32, .5, true)
  assert.equal(voyageFist(left, 1.33), true)
  assert.equal(voyageFist(hand(.32, .5, false), 1.33), false)
  assert.equal(tracker.update([left, right], 1.33), 0)
  assert.ok(tracker.update([hand(.32, .63, true), left], 1.33) > .4)
  assert.ok(tracker.update([left, hand(.32, .38, true)], 1.33) < -.4)
  assert.equal(tracker.update([], 1.33), null)
  assert.equal(tracker.update([right], 1.33), 0)
  assert.ok(tracker.update([hand(.18, .50, true)], 1.33) > .9)
  assert.equal(tracker.update([left, right], 1.33), 0)
})

test('a newly spread single palm triggers one departure only after docking', () => {
  const tracker = createVoyageDepartureGesture()
  const open = hand(.64, .48, false), other = hand(.34, .48, false)
  const fist = hand(.64, .48, true)
  const update = (hands, now, docked = true) => tracker.update(hands, 4 / 3, now, docked)
  assert.equal(update([open], 0, false), false)
  assert.equal(update([open], 200, false), false)
  assert.equal(update([open], 400), false, 'a held palm at collision cannot dismiss the arrival')
  assert.equal(update([], 450), false)
  assert.equal(update([open], 500), false)
  assert.equal(update([open], 700), false, 'a brief hand-tracking gap cannot repeat an open pose')
  assert.equal(update([fist], 880), false)
  assert.equal(update([open, other], 1000), false)
  assert.equal(update([open, other], 1200), false)
  const pinch = open.map(point => ({ ...point }))
  pinch[4] = pinch[8]
  assert.equal(update([pinch], 1400), false)
  assert.equal(update([open], 1450), false)
  assert.equal(update([open], 1570), false)
  assert.equal(update([open], 1620), true)
  assert.equal(update([open], 1830), false)
})
