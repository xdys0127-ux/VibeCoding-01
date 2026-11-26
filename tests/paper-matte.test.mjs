import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createPaperCutMask } from '../src/paper-cut-mask.ts'

const worker = readFileSync(new URL('../public/vision/paper-matte.js', import.meta.url), 'utf8')
const PaperMatte = runInNewContext(worker + '\nPaperMatte')

test('camera-guided upsampling follows a slanted cut through a noisy low-resolution mask', () => {
  const w = 64, h = 44, dw = w * 3, dh = h * 3
  const confidence = new Uint8Array(w*h)
  const edge = y => 29 + y*.24
  function guide(width, height) {
    const rgba = new Uint8Array(width*height*4)
    for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
      const inside = (x+.5)*dw/width < edge((y+.5)*dh/height)
      // Equal luma on either side, with an edge in the individual colour channels.
      rgba.set(inside ? [200,80,40,255] : [40,120,120,255], (y*width+x)*4)
    }
    return rgba
  }
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const distance = edge((y+.5)*3)/3 - (x+.5) + (y%3-1)*.85
    confidence[y*w+x] = Math.max(0,Math.min(255,128+distance*52))
  }
  const result = new PaperMatte(w,h,dw,dh).refine(confidence,guide(w,h),guide(dw,dh),100)
  function paperAlpha(confidence) {
    const t = Math.max(0,Math.min(1,(confidence-88)/88))
    return 255*t*t*(3-2*t)
  }
  let before = 0, after = 0
  for (let y=3; y<dh-3; y++) for (let x=3; x<dw-3; x++) {
    const gx=(x+.5)/3-.5, gy=(y+.5)/3-.5, ix=Math.floor(gx), iy=Math.floor(gy)
    const mix = (a,b,t) => a+(b-a)*t
    const row = k => mix(confidence[k*w+ix],confidence[k*w+ix+1],gx-ix)
    const baseline = mix(row(iy),row(iy+1),gy-iy)
    const expected = x+.5 < edge(y+.5) ? 255 : 0
    before += Math.abs(expected-paperAlpha(baseline)); after += Math.abs(expected-paperAlpha(result.data[y*dw+x]))
  }
  assert.ok(after < before*.80, `boundary error ${after} from ${before}`)
})

test('stationary edges settle immediately after motion or a camera cut', () => {
  const w = 18, h = 12, n = w*h
  const history = new PaperMatte(w,h,w,h)
  const confidence = new Uint8Array(n).fill(132)
  const camera = new Uint8Array(n*4).fill(104)
  history.refine(confidence,camera,camera,1000)
  confidence.fill(150)
  assert.ok(history.refine(confidence,camera,camera,1070).data[10] < 146)
  const changed = new Uint8Array(n*4).fill(182)
  assert.equal(history.refine(confidence,changed,changed,1150).data[10],150)
  confidence.fill(0)
  assert.equal(history.refine(confidence,changed,changed,1200).data[10],0)
  confidence.fill(25)
  assert.equal(history.refine(confidence,changed,changed,1800).data[10],25)
})

test('light and dark flyaways extend the hair mask along connected strands', () => {
  const w = 128, h = 100, row = 50*w
  for (const [background, strand] of [[180,45],[45,180]]) {
    const rgb = new Uint8Array(w*h*4).fill(background)
    const confidence = new Uint8Array(w*h), hair = new Float32Array(w*h)
    for (let y = 43; y <= 54; y++) for (let x = 42; x <= 50; x++) {
      const i = y*w+x
      confidence[i] = 230; hair[i] = .8
      rgb.fill(strand,4*i,4*i+3)
    }
    for (const x of [51,52,53,54,55,58,59]) rgb.fill(strand,4*(row+x),4*(row+x)+3)
    new PaperMatte(w,h,w,h).includeHairStrands(confidence,hair,rgb)
    assert.ok(confidence[row+55] > 176)
    assert.equal(confidence[row+58],0)
    assert.equal(confidence[row+w+55],0)
  }
})

test('paper cut smooths short contour bumps without closing the space between people', t => {
  globalThis.ImageData = class {
    constructor(width, height) { this.data = new Uint8ClampedArray(width*height*4) }
  }
  t.after(() => { delete globalThis.ImageData })
  const w = 320, h = 240
  const clean = new Uint8Array(w*h), noisy = new Uint8Array(w*h)
  const edgeNoise = [0, 0, 3, 0, 0, -2, -3, -2, 0]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const left = 19 + y*.12, right = 155 - y*.12
    const first = Math.min(x-left, right-x), second = Math.min(x-right-16, 277-x)
    const edge = Math.max(first, second)
    const noise = edgeNoise[y % edgeNoise.length]
    const i = y*w+x
    clean[i] = Math.max(0, Math.min(255, 132 + edge*58))
    noisy[i] = Math.max(0, Math.min(255, 132 + (edge+noise)*58))
  }
  // A fine, connected detail and a detached speck next to a large head.
  for (let y = 42; y < 46; y++) for (let x = 232; x < 297; x++) noisy[y*w+x] = 255
  noisy[75*w+288] = 210
  const cut = createPaperCutMask(w,h)
  const reference = cut.update(clean).data.slice()
  const actual = cut.update(noisy).data
  let roughness = 0, deviation = 0
  for (let y = 85; y < 200; y++) {
    let row = 0, expected = 0, previous = 0, previousExpected = 0
    for (let x = 0; x < 55; x++) {
      const p = (y*w+x)*4+3
      row += actual[p]
      previous += actual[p-w*4]
      expected += reference[p]
      previousExpected += reference[p-w*4]
    }
    roughness += Math.abs((row-previous)-(expected-previousExpected))
    deviation += Math.abs(row-expected)
    const gap = Math.round(163 - y*.12)
    assert.ok(actual[(y*w+gap)*4+3] < 8, 'the gap stays open')
  }
  assert.ok(roughness / (115*255) < .55, `mean row-to-row contour change: ${roughness / (115*255)} px`)
  assert.ok(deviation / (115*255) < .65, 'paper stays close to the original outline')
  assert.ok(actual[(43*w+294)*4+3] > 240, 'connected details survive')
  assert.equal(actual[(75*w+288)*4+3],0, 'a detached speck does not become a paper island')
})
