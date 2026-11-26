import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeStudioSprite, paintStudioMask, refineStudioMask, seedStudioMask, studioCutCrops } from '../src/pixel-studio-cut.ts'
import { compareStudioFrames, studioDifferenceMask, studioOutlineMask } from '../src/pixel-studio-matte.ts'
import { readStudioState, studioPixels } from '../src/pixel-studio-state.ts'

test('point and brush selection preserve transparent holes and pixel size', () => {
  const width = 120, height = 100, data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const foreground = x >= 22 && x < 98 && y >= 16 && y < 84
    data.set(foreground ? [177, 84, 104, 255] : [224, 220, 206, 255], (y * width + x) * 4)
  }
  const frame = { width, height, data }
  const point = { x: .5, y: .5 }
  const mask = seedStudioMask(frame, point)
  assert.equal(mask[0], 0)
  assert.equal(mask[50 * width + 60], 1)
  paintStudioMask(mask, width, height, point, 0)
  const sprite = makeStudioSprite(frame, mask, 40)
  assert.equal(sprite.width, 40)
  const pixels = studioPixels(sprite)
  assert.equal(pixels[(Math.floor(sprite.height / 2) * sprite.width + 20) * 4 + 3], 0)
  assert.equal(pixels[3], 255)
  assert.equal(refineStudioMask(frame, point, [{ crop: { x: 0, y: 0, width, height }, width, height, values: Float32Array.from(mask) }]), null)
  assert.equal(makeStudioSprite(frame, new Uint8Array(mask.length), 56), null)
})

test('crop refinement favors the small prop, keeps its hole, and drops unrelated detections', () => {
  const width = 180, height = 120, data = new Uint8ClampedArray(width * height * 4)
  const point = { x: 102 / width, y: 70 / height }
  const prop = (x, y) => x >= 98 && x <= 118 && y >= 61 && y <= 81 && !(x > 108 && x < 115 && y > 66 && y < 74)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    data.set(prop(x, y) ? [166, 79, 48, 255] : [171, 163, 158, 255], (y * width + x) * 4)
  }
  const frame = { width, height, data }
  const [full, , zoom] = studioCutCrops(frame, point)
  const result = (crop, confidence) => ({
    crop, width: crop.width, height: crop.height,
    values: Float32Array.from({ length: crop.width * crop.height }, (_, i) =>
      confidence(crop.x + i % crop.width, crop.y + Math.floor(i / crop.width)) ? .94 : .05),
  })
  const local = result(zoom, (x, y) => prop(x, y) || (x >= 86 && x <= 89 && y >= 56 && y <= 59))
  const global = result(full, (x, y) => x >= 20 && x < 142 && y >= 24 && y < 109)
  const mask = refineStudioMask(frame, point, [global, local])
  assert.equal(mask[70 * width + 102], 1)
  assert.equal(mask[70 * width + 111], 0)
  assert.equal(mask[58 * width + 87], 0)
  assert.equal(mask[92 * width + 95], 0)
  const region = { x: 95, y: 58, width: 25, height: 26 }
  const boxMask = refineStudioMask(frame, { x: 111 / width, y: 70 / height }, [local], region)
  assert.equal(boxMask[70 * width + 102], 1)
})

test('matching frames removes textured background and a soft shadow after slight movement and exposure change', () => {
  const width = 210, height = 160
  const frame = (foreground, moved = 0) => {
    const data = new Uint8ClampedArray(width * height * 4)
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const sampleX = x - moved
      const tone = ((Math.floor(sampleX / 9) * 7 + Math.floor(y / 6) * 19) % 13) * 7 + 100
      let colors = [tone + 21, tone, tone - 17]
      if (foreground) {
        colors = colors.map(value => value + 8)
        if (x > 81 && x < 155 && y > 77 && y < 120) colors = colors.map(value => value * .75)
        if (x >= 95 && x <= 136 && y >= 46 && y <= 96 && !(x >= 119 && x < 130 && y > 66 && y < 79)) colors = [54, 148, 162]
        if (x > 26 && x < 42 && y > 86 && y < 104) colors = [190, 72, 105]
      }
      data.set([...colors, 255], (y * width + x) * 4)
    }
    return { width, height, data }
  }
  const background = frame(false), foreground = frame(true, 2)
  const comparison = compareStudioFrames(background, foreground)
  const mask = studioDifferenceMask(comparison, 25)
  assert.equal(mask[58 * width + 103], 1)
  assert.equal(mask[72 * width + 125], 0)
  assert.equal(mask[110 * width + 119], 0)
  assert.equal(mask[92 * width + 32], 0)
  const tapMask = studioDifferenceMask(comparison, 25, { x: 33 / width, y: 97 / height })
  assert.equal(tapMask[96 * width + 33], 1)
  assert.equal(tapMask[58 * width + 103], 0)
  assert.equal(studioDifferenceMask(compareStudioFrames(background, background), 25), null)
  const changedView = { width, height, data: new Uint8ClampedArray(background.data.length).fill(15) }
  assert.equal(compareStudioFrames(background, changedView), null)
})

test('manual outline preserves concave corners and excludes adjacent background', () => {
  const width = 140, height = 100
  const outline = [[.25, .20], [.75, .20], [.75, .80], [.53, .80], [.53, .49], [.25, .49]]
    .map(([x, y]) => ({ x, y }))
  const mask = studioOutlineMask(width, height, outline)
  assert.equal(mask[25 * width + 38], 1)
  assert.equal(mask[75 * width + 93], 1)
  assert.equal(mask[66 * width + 52], 0)
  assert.equal(mask[18 * width + 78], 0)
})

test('each animal and each space restore independently and broken placement references are ignored', () => {
  const saved = readStudioState(null)
  saved.animal = 'frog'
  saved.looks.frog.accessories = ['necklace']
  saved.looks.cat.tone = '#998899'
  saved.layouts.room.pet.x = -2
  saved.layouts.garden.pet.x = 2
  saved.layouts.ar.objects.push({ ...saved.layouts.ar.pet, id: 'object-1', item: 'lamp' })
  saved.layouts.room.objects.push({ ...saved.layouts.room.pet, id: 'bad', item: 'missing' })
  saved.layouts.room.objects.push({ id: 'desk', item: 'lamp', x: -2.64, z: -2.38, size: 1, turn: 0 })
  saved.layouts.room.objects.push({ id: 'top', item: 'plant', x: 1.76, z: -1.99, size: .8, turn: 0, surface: 'upper' })
  saved.layouts.room.hidePet = true
  const restored = readStudioState(JSON.stringify(saved))
  assert.deepEqual(restored.looks.frog.accessories, ['necklace'])
  assert.equal(restored.looks.cat.tone, '#998899')
  assert.equal(restored.layouts.room.pet.x, -2)
  assert.equal(restored.layouts.garden.pet.x, 2)
  assert.equal(restored.layouts.ar.objects.length, 1)
  assert.equal(restored.layouts.room.objects.length, 2)
  assert.equal(restored.layouts.room.objects[0].surface, 'desk')
  assert.equal(restored.layouts.room.objects[1].surface, 'upper')
  assert.equal(restored.layouts.room.hidePet, true)
  assert.equal(readStudioState('{invalid').animal, 'rabbit')
})
