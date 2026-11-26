import assert from 'node:assert/strict'
import test from 'node:test'
import { clearPath, makeSceneryFootprints } from '../src/forest-planet-path.ts'
import { chats, makeWorld, sharedMoods } from '../src/forest-planet-world.ts'

test('residents land on dry ground even when the camera is centered over water', () => {
  for (let i = 0; i < 50; i++) {
    const world = makeWorld()
    assert.ok(world.regions.length >= 1 && world.regions.length <= 3)
    assert.equal(new Set(world.regions).size, world.regions.length)
    for (const near of [undefined, { lon: i, lat: Math.sin(i) }]) {
      const { lon, lat } = world.location(near, 0.01)
      assert.equal(world.sample(lon, lat).water, false)
      assert.equal(world.sample(lon + Math.PI * 2, lat).water, false)
    }
  }
})

test('encounters never pair a happy resident with a distressed resident', () => {
  for (let i = 0; i < 100; i++) {
    const [first, second] = sharedMoods()
    assert.equal(first === '기쁨', second === '기쁨')
  }
})

test('each conversation has three rounds with three distinct responses', () => {
  for (const story of chats) {
    assert.equal(story.length, 3)
    for (const [prompt, ...choices] of story) {
      assert.ok(prompt.length)
      assert.equal(choices.length, 3)
      assert.equal(new Set(choices).size, 3)
    }
  }
})


test('tree and grass footprints block residents and drag paths, including at the map seam', () => {
  for (const propRadius of [.10, .23]) {
    const obstacles = makeSceneryFootprints()
    obstacles.add({ lon: Math.PI, lat: 0 }, propRadius)
    const canStand = point => !obstacles.blocked(point)
    const from = { lon: Math.PI - .25, lat: 0 }, to = { lon: -Math.PI + .25, lat: 0 }
    assert.equal(canStand({ lon: -Math.PI + .02, lat: 0 }), false)
    assert.equal(canStand(from), true)
    assert.equal(canStand(to), true)
    assert.equal(clearPath(from, to, canStand), false)
    assert.equal(clearPath({ ...from, lat: .28 }, { ...to, lat: .28 }, canStand), true)
  }
})
