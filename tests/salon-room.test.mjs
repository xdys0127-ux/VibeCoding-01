import test from 'node:test'
import assert from 'node:assert/strict'
import { SalonRoom } from '../server/salon-room.mjs'
import { STATIONS, moveInSalon, canStand } from '../src/salon-world.ts'
import { CONSTELLATIONS, constellationSteps } from '../src/constellations.ts'
function setup() {
  let time = 100000
  const room = new SalonRoom({ random: () => 0, now: () => time })
  return { room, advance(ms) { time += ms; room.tick(.05) }, sit(id, seatId) { const seat = STATIONS.find(s => s.id === seatId); Object.assign(room.players.get(id), { x: seat.x, z: seat.z }); room.act(id) } }
}
test('nicknames are validated and all active outfits are unique, up to 32 guests', () => {
  const { room } = setup()
  assert.throws(() => room.join('  ')); assert.throws(() => room.join({}))
  const first = room.join(' <달빛>\n '); assert.equal(room.players.get(first).nickname, '달빛')
  for (let i = 1; i < 32; i++) room.join(`별${i}`)
  const outfits = room.snapshot().players.map(p => `${p.avatar.color}/${p.avatar.outfit}/${p.avatar.hat}`)
  assert.equal(new Set(outfits).size, 32); assert.throws(() => room.join('가득'))
  assert.ok(room.snapshot().players.every(p => !('input' in p)))
  assert.ok(room.snapshot().players.every(p => canStand(p.x, p.z) && p.z >= 1.7 && p.z <= 2.34), 'all entrance slots are in the clear central hall')
})
test('movement is speed-limited, bounded and collides with furniture; stale inputs stop', () => {
  const { room, advance } = setup(), id = room.join('걷기'), p = room.players.get(id), x = p.x, z = p.z
  room.move(id, 9999, 9999); room.tick(.05)
  assert.ok(Math.hypot(p.x - x, p.z - z) <= .150001)
  const old = { x: p.x, z: p.z }; room.move(id, NaN, Infinity); advance(500)
  assert.deepEqual({ x: p.x, z: p.z }, old)
  let position = { x: 0, z: 0 }
  for (let i = 0; i < 500; i++) position = moveInSalon(position.x, position.z, 1, 0, .05)
  assert.equal(position.x, 8.7)
  assert.equal(canStand(3.2, -3.95), false)
  const blocked = moveInSalon(3.2, -2.9, 0, -1, .1); assert.equal(blocked.z, -2.9)
})
test('tarot requires a nearby free chair, then a separate action; draws use the existing deck', () => {
  const { room, advance, sit } = setup(), a = room.join('첫째'), b = room.join('둘째')
  room.act(a); assert.equal(room.players.get(a).seat, null); assert.equal(room.drainEvents()[0].message.type, 'notice')
  advance(400); sit(a, 'tarot-0'); sit(b, 'tarot-0')
  assert.equal(room.players.get(a).seat, 'tarot-0'); assert.equal(room.players.get(b).seat, null)
  assert.equal(room.players.get(a).effect, null, 'sitting is not drawing')
  room.drainEvents(); advance(400); room.act(a)
  const result = room.drainEvents()[0]; assert.equal(result.id, a); assert.equal(result.message.kind, 'tarot'); assert.ok(result.message.value >= 1 && result.message.value <= 64)
  advance(400); room.act(a); assert.equal(room.drainEvents().length, 0, 'rapid draws are throttled')
  room.move(a, 1, 0); assert.equal(room.players.get(a).seat, null)
  advance(400); sit(b, 'tarot-0'); assert.equal(room.players.get(b).seat, 'tarot-0')
})
test('crystal chooses one of the nine original fireworks characters, only nearby', () => {
  const { room, advance, sit } = setup(), id = room.join('구슬')
  sit(id, 'crystal'); const result = room.drainEvents()[0].message
  assert.equal(result.kind, 'crystal'); assert.equal(result.value, 0); assert.equal(room.players.get(id).seat, null)
  advance(11000); assert.equal(room.players.get(id).effect, null)
})
test('eight guests can meditate simultaneously; seats release on disconnect', () => {
  const { room, sit } = setup(), ids = []
  for (let i = 0; i < 8; i++) { const id = room.join(`쉼${i}`); ids.push(id); sit(id, `meditation-${i}`) }
  assert.equal(room.snapshot().players.filter(p => p.pose === 'meditate').length, 8)
  const ninth = room.join('다음손님'); sit(ninth, 'meditation-0'); assert.equal(room.players.get(ninth).seat, null)
  room.leave(ids[0]); room.players.get(ninth).actionAt = -Infinity; sit(ninth, 'meditation-0'); assert.equal(room.players.get(ninth).pose, 'meditate')
})
test('one guest opens and resumes an individual constellation immediately on sitting', () => {
  const { room, advance, sit } = setup(), id = room.join('별 그리기')
  assert.equal('stars' in room.snapshot(), false)
  sit(id, 'stars-2')
  assert.deepEqual(room.drainEvents(), [{ id, message: { type: 'constellation-open', value: 0, step: 0 } }])
  const steps = constellationSteps(0)
  room.drawConstellationStep(id, 0, 0, steps[0].star)
  assert.deepEqual(room.drainEvents(), [{ id, message: { type: 'constellation-progress', value: 0, step: 1 } }])
  advance(400); room.act(id)
  assert.deepEqual(room.drainEvents(), [{ id, message: { type: 'constellation-open', value: 0, step: 1 } }])
  assert.equal(room.players.size, 1)
  assert.ok(room.snapshot().players.every(p => !('drawing' in p)))
})

test('all twelve constellations require every ordered point and reward completion once', () => {
  const { room, advance, sit } = setup(), id = room.join('열두 별')
  assert.equal(CONSTELLATIONS.length, 12)
  sit(id, 'stars-0'); room.drainEvents()
  for (let value = 0; value < CONSTELLATIONS.length; value++) {
    room.selectConstellation(id, value)
    assert.deepEqual(room.drainEvents()[0].message, { type: 'constellation-open', value, step: 0 })
    const steps = constellationSteps(value)
    assert.ok(steps.length > 1)
    for (let step = 0; step < steps.length; step++) {
      room.drawConstellationStep(id, value, step, steps[step].star)
      const [event] = room.drainEvents()
      assert.equal(event.id, id); assert.equal(event.message.step, step + 1)
      assert.equal(event.message.complete === true, step === steps.length - 1)
    }
    const expectedUntil = room.now() + 60000
    assert.deepEqual(room.players.get(id).effect, { kind: 'constellation', value, until: expectedUntil })
    advance(1000)
    room.drawConstellationStep(id, value, steps.length - 1, steps.at(-1).star)
    room.drawConstellationStep(id, value, steps.length, steps.at(-1).star)
    assert.equal(room.drainEvents().length, 0)
    assert.equal(room.players.get(id).effect.until, expectedUntil, 'replayed final points cannot extend the display')
  }
  advance(60000); assert.equal(room.players.get(id).effect, null)
})

test('invalid selections, wrong order and replayed points cannot change drawing progress', () => {
  const { room, sit } = setup(), id = room.join('순서 확인')
  room.selectConstellation(id, 1); room.drawConstellationStep(id, 0, 0, 0)
  assert.equal(room.players.get(id).drawing, null, 'a drawing seat is required')
  sit(id, 'stars-0'); room.drainEvents()
  for (const value of [-1, 12, 1.5, '0', null, Infinity]) room.selectConstellation(id, value)
  const steps = constellationSteps(0), wrongStar = (steps[0].star + 1) % CONSTELLATIONS[0].stars.length
  room.drawConstellationStep(id, 0, 1, steps[1].star)
  room.drawConstellationStep(id, 0, 0, wrongStar)
  room.drawConstellationStep(id, 1, 0, steps[0].star)
  room.drawConstellationStep(id, 0, '0', steps[0].star)
  room.drawConstellationStep(id, 0, 0, String(steps[0].star))
  assert.deepEqual(room.players.get(id).drawing, { value: 0, step: 0 }); assert.equal(room.drainEvents().length, 0)
  room.drawConstellationStep(id, 0, 0, steps[0].star); room.drainEvents()
  room.drawConstellationStep(id, 0, 0, steps[0].star)
  assert.equal(room.players.get(id).drawing.step, 1); assert.equal(room.drainEvents().length, 0)
  room.selectConstellation(id, 0)
  assert.deepEqual(room.players.get(id).drawing, { value: 0, step: 0 }, 'selecting the same sign intentionally restarts it')
})

test('two guests select and draw independently; leaving resets only that guest', () => {
  const { room, advance, sit } = setup(), a = room.join('양자리'), b = room.join('황소자리')
  sit(a, 'stars-0'); sit(b, 'stars-1'); room.drainEvents()
  room.selectConstellation(a, 0); room.selectConstellation(b, 1); room.drainEvents()
  room.drawConstellationStep(a, 0, 0, constellationSteps(0)[0].star)
  assert.deepEqual(room.drainEvents().map(e => e.id), [a])
  room.drawConstellationStep(b, 1, 0, constellationSteps(1)[0].star)
  assert.deepEqual(room.drainEvents().map(e => e.id), [b])
  assert.deepEqual(room.players.get(a).drawing, { value: 0, step: 1 })
  assert.deepEqual(room.players.get(b).drawing, { value: 1, step: 1 })
  room.stand(a); assert.equal(room.players.get(a).drawing, null)
  assert.deepEqual(room.players.get(b).drawing, { value: 1, step: 1 })
  room.drawConstellationStep(a, 0, 1, constellationSteps(0)[1].star); assert.equal(room.drainEvents().length, 0)
  advance(400); sit(a, 'stars-3')
  assert.deepEqual(room.drainEvents()[0].message, { type: 'constellation-open', value: 0, step: 0 })
  room.leave(a); assert.equal(room.players.has(a), false)
  assert.deepEqual(room.players.get(b).drawing, { value: 1, step: 1 })
  room.move(b, 1, 0); assert.equal(room.players.get(b).drawing, null)
})
