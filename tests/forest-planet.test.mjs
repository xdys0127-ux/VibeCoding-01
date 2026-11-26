import assert from 'node:assert/strict'
import test from 'node:test'
import { clearPath, makeSceneryFootprints } from '../src/forest-planet-path.ts'
import {
  chats,
  bridgePoint,
  deckHeight,
  makeWorld,
  sharedMoods,
  habitatAllows,
  seaSpecies,
  landSpecies,
} from '../src/forest-planet-world.ts'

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
  for (const propRadius of [0.1, 0.23]) {
    const obstacles = makeSceneryFootprints()
    obstacles.add({ lon: Math.PI, lat: 0 }, propRadius)
    const canStand = (point) => !obstacles.blocked(point)
    const from = { lon: Math.PI - 0.25, lat: 0 },
      to = { lon: -Math.PI + 0.25, lat: 0 }
    assert.equal(canStand({ lon: -Math.PI + 0.02, lat: 0 }), false)
    assert.equal(canStand(from), true)
    assert.equal(canStand(to), true)
    assert.equal(clearPath(from, to, canStand), false)
    assert.equal(clearPath({ ...from, lat: 0.28 }, { ...to, lat: 0.28 }, canStand), true)
  }
})

test('every marine species needs a bubble on shore and land residents use bridges to cross water', () => {
  const sea = { water: true, ocean: true },
    shore = { water: false, ocean: false },
    river = { water: true, ocean: false }
  for (const animal of seaSpecies) {
    assert.equal(habitatAllows(animal, false, sea, false), true)
    assert.equal(habitatAllows(animal, false, shore, false), false)
    assert.equal(habitatAllows(animal, true, shore, false), true)
    assert.equal(habitatAllows(animal, false, river, true), false)
  }
  for (const animal of landSpecies) {
    assert.equal(habitatAllows(animal, false, river, false), false)
    assert.equal(habitatAllows(animal, false, river, true), true)
  }
})

test('river bridges join dry banks and the assembly has dry seats', () => {
  for (let i = 0; i < 70; i++) {
    const world = makeWorld()
    assert.ok(world.bridges.length)
    for (const b of world.bridges) {
      assert.ok(world.bridgeAt(b.place))
      assert.ok(world.sample(b.place.lon, b.place.lat).water)
      for (const side of [-1, 1])
        assert.equal(
          world.sample(b.place.lon + (side * b.halfSpan) / Math.cos(b.place.lat), b.place.lat).water,
          false,
        )
    }
    const sea = world.oceanNear(world.plaza)
    assert.ok(world.sample(sea.lon, sea.lat).ocean)
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      assert.equal(
        world.sample(
          world.plaza.lon + (0.198 * Math.cos(a)) / Math.cos(world.plaza.lat),
          world.plaza.lat + 0.198 * Math.sin(a),
        ).water,
        false,
      )
    }
  }
})

test('terrain rises above sea level, ocean beds deepen, and elevation is continuous at the map seam', () => {
  for (let i = 0; i < 16; i++) {
    const world = makeWorld()
    let peak = 0,
      deepest = 0
    for (let lat = -1.4; lat < 1.4; lat += 0.13)
      for (let lon = -Math.PI; lon < Math.PI; lon += 0.17) {
        const ground = world.sample(lon, lat)
        assert.ok(ground.water ? ground.elevation <= 0 : ground.elevation >= 0)
        if (ground.ocean) deepest = Math.min(deepest, ground.elevation)
        peak = Math.max(peak, ground.elevation)
        assert.ok(Math.abs(ground.elevation - world.sample(lon + 2 * Math.PI, lat).elevation) < 1e-8)
      }
    assert.ok(peak > 0.35 && deepest < -0.25)
  }
})

test('walk from one bank across the arched deck to the other at its rendered height', () => {
  for (let i = 0; i < 60; i++) {
    const world = makeWorld()
    for (const b of world.bridges) {
      for (const sign of [-1, 1]) {
        const bank = bridgePoint(b, sign * b.halfSpan)
        assert.ok(
          Math.abs(world.sample(bank.lon, bank.lat).elevation - deckHeight(b, sign * b.halfSpan)) < 1e-7,
        )
      }
      for (let step = -9; step <= 9; step++) {
        const along = (b.halfSpan * step) / 10,
          p = bridgePoint(b, along)
        assert.ok(Math.abs(world.walkingHeight(p) - deckHeight(b, along)) < 1e-7)
      }
      assert.ok(world.walkingHeight(b.place) > world.sample(b.place.lon, b.place.lat).elevation + 0.1)
    }
  }
})
