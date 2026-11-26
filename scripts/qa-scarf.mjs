import { openExample } from './qa-example-navigation.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url)), output = join(root, '자료/목도리 뜨기/검증/결과')
await mkdir(output, { recursive: true })
const origin = process.env.SCARF_QA_URL || 'https://localhost:5173', results = []
const browser = await chromium.launch({ headless: true, executablePath: process.env.SCARF_QA_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--enable-unsafe-swiftshader'] })
async function setup({ mobile = false, missingHand = false, brokenWorker = false, denied = false } = {}) {
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, hasTouch: mobile, isMobile: mobile })
  const page = await context.newPage(), errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.route('**/__scarf_portrait.jpg', r => r.fulfill({ path: join(root, '자료/Snow/검증/portrait.jpg') }))
  await page.route('**/__scarf_hands.jpg', r => r.fulfill({ path: join(root, '자료/WaterTouch/검증/right_hands.jpg') }))
  await page.route('**/src/scarf.ts*', async route => {
    const response = await route.fetch(); let body = await response.text()
    const needle = 'return { setActive(value) {'; assert.ok(body.includes(needle))
    body = body.replace(needle, `globalThis.__scarfQA={peek:()=>({rows:project.rows.map(r=>({...r,colors:[...r.colors]})),finished:project.finished,colors:[...selected],wood,pattern,neck:neck?{...neck}:null,manualNeck,features,hands:hands.length,width,height,camera:cameraState})}; ${needle}`)
    await route.fulfill({ contentType: 'text/javascript', body })
  })
  await page.route('**/vision/scarf-vision-worker.js', async route => {
    if (brokenWorker) return route.fulfill({ contentType: 'application/javascript', body: 'throw new Error("QA worker failure")' })
    const source = await readFile(join(root, 'public/vision/scarf-vision-worker.js'), 'utf8')
    const harness = `\nconst original=self.onmessage,post=self.postMessage.bind(self);let override=null;self.onmessage=event=>{if(event.data.type==='qa-input'){override=event.data.value;return}return original(event)};self.postMessage=(data,...rest)=>{if(data.type==='result'&&override)data={...data,...override};post(data,...rest)};`
    await route.fulfill({ contentType: 'application/javascript', body: source + harness })
  })
  if (missingHand) await page.route('**/vision/models/hand_landmarker.task', r => r.fulfill({ status: 503, body: 'QA unavailable' }))
  await page.addInitScript(({ denied }) => {
    const NativeWorker = window.Worker; window.__seq = 0
    window.Worker = class extends NativeWorker {
      constructor(url, options) { super(url, options); if (String(url).includes('scarf-vision-worker')) { window.__scarfWorker = this; this.addEventListener('message', e => { if (e.data.qaSequence) { const now = performance.now(); if (window.__seen?.seq !== e.data.qaSequence) window.__seen = { seq: e.data.qaSequence, first: now, last: now }; else window.__seen.last = now } }) } }
    }
    window.__streams = []; window.__requests = 0; window.__delay = 0; window.__shift = 0
    navigator.mediaDevices.getUserMedia = async () => {
      window.__requests++
      if (denied) throw new DOMException('QA denied', 'NotAllowedError')
      const image = new Image(); image.src = '/__scarf_portrait.jpg'; await image.decode()
      const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 480
      const ctx = canvas.getContext('2d'), stream = canvas.captureStream(30); window.__streams.push(stream)
      const draw = () => { ctx.fillStyle = '#bfc4c0'; ctx.fillRect(0, 0, 640, 480); const w = 480 * image.width / image.height; ctx.drawImage(image, (640 - w) / 2 + window.__shift, 0, w, 480); if (stream.getVideoTracks()[0].readyState === 'live') requestAnimationFrame(draw) }
      draw(); await new Promise(resolve => setTimeout(resolve, window.__delay)); return stream
    }
    window.__pose = (x, y = .4, point = false) => {
      const p = Array.from({ length: 21 }, () => ({ x, y: y + .12 })); p[0] = { x, y: y + .16 }
      for (const [base, dx] of [[5, -.05], [9, 0], [13, .04], [17, .08]]) { p[base] = { x: x + dx, y: y + .06 }; p[base + 1] = { x: x + dx, y }; p[base + 2] = { x: x + dx, y: y + .04 }; p[base + 3] = { x: x + dx, y: y + .12 } }
      p[4] = { x: x - .07, y: y + .11 }; if (point) p[8] = { x: x - .05, y: y - .08 }; return p
    }
    window.__override = value => { const seq = ++window.__seq; window.__scarfWorker.postMessage({ type: 'qa-input', value: { ...value, qaSequence: seq } }); return seq }
    window.__pointAt = (x, y) => {
      const video = document.querySelector('.scarf-video'), rect = document.querySelector('.scarf-page').getBoundingClientRect()
      const aspect = rect.width / rect.height, source = video.videoWidth / video.videoHeight
      const tx = 1 - (x - rect.left) / rect.width, ty = (y - rect.top) / rect.height
      const p = window.__pose(.5, .35, true), tip = { ...p[8] }
      return window.__override({ landmarks: [p.map(a => ({ x: a.x + tx - tip.x, y: ty + (a.y - tip.y) * (ty > .65 ? -1 : 1) }))] })
    }
  }, { denied })
  await page.goto(origin + '/#scarf'); await page.waitForFunction(() => !!window.__scarfQA)
  return { page, context, errors }
}
const peek = page => page.evaluate(() => __scarfQA.peek())
const live = page => page.waitForFunction(() => document.querySelector('.scarf-page').dataset.camera === 'live', {}, { timeout: 45000 })
const track = page => page.evaluate(() => ({ state: __streams.at(-1)?.getVideoTracks()[0]?.readyState, requests: __requests, time: document.querySelector('.scarf-video').currentTime }))
async function hold(page, value, duration = 300) {
  const seq = await page.evaluate(value => __override(value), value)
  await page.waitForFunction(({ seq, duration }) => window.__seen?.seq === seq && __seen.last - __seen.first >= duration, { seq, duration }, { timeout: 10000 })
}
async function point(page, selector) {
  const box = await page.locator(selector).boundingBox(); assert.ok(box)
  await page.evaluate(p => __pointAt(p.x, p.y), { x: box.x + box.width / 2, y: box.y + box.height / 2 })
  await page.waitForTimeout(1500)
}
try {
  console.log('Checking real local hand and face inference')
  {
    const { page, context, errors } = await setup()
    const real = await page.evaluate(() => new Promise(async resolve => {
      const images = []
      for (const path of ['/__scarf_portrait.jpg', '/__scarf_hands.jpg', '/__scarf_hands.jpg']) { const image = new Image(); image.src = path; await image.decode(); images.push(image) }
      const worker = new Worker('/vision/scarf-vision-worker.js'), frames = [], messages = []; let index = 0
      const timer = setTimeout(() => { worker.terminate(); resolve({ timeout: true, messages }) }, 45000)
      const send = async () => { const image = images[index], scale = Math.min(1, 640 / Math.max(image.width, image.height)); const bitmap = await createImageBitmap(image, { resizeWidth: Math.round(image.width * scale), resizeHeight: Math.round(image.height * scale) }); worker.postMessage({ type: 'frame', image: bitmap, timestamp: 1000 + index * 500 }, [bitmap]) }
      worker.onmessage = event => { const data = event.data; if (data.type === 'result') { frames.push({ hands: data.landmarks.length, face: !!data.face, duration: data.duration }); if (++index < images.length) void send(); else { clearTimeout(timer); worker.terminate(); resolve({ messages, frames }) } } else { messages.push(data); if (data.type === 'ready') void send() } }
      worker.onerror = event => { event.preventDefault(); clearTimeout(timer); worker.terminate(); resolve({ error: event.message }) }; worker.postMessage({ type: 'init' })
    }))
    assert.ok(!real.timeout && !real.error, JSON.stringify(real)); assert.ok(real.frames[0].face); assert.ok(real.frames.slice(1).some(f => f.hands === 2), JSON.stringify(real))
    results.push({ test: 'real matching local MediaPipe models detect face and both hands', ...real })
    assert.deepEqual(errors, []); await context.close()
  }
  console.log('Checking index yarn selection, bilateral motion, finish and face-following fit')
  {
    const { page, context, errors } = await setup()
    assert.equal(await page.locator('.workshop-example').count(), 17)
    assert.equal(await page.locator('.workshop-example').nth(7).getAttribute('data-example'), 'snow')
    assert.equal(await page.locator('.workshop-example').nth(8).getAttribute('data-example'), 'water-touch')
    await page.screenshot({ path: join(output, 'desktop-preview.png') })
    await page.locator('.scarf-start').click(); await live(page)
    await page.waitForFunction(() => !!__scarfQA.peek().neck)
    await page.locator('#scarf-category-yarn').click()
    await point(page, '[data-color="#bb6170"]'); assert.deepEqual((await peek(page)).colors, ['#bb6170'])
    await point(page, '.scarf-multi'); await point(page, '[data-color="#668fa9"]')
    assert.deepEqual((await peek(page)).colors.sort(), ['#668fa9', '#bb6170'])
    await page.waitForTimeout(900); assert.equal((await peek(page)).colors.length, 2)
    const fists = (a, b) => page.evaluate(([a, b]) => [__pose(a), __pose(b)], [a, b])
    await hold(page, { landmarks: await fists(.3, .7) })
    for (let i = 0; i < 6; i++) await hold(page, { landmarks: await fists(i % 2 ? .3 : .22, i % 2 ? .7 : .78) })
    let knitted = await peek(page); assert.ok(knitted.rows.length >= 5, JSON.stringify(knitted))
    assert.deepEqual(knitted.rows[0].colors.sort(), ['#668fa9', '#bb6170'])
    const count = knitted.rows.length; await page.waitForTimeout(800); assert.equal((await peek(page)).rows.length, count)
    await hold(page, { landmarks: [] })
    await point(page, '.scarf-multi'); await point(page, '[data-color="#d6b85f"]')
    await hold(page, { landmarks: [] })
    await page.locator('#scarf-category-knit').click()
    for (let i = 0; i < 35; i++) await page.locator('.scarf-manual').click()
    knitted = await peek(page); assert.equal(knitted.rows.at(-1).colors[0], '#d6b85f'); assert.equal(knitted.rows[0].colors.length, 2)
    // Exercise the actual hand-motion -> stitch path for every gauge and mode.
    for (const [weight, kind] of [[.6, 'length'], [1, 'length'], [1.6, 'length'], [.6, 'width'], [1.6, 'width']]) {
      await hold(page, { landmarks: [] })
      await page.locator(`[data-scarf-choice="scarf-weight"][data-value="${weight}"]`).click()
      await page.locator(`[data-scarf-choice="scarf-direction"][data-value="${kind}"]`).click()
      const start = await peek(page), beforeLength = Number(await page.locator('.scarf-length').innerText())
      await hold(page, { landmarks: await fists(.3, .7) })
      await hold(page, { landmarks: await fists(.23, .77) })
      const after = await peek(page), added = after.rows.slice(start.rows.length)
      assert.ok(added.length > 0, `${weight}/${kind}: hand motion creates a row`)
      assert.ok(added.every(row => row.weight === weight && row.kind === kind))
      const length = Number(await page.locator('.scarf-length').innerText())
      assert.ok(Math.abs(length - beforeLength - (kind === 'length' ? added.length * weight * 2 : 0)) < .01)
      assert.match(await page.locator('.scarf-feedback').innerText(), kind === 'length' ? /길이 \+/ : /폭 \+/)
    }
    await hold(page, { landmarks: [] })
    await page.screenshot({ path: join(output, 'desktop-knitting.png') })
    await point(page, '.scarf-finish'); assert.equal((await peek(page)).finished, true)
    const finishedRows = (await peek(page)).rows.length
    await hold(page, { landmarks: await fists(.3, .7) }); await hold(page, { landmarks: await fists(.22, .78) })
    assert.equal((await peek(page)).rows.length, finishedRows)
    await hold(page, { landmarks: [] })
    const before = (await peek(page)).neck; await page.evaluate(() => __shift = 55); await page.waitForTimeout(1700)
    const after = (await peek(page)).neck; assert.ok(after.x < before.x - 50, JSON.stringify({ before, after }))
    await page.screenshot({ path: join(output, 'desktop-wearing.png') })
    await page.mouse.move(700, 500); await page.mouse.down(); await page.mouse.move(735, 530); await page.mouse.up()
    assert.ok((await peek(page)).manualNeck); await page.locator('.scarf-auto-fit').click(); assert.equal((await peek(page)).manualNeck, null)
    const download = page.waitForEvent('download'); await page.locator('.scarf-save').click(); await (await download).saveAs(join(output, 'saved-wearing.png'))
    await page.locator('.scarf-resume').click(); assert.equal((await peek(page)).rows.length, finishedRows)
    await openExample(page, 'water-touch'); assert.equal((await track(page)).state, 'ended')
    await openExample(page, 'scarf'); assert.equal((await peek(page)).rows.length, finishedRows)
    await page.evaluate(() => __delay = 900); await page.locator('.scarf-camera').click(); await page.waitForTimeout(100); await openExample(page, 'fireworks'); await page.waitForTimeout(1200)
    assert.equal((await track(page)).state, 'ended'); assert.equal((await peek(page)).camera, 'off')
    results.push({ test: 'index dwell and multicolor, two-fist alternating strokes, frozen completion, real face motion, manual fitting, PNG save, tab cleanup and pending-camera cancellation', rows: finishedRows, faceBefore: before, faceAfter: after })
    assert.deepEqual(errors, []); await context.close()
  }
  console.log('Checking camera retention and recovery when model or worker fails')
  for (const brokenWorker of [false, true]) {
    const { page, context, errors } = await setup({ missingHand: !brokenWorker, brokenWorker })
    await page.locator('.scarf-start').click()
    await page.waitForFunction(() => ['partial', 'untracked'].includes(__scarfQA.peek().camera), {}, { timeout: 45000 })
    const before = await track(page); await page.waitForTimeout(1200); const after = await track(page)
    assert.equal(after.state, 'live'); assert.equal(after.requests, 1); assert.ok(after.time > before.time + .5)
    await page.unroute('**/vision/models/hand_landmarker.task'); await page.unroute('**/vision/scarf-vision-worker.js')
    await page.locator('.scarf-retry').click(); await live(page)
    assert.equal((await track(page)).requests, 1)
    results.push({ test: brokenWorker ? 'worker crash retry keeps camera live' : 'missing hand model retains face and camera, recovers in place' })
    assert.deepEqual(errors, []); await context.close()
  }
  console.log('Checking mobile layout, custom colors and camera-denied manual workflow')
  {
    const { page, context, errors } = await setup({ mobile: true, denied: true })
    await page.screenshot({ path: join(output, 'mobile-preview.png') })
    await page.locator('.scarf-start').tap(); await page.waitForFunction(() => document.querySelector('.scarf-feedback').textContent.includes('권한이 필요'))
    await page.locator('#scarf-category-yarn').tap()
    await page.locator('.scarf-custom').fill('#123456'); await page.locator('.scarf-add-color').tap()
    assert.deepEqual((await peek(page)).colors, ['#123456'])
    const tray = await page.locator('.scarf-tray').boundingBox(); assert.ok(tray.x >= 0 && tray.x + tray.width <= 391)
    await page.locator('#scarf-category-stitch').tap()
    await page.locator('.scarf-wood').fill('#446644'); assert.equal((await peek(page)).wood, '#446644')
    await page.locator('#scarf-category-knit').tap()
    for (let i = 0; i < 16; i++) await page.locator('.scarf-manual').tap()
    await page.screenshot({ path: join(output, 'mobile-knitting.png') })
    await page.locator('.scarf-finish').tap(); assert.equal((await peek(page)).finished, true)
    await page.screenshot({ path: join(output, 'mobile-wearing.png') })
    const fit = await page.locator('.scarf-fitting').boundingBox(); assert.ok(fit.x >= 0 && fit.x + fit.width <= 391)
    await page.locator('.scarf-resume').tap(); assert.equal((await peek(page)).rows.length, 16)
    await page.locator('.scarf-controls .tutorial-launch').tap(); assert.equal(await page.locator('#experience-tutorial').isVisible(), true)
    results.push({ test: 'mobile controls fit viewport, denied camera is recoverable, custom yarn/wood work, manual knit-finish-resume and tutorial', tray, fit })
    assert.deepEqual(errors, []); await context.close()
  }
  await writeFile(join(output, 'results.json'), JSON.stringify({ origin, results }, null, 2) + '\n')
  console.log(JSON.stringify({ origin, results }, null, 2))
} finally { await browser.close() }
