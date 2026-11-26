import test from 'node:test'
import assert from 'node:assert/strict'
import { CRYSTAL_AREA, MEDITATION_GUIDE, STATIONS, nearestStation, canStand, moveInSalon } from '../src/salon-world.ts'
import { SalonRoom } from '../server/salon-room.mjs'

test('the crystal is reachable from every direction in its annular interaction area', () => {
  const radius = (CRYSTAL_AREA.innerRadius + CRYSTAL_AREA.outerRadius) / 2
  for (let i = 0; i < 24; i++) {
    const angle = i / 24 * Math.PI * 2
    const x = CRYSTAL_AREA.x + Math.cos(angle) * radius, z = CRYSTAL_AREA.z + Math.sin(angle) * radius
    assert.equal(nearestStation(x, z)?.id, 'crystal', `direction ${i}`)
    assert.ok(canStand(x, z), `direction ${i} is walkable`)
  }
  assert.equal(nearestStation(CRYSTAL_AREA.x, CRYSTAL_AREA.z), undefined)
  assert.equal(canStand(CRYSTAL_AREA.x, CRYSTAL_AREA.z), false)
  assert.equal(nearestStation(CRYSTAL_AREA.x + CRYSTAL_AREA.outerRadius + .1, CRYSTAL_AREA.z), undefined)
  assert.equal(nearestStation(CRYSTAL_AREA.x, CRYSTAL_AREA.z + CRYSTAL_AREA.innerRadius - .1), undefined)
})

test('server crystal actions work around the whole ring and reject the centre and outside', () => {
  let time = 100000
  const room = new SalonRoom({ random: () => 0, now: () => time })
  const id = room.join('고리 확인'), player = room.players.get(id)
  for (const [dx, dz] of [[1.85, 0], [0, -1.85], [-1.85, 0], [0, 1.85]]) {
    player.x = CRYSTAL_AREA.x + dx; player.z = CRYSTAL_AREA.z + dz; time += 3000; room.act(id)
    assert.deepEqual(room.drainEvents(), [{ id, message: { type: 'result', kind: 'crystal', value: 0 } }])
    assert.equal(player.seat, null)
  }
  for (const dx of [0, CRYSTAL_AREA.outerRadius + .2]) {
    player.x = CRYSTAL_AREA.x + dx; player.z = CRYSTAL_AREA.z; time += 3000; room.act(id)
    assert.equal(room.drainEvents()[0].message.type, 'notice')
  }
})

test('the teacher has a protected spot, eight seats face the teacher, and the cross-room path stays open', () => {
  assert.equal(canStand(MEDITATION_GUIDE.x, MEDITATION_GUIDE.z), false)
  const seats = STATIONS.filter(station => station.kind === 'meditation')
  assert.equal(seats.length, 8)
  assert.ok(seats.every(seat => seat.angle === Math.PI && seat.z > MEDITATION_GUIDE.z && canStand(seat.x, seat.z)))
  let position = { x: 0, z: 0 }
  for (let i = 0; i < 40; i++) position = moveInSalon(position.x, position.z, -1, 0, .05)
  assert.ok(position.x < -5.9, 'the route between the central hall and crystal remains clear')
})
