import test from 'node:test'
import assert from 'node:assert/strict'
import { scarfFabricBands, scarfWidthPanels, scarfYarnGauge, scarfCameraLayout, scarfMotifGauge, scarfMeasurements, scarfWearDimensions, createScarfDwell, createScarfMotion, createScarfProject, scarfHand, scarfNeck } from '../src/scarf-model.ts'

const frame = { width: 800, height: 600, videoWidth: 640, videoHeight: 480, mirror: true }
function pose(x, shape = 'fist') {
  const y = .4, p = Array.from({ length: 21 }, () => ({ x, y: y + .12 }))
  p[0] = { x, y: y + .16 }
  for (const [base, dx] of [[5, -.05], [9, 0], [13, .04], [17, .08]]) {
    p[base] = { x: x + dx, y: y + .06 }; p[base + 1] = { x: x + dx, y }
    p[base + 2] = { x: x + dx, y: y + .04 }; p[base + 3] = { x: x + dx, y: y + .12 }
  }
  p[4] = { x: x - .07, y: y + .11 }
  if (shape === 'point') p[8] = { x: x - .05, y: y - .08 }
  if (shape === 'open') for (const i of [8, 12, 16, 20]) p[i].y = y - .1
  if (shape === 'pinch') { p[8] = { x: x - .07, y: y - .04 }; p[4] = { ...p[8] }; p[12].y = y - .08 }
  return p
}
test('recognizes fists, index selection and a knitting pinch, rejects open and malformed hands', () => {
  assert.equal(scarfHand(pose(.3), frame).grip, true)
  assert.equal(scarfHand(pose(.3, 'point'), frame).grip, false)
  assert.ok(scarfHand(pose(.3, 'point'), frame).pointer)
  assert.equal(scarfHand(pose(.3, 'open'), frame).grip, false)
  assert.equal(scarfHand(pose(.3, 'pinch'), frame).grip, true)
  const invalid = pose(.3); invalid[8].x = NaN
  assert.equal(scarfHand(invalid, frame), null)
})
const hand = (x, y = .5, grip = true) => ({ center: { x, y }, grip, pointer: null })
test('a small one-hand movement in any direction knits; idle, jitter and reacquisition do not', () => {
  const m = createScarfMotion()
  assert.equal(m.update([hand(.3)], 0).stitch, false)
  assert.equal(m.update([hand(.325)], 200).stitch, true)
  assert.equal(m.update([hand(.325, .525)], 400).stitch, true)
  for (let i = 0; i < 10; i++) assert.equal(m.update([hand(.325 + i % 2 * .001, .525)], 500 + i * 100).stitch, false)
  assert.equal(m.update([hand(.8)], 1600).stitch, false)
  m.update([], 1700)
  assert.equal(m.update([hand(.3)], 1800).stitch, false)
  assert.equal(m.update([hand(.3, .6, false)], 2000).stitch, false)
})
test('wearing conserves knitted length, short work has no invented tails, widening adds no length', () => {
  const p = createScarfProject()
  assert.equal(p.stitch(['#abc'], 0, 1, 'width'), false)
  p.stitch(['#abc'], 0, .6)
  assert.equal(p.length, 1.2)
  const short = scarfWearDimensions(p.rows, 240)
  assert.equal(short.total, 12); assert.equal(short.left, 0); assert.equal(short.right, 0)
  for (let i = 0; i < 25; i++) p.stitch(['#abc'], 0, 1.6)
  const before = scarfMeasurements(p.rows)
  for (let i = 0; i < 20; i++) p.stitch(['#def'], 1, 1.6, 'width')
  const after = scarfMeasurements(p.rows)
  assert.equal(after.length, before.length); assert.equal(after.loft, before.loft)
  assert.equal(after.width, 60); assert.equal(after.widthRows, 20)
  const shape = scarfWearDimensions(p.rows, 240)
  assert.ok(Math.abs(shape.front + shape.left + shape.right - shape.total) < 1e-8)
  assert.equal(p.rows[0].weight, .6); assert.equal(p.rows[1].weight, 1.6)
})
test('color history is immutable, length has no preset cap, finishing freezes growth and resume preserves the piece', () => {
  const project = createScarfProject(), colors = ['#ff0000', '#0000ff']
  assert.equal(project.finish(), false)
  project.stitch(colors, 1); colors[0] = '#00ff00'
  assert.deepEqual(project.rows[0].colors, ['#ff0000', '#0000ff'])
  for (let i = 0; i < 400; i++) project.stitch(['#ffffff'], 2)
  assert.equal(project.length, 802); assert.equal(project.finish(), true)
  assert.equal(project.stitch(['#000000'], 0), false); assert.equal(project.rows.length, 401)
  project.resume(); project.stitch(['#123456'], 0); assert.equal(project.rows.length, 402)
  project.reset(); assert.equal(project.length, 0); assert.equal(project.finished, false)
})
test('neck projection follows mirrored face movement, scale, roll and portrait cover cropping', () => {
  const face = { chin: { x: .5, y: .6 }, forehead: { x: .5, y: .2 }, left: { x: .3, y: .4 }, right: { x: .7, y: .4 } }
  const neck = scarfNeck(face, frame); assert.equal(neck.x, 400); assert.ok(neck.y > 360); assert.equal(neck.angle, 0)
  const moved = Object.fromEntries(Object.entries(face).map(([k, p]) => [k, { ...p, x: p.x + .1 }]))
  assert.ok(scarfNeck(moved, frame).x < neck.x)
  const rolled = { ...face, left: { x: .3, y: .3 }, right: { x: .7, y: .5 } }
  assert.ok(scarfNeck(rolled, frame).angle < 0)
  assert.equal(scarfNeck(face, { ...frame, width: 390, height: 844 }).x, 195)
  assert.equal(scarfNeck(null, frame), null)
})
test('index selection requires dwell and leaving before another toggle, so multicolor never chatters', () => {
  const d = createScarfDwell()
  assert.equal(d.update('rose', 0).activate, false)
  assert.equal(d.update('rose', 500).activate, false)
  assert.equal(d.update('rose', 700).activate, true)
  assert.equal(d.update('rose', 2000).activate, false)
  d.update('', 2100); d.update('rose', 2200)
  assert.equal(d.update('rose', 2900).activate, true)
  d.reset(); assert.equal(d.update('blue', 3000).activate, false)
})

test('camera contain-fit zoom preserves the whole source and scales face/hand anchors together', async () => {
  const {scarfVideoPoint} = await import('../src/scarf-model.ts')
  const f={...frame,width:390,height:844,zoom:.5}
  const middle=scarfVideoPoint({x:.5,y:.5},f)
  assert.deepEqual(middle,{x:.5,y:.5})
  const edge=scarfVideoPoint({x:0,y:0},f)
  assert.equal(edge.x,.75);assert.ok(edge.y>.4)
  const full=scarfVideoPoint({x:.3,y:.2},{...f,zoom:1})
  const small=scarfVideoPoint({x:.3,y:.2},f)
  assert.ok(Math.abs((full.x-.5)/2-(small.x-.5))<1e-8)
  assert.ok(Math.abs((full.y-.5)/2-(small.y-.5))<1e-8)
})

test('wear options respect 100cm neck-only and 170cm plus enough width for hood', async () => {
  const {scarfStyleOptions,scarfStyle}=await import('../src/scarf-model.ts')
  const rows=n=>Array.from({length:n},()=>({colors:['#668055'],pattern:3,weight:1,kind:'length'}))
  assert.deepEqual(scarfStyleOptions(rows(50)).available,['neck'])
  assert.equal(scarfStyle(rows(50),'hood'),'neck')
  assert.ok(scarfStyleOptions(rows(51)).available.includes('drape'))
  assert.equal(scarfStyleOptions(rows(85)).hood,false)
  const thick=rows(85);for(let i=0;i<7;i++)thick.push({colors:['#668055'],pattern:3,weight:1,kind:'width'})
  assert.equal(scarfStyleOptions(thick).hood,false)
  thick.push({colors:['#668055'],pattern:3,weight:1,kind:'width'})
  assert.equal(scarfStyleOptions(thick).hood,true)
  assert.equal(scarfStyle(thick),'hood');assert.equal(scarfStyle(thick,'drape'),'drape')
  thick.splice(0,1);assert.equal(scarfStyleOptions(thick).hood,false)
})
test('six stitch structures are retained in their original rows',()=>{
  const p=createScarfProject();for(let i=0;i<6;i++)p.stitch(['#abc'],i)
  assert.deepEqual(p.rows.map(r=>r.pattern),[0,1,2,3,4,5])
})

test('mixed yarn keeps each length band and widening never redistributes the fabric', () => {
  const p = createScarfProject()
  p.stitch(['#ff0000'], 0, .6); p.stitch(['#0000ff'], 2, 1.6)
  const original = scarfFabricBands(p.rows)
  assert.deepEqual(original.map(b => [b.start, b.length, b.row.colors[0]]), [[0, 3.2, '#0000ff'], [3.2, 1.2, '#ff0000']])
  p.stitch(['#00ff00'], 5, 1, 'width')
  assert.deepEqual(scarfFabricBands(p.rows), original)
  p.stitch(['#ffffff'], 3, 1)
  const extended = scarfFabricBands(p.rows)
  assert.equal(extended[0].length, 2)
  for (let i = 0; i < original.length; i++) {
    assert.equal(extended[i + 1].start, original[i].start + 2)
    assert.equal(extended[i + 1].length, original[i].length)
    assert.equal(extended[i + 1].row, original[i].row)
  }
})

test('thin and thick yarn add matching columns to both edges without changing length or loft', () => {
  const p = createScarfProject(); p.stitch(['#abc'], 0, 1.6)
  const before = scarfMeasurements(p.rows)
  p.stitch(['#def'], 1, .6, 'width')
  assert.equal(p.length, before.length)
  assert.equal(scarfMeasurements(p.rows).loft, before.loft)
  assert.equal(scarfMeasurements(p.rows).width, 13)
  p.stitch(['#456'], 3, 1.6, 'width')
  assert.equal(scarfMeasurements(p.rows).width, 15.4)
  const panels = scarfWidthPanels(p.rows)
  assert.deepEqual(panels.map(p => [p.x, p.width]), [[-6.5,.5],[6,.5],[-7.7,1.2],[6.5,1.2]])
  assert.deepEqual(panels.map(p => p.row.colors[0]), ['#def','#def','#456','#456'])
  // Older saved action names keep their colours and become width additions.
  p.stitch(['#789'], 2, 1, 'thickness')
  assert.equal(p.rows.at(-1).kind, 'width')
  assert.equal(scarfMeasurements([{...p.rows[0]}, {...p.rows.at(-1), kind:'thickness'}]).width, 13.5)
  assert.ok(scarfYarnGauge(.6).columns > scarfYarnGauge(1.6).columns * 2)
  assert.ok(scarfYarnGauge(1.6).thread > scarfYarnGauge(.6).thread * 2)
})

test('camera and scarf shrink around the neck, then translate together without double scaling', () => {
  const face = { chin: { x: .63, y: .62 }, forehead: { x: .61, y: .2 }, left: { x: .4, y: .4 }, right: { x: .8, y: .45 } }
  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]]) {
    const base = { ...frame, width, height, zoom: 1 }, neck = scarfNeck(face, base)
    const full = scarfCameraLayout(base, { zoom: 1, neck })
    const small = scarfCameraLayout(base, { zoom: .5, size: .6, neck })
    assert.equal(small.neck.x, full.neck.x); assert.equal(small.neck.y, full.neck.y)
    assert.ok(Math.abs(small.width / full.width - .3) < 1e-8)
    assert.ok(Math.abs(small.neck.width / full.neck.width - .3) < 1e-8)
    assert.notEqual(small.x, full.x); assert.notEqual(small.y, full.y)
    const target = { x: neck.x + 24, y: neck.y - 38 }
    const moved = scarfCameraLayout(base, { zoom: .5, size: .6, neck, target, offset: .2 })
    assert.ok(Math.abs(moved.x - small.x - 24) < 1e-8)
    assert.ok(Math.abs(moved.y - small.y - (-38 + small.neck.width * .2)) < 1e-8)
    // Reproject actual source landmarks using the camera's final rectangle.
    const visible = scarfNeck(face, { ...base, zoom: moved.zoom, offsetX: moved.offsetX, offsetY: moved.offsetY })
    for (const field of ['x', 'y', 'width', 'headHeight', 'angle']) assert.ok(Math.abs(visible[field] - moved.neck[field]) < 1e-8, field)
    assert.ok(Math.abs(moved.width / moved.height - frame.videoWidth / frame.videoHeight) < 1e-8)
  }
})

test('fine yarn and wider fabric allow more motif detail without changing recorded rows or length', () => {
  const fine = createScarfProject(), regular = createScarfProject(), thick = createScarfProject()
  for (let i = 0; i < 40; i++) { fine.stitch(['#abc'], 0, .6); regular.stitch(['#abc'], 1, 1); thick.stitch(['#abc'], 2, 1.6) }
  assert.ok(scarfMotifGauge(fine.rows).columns > scarfMotifGauge(regular.rows).columns)
  assert.ok(scarfMotifGauge(regular.rows).columns > scarfMotifGauge(thick.rows).columns)
  const original = structuredClone(regular.rows), length = regular.length
  const originalDetail = scarfMotifGauge(regular.rows).columns
  for (let i = 0; i < 40; i++) regular.stitch(['#def'], 5, 1, 'width')
  assert.ok(scarfMotifGauge(regular.rows).columns > originalDetail)
  assert.equal(regular.length, length); assert.deepEqual(regular.rows.slice(0, 40), original)
  for (const rows of [fine.rows, regular.rows, thick.rows]) assert.equal(96 % scarfMotifGauge(rows).step, 0)
})
