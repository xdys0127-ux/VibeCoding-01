import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { openExample } from './qa-example-navigation.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const output = join(root, '자료/MineCraft/검증')
const origin = process.env.MINE_QA_URL || 'https://localhost:5173'
await mkdir(output, { recursive: true })
const launch = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...launch, channel: 'chrome' }).catch(() => chromium.launch(launch))
const wait = (page, key, value) => page.waitForFunction(([key, value]) => document.querySelector('.mine-page').dataset[key] === String(value), [key, value], { timeout: 8000 })

async function setup({ mobile = false, deny = false, quick = false } = {}) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 760 }, hasTouch: mobile, ignoreHTTPSErrors: true,
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(({ deny, quick }) => {
    window.qa = { requests: 0, streams: [], workers: [], mouth: false, mouthX: .50, person: true }
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      const viewmodel = type === 'webgl2' && this.classList.contains('mine-viewmodel')
      return getContext.call(this, type, viewmodel ? { ...options, preserveDrawingBuffer: true } : options)
    }
    if (quick) {
      const supports = DOMTokenList.prototype.supports
      DOMTokenList.prototype.supports = function (token) { return token === 'ar' || supports.call(this, token) }
    }
    navigator.mediaDevices.getUserMedia = async () => {
      ++window.qa.requests
      if (deny) throw new DOMException('test permission', 'NotAllowedError')
      const video = document.createElement('canvas')
      video.width = 640; video.height = 480
      const ctx = video.getContext('2d')
      const stream = video.captureStream(30)
      window.qa.streams.push(stream)
      const paint = () => {
        if (stream.getTracks()[0].readyState !== 'live') return
        ctx.fillStyle = '#94afbd'; ctx.fillRect(0, 0, 640, 480)
        ctx.fillStyle = '#7994a7'; ctx.fillRect(0, 205, 640, 72)
        ctx.fillStyle = '#a4b088'; ctx.fillRect(0, 341, 640, 150)
        if (window.qa.person) {
          ctx.save()
          ctx.translate((window.qa.mouthX - .5) * 640, 0)
          ctx.fillStyle = '#dcab85'; ctx.fillRect(255, 125, 118, 125)
          ctx.fillStyle = '#50837d'; ctx.fillRect(242, 250, 142, 170)
          ctx.fillStyle = '#4b3837'; ctx.fillRect(274, 163, 11, 11); ctx.fillRect(339, 164, 11, 11)
          ctx.fillRect(302, 198, 36, window.qa.mouth ? 22 : 3)
          ctx.restore()
        }
        ctx.fillStyle = '#d2b075'; ctx.fillRect(72, 282, 83, 60)
        requestAnimationFrame(paint)
      }
      paint()
      return stream
    }
    const WorkerClass = window.Worker
    window.Worker = class {
      constructor(url, opts) {
        if (!String(url).includes('snow-vision-worker')) return new WorkerClass(url, opts)
        this.closed = false
        window.qa.workers.push(this)
      }
      postMessage(msg) {
        if (msg.type === 'init') window.qa.tasks = msg.tasks
        if (msg.image) msg.image.close()
        setTimeout(() => {
          if (this.closed) return
          if (msg.type === 'init') {
            this.onmessage({ data: { type: 'ready', available: { body: true, face: true, hands: false } } })
            return
          }
          const w = 64, h = 48, data = new Uint8Array(w * h)
          const offset = Math.round((window.qa.mouthX - .5) * w)
          if (window.qa.person) for (let y = 12; y < 42; y++) data.fill(255, y * w + 24 + offset, y * w + 39 + offset)
          const gap = window.qa.mouth ? .055 : .006
          const x = window.qa.mouthX
          this.onmessage({ data: {
            type: 'result', duration: 8, mask: { width: w, height: h, data },
            mouth: { upper: { x, y: .43 - gap / 2 }, lower: { x, y: .43 + gap / 2 }, left: { x: x - .032, y: .43 }, right: { x: x + .032, y: .43 } },
          } })
        })
      }
      terminate() { this.closed = true }
    }
  }, { deny, quick })
  await page.goto(origin + '/#minecraft')
  await page.getByRole('heading', { name: 'MineCraft' }).waitFor()
  return { page, errors }
}
const shot = (page, name) => page.screenshot({ path: join(output, name + '.png') })
const tool = (page, key) => page.locator(`.mine-slots [data-item="${key}"]`).click()
const crumbCenter = page => page.locator('.mine-cookie-crumbs').evaluate(canvas => {
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
  let weight = 0, x = 0
  for (let i = 3; i < pixels.length; i += 4) {
    if (!pixels[i]) continue
    weight += pixels[i]
    x += (((i - 3) / 4) % canvas.width) * pixels[i]
  }
  return x / weight / canvas.width
})
async function hit(page, x = .5, y = .5, delay = 480, touch = false) {
  const frame = await page.locator('.mine-playfield').boundingBox()
  const px = frame.x + x * frame.width, py = frame.y + y * frame.height
  if (touch) await page.touchscreen.tap(px, py)
  else await page.mouse.click(px, py)
  await page.waitForTimeout(delay)
}

try {
  {
    const { page, errors } = await setup()
    assert.equal(await page.locator('.workshop-example').count(), 17)
    assert.equal(await page.locator('.workshop-examples').isVisible(), false)
    assert.ok(await page.evaluate(async () => (await document.fonts.load('24px "Mona12"', 'MineCraft')).length > 0))
    assert.match(await page.locator('.mine-start h1').evaluate(el => getComputedStyle(el).fontFamily), /Mona12/)
    assert.equal(await page.locator('.mine-start .start-content').evaluate(el => getComputedStyle(el).borderRadius), '0px')
    await shot(page, '01-entry')
    await page.locator('.mine-start-camera').click()
    await wait(page, 'camera', 'live')
    await page.waitForFunction(() => document.querySelector('.mine-viewmodel').width > 300)
    assert.deepEqual(await page.evaluate(() => qa.tasks), ['body', 'face'])
    assert.equal(await page.locator('.mine-slots > *').count(), 9)
    assert.equal(await page.locator('.mine-hearts canvas[data-full=true]').count(), 10)
    assert.equal(await page.locator('.mine-hunger canvas[data-full=true]').count(), 10)
    await page.evaluate(() => { qa.person = false })
    await page.waitForTimeout(350)
    await page.evaluate(() => { qa.person = true })
    await page.waitForTimeout(250)
    await shot(page, '02-camera')
    await hit(page, .21, .29)
    await wait(page, 'hearts', 10)
    await hit(page, .5, .50, 174)
    await wait(page, 'hearts', 9)
    const maskedFlash = await page.locator('.mine-effects').evaluate(canvas => {
      const ctx = canvas.getContext('2d')
      const at = (x, y) => [...ctx.getImageData(canvas.width * x, canvas.height * y, 1, 1).data]
      return { inside: at(.55, .56), outside: at(.22, .40) }
    })
    assert.ok(maskedFlash.inside[0] > 240 && maskedFlash.inside[3] > 10 && maskedFlash.outside[3] === 0, JSON.stringify(maskedFlash))
    await shot(page, '03-hit')
    await page.waitForTimeout(325)
    await hit(page)
    await wait(page, 'hearts', 8)
    await wait(page, 'hunger', 9)
    await tool(page, 'cookie')
    await page.waitForTimeout(160)
    await page.evaluate(() => { qa.mouthX = .39; qa.mouth = true })
    await wait(page, 'hearts', 10)
    await wait(page, 'hunger', 10)
    assert.equal(await page.locator('.mine-cookie-count').textContent(), '3')
    await page.locator('.mine-cookie-crumbs').waitFor()
    const rightCrumbs = await crumbCenter(page)
    assert.ok(rightCrumbs > .57 && rightCrumbs < .65, `crumbs land at the tracked mouth: ${rightCrumbs}`)
    await page.locator('.mine-eat:enabled').waitFor()
    await page.evaluate(() => { qa.mouthX = .57 })
    await page.waitForTimeout(350)
    const leftCrumbs = await crumbCenter(page)
    assert.ok(leftCrumbs > .39 && leftCrumbs < .48, `crumbs stay attached as the face moves: ${leftCrumbs}`)
    await shot(page, '12-cookie-crumbs')
    assert.equal(await page.locator('.mine-cookie-count').textContent(), '3')
    await page.evaluate(() => { qa.mouth = false; qa.mouthX = .50 })
    await page.waitForTimeout(180)
    await page.evaluate(() => { qa.mouth = true })
    await page.waitForFunction(() => document.querySelector('.mine-cookie-count').textContent === '2')
    await page.evaluate(() => { qa.mouth = false })
    await page.locator('.mine-eat:enabled').waitFor()
    await tool(page, 'bow')
    const frame = await page.locator('.mine-playfield').boundingBox()
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2)
    await page.mouse.down()
    await page.waitForTimeout(730)
    await shot(page, '07-bow-drawn')
    await page.mouse.up()
    await wait(page, 'hearts', 8)
    await page.waitForTimeout(290)
    await tool(page, 'pick')
    await hit(page, .5, .50, 410)
    await shot(page, '08-pixel-cracks')
    await hit(page, .5, .50, 410)
    await hit(page, .5, .50, 180)
    await wait(page, 'finds', 1)
    await shot(page, '09-pixel-shatter')
    const cover = await page.locator('.mine-erasure').evaluate(canvas => {
      const ctx = canvas.getContext('2d')
      const at = (x, y) => [...ctx.getImageData(canvas.width * x, canvas.height * y, 1, 1).data]
      return { center: at(.5, .49), untouched: at(.20, .49) }
    })
    assert.ok(cover.center.every((channel, i) => Math.abs(channel - [121, 148, 167, 255][i]) < 7) && cover.untouched[3] === 0, JSON.stringify(cover))
    await page.waitForTimeout(420)
    await shot(page, '10-erasure')
    for (let i = 0; i < 3; i++) await hit(page, .80, .65, 410)
    await wait(page, 'finds', 2)
    await page.locator('.mine-bag-open').click()
    assert.equal(await page.locator('.mine-find-list button').count(), 2)
    await shot(page, '04-inventory')
    await page.locator('.mine-screen-place').click()
    await hit(page, .28, .51, 50)
    assert.equal(await page.locator('.mine-placements canvas').count(), 1)
    await tool(page, 'sword')
    await hit(page)
    await wait(page, 'hearts', 8)
    await page.locator('.mine-restore').click()
    await page.locator('.mine-erasure').waitFor({ state: 'hidden' })
    for (let i = 0; i < 8; i++) await hit(page)
    await wait(page, 'phase', 'dead')
    assert.equal(await page.locator('#mine-death-title').textContent(), 'You Died!')
    assert.match(await page.locator('#mine-death-title').evaluate(el => getComputedStyle(el).fontFamily), /Mona12/)
    assert.equal(await page.locator('.mine-death-cause').textContent(), '검에 맞아 쓰러졌어요.')
    assert.equal(await page.locator('.mine-hud').evaluate(el => el.inert), true)
    const [primary, secondary] = await Promise.all(['.mine-respawn', '.mine-menu'].map(selector => page.locator(selector).boundingBox()))
    assert.ok(primary.y + primary.height < secondary.y && primary.x === secondary.x && primary.width === secondary.width)
    assert.equal(await page.locator('.mine-death-tint').evaluate(el => getComputedStyle(el).opacity), '0.3')
    assert.equal(await page.locator('.mine-death-tint').evaluate(el => getComputedStyle(el).mixBlendMode), 'multiply')
    assert.match(await page.locator('.mine-backdrop').evaluate(el => getComputedStyle(el).filter), /blur/)
    assert.equal(await page.evaluate(() => qa.streams[0].getTracks()[0].readyState), 'live')
    await shot(page, '05-death')
    await page.locator('.mine-respawn').click()
    await wait(page, 'hearts', 10)
    await openExample(page, 'rubber-face')
    assert.equal(await page.evaluate(() => qa.streams[0].getTracks()[0].readyState), 'ended')
    assert.ok(await page.evaluate(() => qa.workers.every(worker => worker.closed)))
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS live mouth tracking, single consumption per opening, attached crumbs, pixel HUD, combat and placement')
  }
  {
    const { page, errors } = await setup({ mobile: true, deny: true, quick: true })
    await page.locator('.mine-start-camera').tap()
    await page.waitForFunction(() => document.querySelector('.mine-feedback').textContent.includes('권한을 허용'))
    await page.locator('.mine-start-demo').tap()
    await wait(page, 'phase', 'playing')
    await hit(page, .5, .5, 480, true)
    await wait(page, 'hearts', 9)
    await tool(page, 'cookie')
    await page.locator('.mine-eat').tap()
    await wait(page, 'hearts', 10)
    await page.locator('.mine-eat:enabled').waitFor()
    await tool(page, 'pick')
    for (let i = 0; i < 3; i++) await hit(page, .5, .5, 410, true)
    await page.locator('.mine-bag-open').tap()
    await page.locator('.mine-ar-open').tap()
    await page.waitForFunction(() => !document.querySelector('.mine-quicklook').hidden ||
      document.querySelector('.mine-bag-note').textContent.includes('만들지 못했'), null, { timeout: 12000 })
    assert.equal(await page.locator('.mine-quicklook').isVisible(), true, await page.locator('.mine-bag-note').innerText())
    const signature = await page.locator('.mine-quicklook').evaluate(async link => {
      const bytes = new Uint8Array(await (await fetch(link.href)).arrayBuffer())
      return [...bytes.slice(0, 4)]
    })
    assert.deepEqual(signature, [80, 75, 3, 4])
    await page.locator('.mine-screen-place').tap()
    await hit(page, .31, .45, 80, true)
    await shot(page, '06-mobile')
    assert.equal(await page.locator('.mine-placements canvas').count(), 1)
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    assert.deepEqual(errors, [])
    await page.close()
    console.log('PASS mobile fallback, touch controls, exported Quick Look archive and tap placement')
  }
  {
    const page = await browser.newPage({ ignoreHTTPSErrors: true })
    await page.goto(origin + '/#minecraft')
    const areas = await page.evaluate(async () => {
      const { createMineScene } = await import('/src/mine-scene.ts')
      const { mineCookieFrame } = await import('/src/mine-cookie.ts')
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl2', { alpha: true, preserveDrawingBuffer: true })
      const scene = createMineScene(canvas)
      scene.resize(880, 680)
      const mouth = { point: { x: .61, y: .42 }, span: .09, angle: 0 }
      return [360, 450, 660, 830].map(time => {
        scene.draw('cookie', null, null, time, true, true, null, { ...mineCookieFrame(time), mouth }, false)
        const width = Math.round(canvas.width * .13), height = Math.round(canvas.height * .072)
        const data = new Uint8Array(width * height * 4)
        gl.readPixels(Math.round(canvas.width * .545), Math.round(canvas.height * .57), width, height, gl.RGBA, gl.UNSIGNED_BYTE, data)
        let opaque = 0
        for (let i = 3; i < data.length; i += 4) if (data[i] > 180) opaque++
        return opaque
      })
    })
    assert.ok(areas[0] > areas[1] && areas[1] > areas[2] && areas[2] > 50 && areas[3] < 10, JSON.stringify(areas))
    await page.close()
    console.log('PASS full cookie and three successively smaller bite stages rendered at the mouth')
  }
  {
    const page = await browser.newPage({ ignoreHTTPSErrors: true })
    await page.route('**/__mine_portrait.jpg', route => route.fulfill({ path: join(root, '자료/Snow/검증/portrait.jpg') }))
    await page.goto(origin + '/#minecraft')
    const result = await page.evaluate(async () => {
      const portrait = new Image()
      portrait.src = '/__mine_portrait.jpg'
      await portrait.decode()
      const worker = new Worker('/vision/snow-vision-worker.js')
      return await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => { worker.terminate(); reject(new Error('MediaPipe timed out')) }, 45000)
        worker.onmessage = async ({ data }) => {
          if (data.type === 'ready') {
            const bitmap = await createImageBitmap(portrait, { resizeWidth: 410, resizeHeight: 512 })
            worker.postMessage({ type: 'frame', image: bitmap, timestamp: 1000 }, [bitmap])
          }
          if (data.type === 'result' || data.type === 'error') {
            clearTimeout(timeout); worker.terminate()
            const coverage = data.mask?.data.reduce((total, pixel) => total + Number(pixel >= 155), 0) / data.mask?.data.length
            resolve({ coverage, mouth: !!data.mouth, error: data.message })
          }
        }
        worker.postMessage({ type: 'init', tasks: ['body', 'face'] })
      })
    })
    assert.ok(result.coverage > .05 && result.coverage < .9 && result.mouth, JSON.stringify(result))
    await page.close()
    console.log('PASS local MediaPipe person mask and mouth landmarks on a portrait')
  }
} finally { await browser.close() }
