import test from 'node:test'
import assert from 'node:assert/strict'
import { ClawGame, BED_Y, REST_Y } from '../src/claw-game.ts'

function finish(game, visit = () => {}) {
  const phases = new Set([game.phase])
  for (let frame = 0; game.busy && frame < 1800; frame++) {
    visit(game)
    game.update(1 / 60)
    phases.add(game.phase)
  }
  assert.equal(game.phase, 'ready', 'the automatic cycle must always finish')
  return [...phases]
}

test('nine independent dolls, with all three characters represented', () => {
  const game = new ClawGame(() => .5)
  assert.equal(new Set(game.plushes).size, 9)
  assert.equal(new Set(game.plushes.map(p => p.id)).size, 9)
  for (const kind of ['chiikawa', 'usagi', 'hachiware']) assert.equal(game.plushes.filter(p => p.kind === kind).length, 3)
})

test('all four directions and bounds work; diagonals keep the same speed', () => {
  const game = new ClawGame(() => .5), start = { ...game.claw }
  game.move(1, 0, .2); assert.ok(game.claw.x > start.x)
  game.move(-1, 0, .2); assert.ok(Math.abs(game.claw.x - start.x) < 1e-9)
  game.move(0, 1, .2); assert.ok(game.claw.z > start.z)
  game.move(0, -1, .2); assert.ok(Math.abs(game.claw.z - start.z) < 1e-9)
  game.move(1, 1, .2); assert.ok(Math.abs(Math.hypot(game.claw.x - start.x, game.claw.z - start.z) - .3) < 1e-9)
  game.move(1, 1, 100); assert.deepEqual([game.claw.x, game.claw.z], [1.5, 1.05])
  game.move(-1, -1, 100); assert.deepEqual([game.claw.x, game.claw.z], [-1.5, -1.05])
})

test('stable catch lifts, travels, opens, physically exits, then unlocks controls', () => {
  const game = new ClawGame(() => .1)
  assert.equal(game.drop(), true)
  let carried = false, fallingThroughChute = false, leftCabinet = false
  const phases = finish(game, state => {
    const claw = { ...state.claw }
    state.move(1, -1, 1)
    assert.deepEqual(state.claw, claw, 'movement cannot interrupt an automatic grab')
    assert.equal(state.drop(), false, 'space cannot trigger a second grab')
    assert.equal(state.refill(), false, 'reset cannot interrupt the automatic cycle')
    const held = state.plushes.find(p => p.status === 'held')
    if (held && state.phase === 'carrying') { assert.equal(state.claw.y, REST_Y); carried = true }
    if (state.plushes.some(p => p.status === 'chute' && p.y < BED_Y)) fallingThroughChute = true
    if (state.plushes.some(p => p.status === 'chute' && p.z > 1.5)) leftCabinet = true
    if (!state.plushes.some(p => p.status === 'won')) assert.equal(state.totalWon, 0)
  })
  assert.deepEqual(phases, ['descending', 'closing', 'lifting', 'carrying', 'opening', 'delivering', 'returning', 'ready'])
  assert.ok(carried && fallingThroughChute && leftCabinet)
  assert.equal(game.totalWon, 1); assert.equal(game.attempts, 1); assert.equal(game.remaining, 8)
  const prize = game.plushes.find(p => p.status === 'won')
  assert.equal(prize.kind, 'chiikawa'); assert.equal(prize.z, 2.85)
  assert.equal(game.claw.closed, 0); assert.equal(game.claw.y, REST_Y)
  const x = game.claw.x; game.move(1, 0, .1); assert.ok(game.claw.x > x)
})

test('an unstable catch slips and returns to the bed without awarding a prize', () => {
  const game = new ClawGame(() => .9)
  game.drop()
  let sawHold = false, sawFall = false
  finish(game, state => {
    sawHold ||= state.plushes.some(p => p.status === 'held')
    sawFall ||= state.plushes.some(p => p.status === 'falling')
  })
  assert.ok(sawHold && sawFall); assert.equal(game.result, 'slipped')
  assert.equal(game.totalWon, 0); assert.equal(game.remaining, 9)
  assert.ok(game.plushes.every(p => p.status === 'resting' && p.y === BED_Y))
})

test('empty grabs finish safely and never create a doll or prize', () => {
  const game = new ClawGame(() => .1)
  game.claw.x = -1.5; game.claw.z = 1.05
  game.drop(); finish(game)
  assert.equal(game.result, 'missed'); assert.equal(game.totalWon, 0)
  assert.equal(game.plushes.length, 9); assert.equal(game.claw.closed, 0)
})

test('all nine dolls can be won once, then refill restores the full collection', () => {
  const game = new ClawGame(() => .1)
  for (let i = 0; i < 9; i++) {
    const doll = game.plushes.find(p => p.status === 'resting')
    game.claw.x = doll.x; game.claw.z = doll.z
    assert.ok(game.drop()); finish(game)
    assert.equal(game.totalWon, i + 1)
    assert.equal(game.plushes.filter(p => p.status === 'won').length, 1)
  }
  assert.deepEqual(game.wins, { chiikawa: 3, usagi: 3, hachiware: 3 })
  assert.equal(game.drop(), false); assert.equal(game.remaining, 0)
  assert.ok(game.refill()); assert.equal(game.totalWon, 0); assert.equal(game.remaining, 9)
  assert.equal(game.attempts, 0); assert.equal(game.result, 'none')
})

test('a large elapsed frame cannot skip the grab sequence', () => {
  const game = new ClawGame(() => .1); game.drop(); game.update(300)
  assert.equal(game.phase, 'descending'); assert.ok(game.phaseTime <= .04)
  assert.equal(game.totalWon, 0)
})
