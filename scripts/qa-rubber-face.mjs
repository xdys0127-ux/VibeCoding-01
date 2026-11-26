import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const output = join(root, '자료/고무 인간/검증')
const origin = 'https://workshop.test'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' }
const fixtures = {
  '/qa-rubber-portrait.jpg': '자료/Snow/검증/portrait.jpg',
  '/qa-rubber-hands.jpg': '자료/WaterTouch/검증/right_hands.jpg',
}
await mkdir(output, { recursive: true })
const launch = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...launch, channel: 'chrome' }).catch(() => chromium.launch(launch))

async function setup({ width = 960, height = 720, mobile = false, denied = false, realWorker = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: mobile, serviceWorkers: 'block' })
  await context.route(origin + '/**', async route => {
    const name = decodeURIComponent(new URL(route.request().url()).pathname)
    if (realWorker && fixtures[name]) return route.fulfill({ path: join(root, fixtures[name]), contentType: 'image/jpeg' })
    const base = join(root, 'dist'), file = resolve(base, name === '/' ? 'index.html' : name.slice(1))
    if (!file.startsWith(base + '/')) return route.fulfill({ status: 403 })
    try { await route.fulfill({ body: await readFile(file), contentType: types[extname(file)] ?? 'application/octet-stream' }) }
    catch { await route.fulfill({ status: 404 }) }
  })
  await context.addInitScript(({ denied, realWorker }) => {
    const oval = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
    const points = Array.from({ length: 468 }, () => ({ x: .5, y: .49 }))
    oval.forEach((id, i) => {
      const angle = -Math.PI / 2 + i / oval.length * Math.PI * 2
      points[id] = { x: .5 + Math.cos(angle) * .24, y: .49 + Math.sin(angle) * .28 }
    })
    window.qa = { points, hand: [], streams: [], workers: [], requests: 0, delay: 0, availability: { face: true, hands: true }, faceSeen: true }
    const makeHand = (x, y, closed, label) => {
      const points = Array.from({ length: 21 }, () => ({ x, y: y + .08 }))
      points[0] = { x, y: y + .18 }
      points[9] = { x, y: y + .08 }
      points[5] = { x: x - .04, y: y + .06 }
      points[17] = { x: x + .04, y: y + .08 }
      const gap = closed ? .005 : .045
      points[4] = { x: x - gap, y }
      points[8] = { x: x + gap, y }
      return { points, label }
    }
    window.qa.setHand = (x, y, closed) => { window.qa.hand = [makeHand(x, y, closed, 'Right')] }
    window.qa.setHands = (...hands) => { window.qa.hand = hands.map(args => makeHand(...args)) }
    navigator.mediaDevices.getUserMedia = async () => {
      window.qa.requests++
      if (denied) throw new DOMException('Denied in browser test', 'NotAllowedError')
      const images = realWorker ? await Promise.all(['/qa-rubber-portrait.jpg', '/qa-rubber-hands.jpg'].map(async path => {
        const image = new Image()
        image.src = path
        await image.decode()
        return image
      })) : []
      const source = document.createElement('canvas')
      source.width = 640
      source.height = 480
      const ctx = source.getContext('2d')
      const stream = source.captureStream(30)
      window.qa.streams.push(stream)
      ctx.setTransform(-640, 0, 0, 480, 640, 0)
      const ellipse = (x, y, rx, ry, color) => {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
        ctx.fill()
      }
      const paint = () => {
        ctx.fillStyle = '#25264b'
        ctx.fillRect(0, 0, 1, 1)
        if (images.length) {
          const image = images[window.qa.clip ?? 0]
          const ratio = image.width / image.height * 480 / 640
          const w = Math.min(1, ratio), h = Math.min(1, 1 / ratio)
          ctx.drawImage(image, (1 - w) / 2, (1 - h) / 2, w, h)
        } else {
          ctx.fillStyle = '#427372'
          ctx.fillRect(.23, .28, .014, .42)
          ctx.fillRect(.748, .28, .014, .42)
          const expressive = window.qa.expressive
          ellipse(.5, .49, .24, .28, expressive ? '#f2aa77' : '#c88968')
          ellipse(.4, .44, .033, .046, '#272435')
          ellipse(.6, .44, .033, .046, expressive ? '#f63bd5' : '#27def3')
          ellipse(.5, expressive ? .66 : .608, .063, expressive ? .042 : .027, '#873c4d')
          for (const hand of window.qa.hand) {
            const tip = hand.points[8]
            ellipse(tip.x, tip.y + .038, .021, .024, '#58ff69')
          }
        }
        if (stream.getTracks()[0].readyState === 'live') requestAnimationFrame(paint)
      }
      paint()
      await new Promise(r => setTimeout(r, window.qa.delay))
      return stream
    }
    const NativeWorker = window.Worker
    if (realWorker) {
      window.qa.inference = []
      window.Worker = class extends NativeWorker {
        constructor(url, options) {
          super(url, options)
          if (String(url).endsWith('/rubber-face-worker.js')) this.addEventListener('message', ({ data }) => {
            if (data.type === 'result') {
              window.qa.inference.push({ available: data.available, face: !!data.face?.length, hands: data.hands.length })
              if (data.face?.length) window.qa.nose = data.face[1]
            }
          })
        }
      }
      return
    }
    window.Worker = class {
      constructor(url, options) {
        if (!String(url).endsWith('/rubber-face-worker.js')) return new NativeWorker(url, options)
        window.qa.workers.push(this)
        this.closed = false
      }
      postMessage(data) {
        const state = window.qa
        if (data.type === 'init') {
          this.available = { ...state.availability }
          setTimeout(() => { if (!this.closed) this.onmessage({ data: { type: 'ready', available: { ...this.available } } }) })
        } else {
          data.image.close()
          this.available.hands &&= state.availability.hands
          this.available.face &&= state.availability.face
          const result = { type: 'result', available: { ...this.available }, hands: this.available.hands ? state.hand : [], face: state.faceSeen ? points : null, duration: 8 }
          setTimeout(() => { if (!this.closed) this.onmessage({ data: result }) })
        }
      }
      terminate() { this.closed = true }
    }
  }, { denied, realWorker })
  const page = await context.newPage(), errors = []
  page.setDefaultTimeout(12000)
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin + '/#rubber-face')
  await page.getByRole('heading', { name: '고무 인간' }).waitFor()
  return { page, context, errors }
}

async function state(page, key, value, timeout = 6500) {
  try {
    await page.waitForFunction(([key, value]) => document.querySelector('.rubber-page').dataset[key] === value, [key, value], { timeout })
  } catch (error) {
    const actual = await page.locator('.rubber-page').getAttribute('data-' + key)
    throw new Error(`Expected ${key}=${value}, got ${actual}. ${await page.locator('.rubber-feedback').textContent()}`, { cause: error })
  }
}
const hand = (page, x, y, closed) => page.evaluate(args => window.qa.setHand(...args), [x, y, closed])
const hands = (page, ...poses) => page.evaluate(args => window.qa.setHands(...args), poses)
const shoot = (page, name) => page.screenshot({ path: join(output, name + '.png') })
async function colors(page, screenshot, locations) {
  return page.evaluate(async ({ data, locations }) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + data
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0)
    return locations.map(([x, y]) => Array.from(ctx.getImageData(Math.round(x * img.width), Math.round(y * img.height), 1, 1).data))
  }, { data: screenshot.toString('base64'), locations })
}
const cyan = ([r, g, b]) => r < 95 && g > 175 && b > 185
const darkEye = pixel => pixel.slice(0, 3).every(channel => channel < 65)
const sameColor = (a, b) => a.every((channel, i) => Math.abs(channel - b[i]) <= 6)

try {
  {
    const { page, context, errors } = await setup()
    assert.equal(await page.locator('.workshop-example').count(), 17)
    assert.equal(await page.locator('.workshop-examples').isVisible(), false)
    await shoot(page, '01-start')
    await page.locator('.rubber-start-camera').click()
    await state(page, 'camera', 'live')
    await page.waitForFunction(() => document.querySelector('.rubber-feedback').textContent.includes('엄지'))
    const before = await shoot(page, '02-camera-rest')
    const [beforeEye] = await colors(page, before, [[.6, .44]])
    assert.ok(cyan(beforeEye), 'camera feature starts at the mirrored eye')

    await hand(page, .6, .44, true)
    await page.waitForTimeout(200)
    await state(page, 'elastic', 'idle')
    await hand(page, .9, .4, false)
    await page.waitForTimeout(120)
    await hand(page, .9, .4, true)
    await page.waitForTimeout(120)
    await hand(page, .6, .44, true)
    await page.waitForTimeout(120)
    await state(page, 'elastic', 'idle')

    await hand(page, .6, .44, false)
    await page.waitForTimeout(170)
    await hand(page, .6, .44, true)
    await state(page, 'elastic', 'held')
    const background = [[.237, .49], [.755, .44]]
    const [back, front] = await colors(page, before, background)
    await hand(page, .625, .44, true)
    await page.waitForTimeout(165)
    const [smallBack, smallFront] = await colors(page, await page.screenshot(), background)
    assert.ok(sameColor(back, smallBack) && sameColor(front, smallFront), 'a small pull keeps both nearby background edges sharp and in place')
    await hand(page, .73, .455, true)
    await page.waitForTimeout(200)
    await hand(page, .86, .47, true)
    await page.waitForTimeout(250)
    await state(page, 'elastic', 'held')
    const stretched = await shoot(page, '03-camera-stretched')
    const [originalEye, movingEye, backAfter, otherEye] = await colors(page, stretched, [[.6, .44], [.86, .47], background[0], [.4, .44]])
    assert.ok(!cyan(originalEye), `the unwarped eye is obscured: ${originalEye}`)
    assert.ok(sameColor(beforeEye, movingEye), `grabbed eye follows the pinch without changing its color: ${movingEye}`)
    assert.ok(sameColor(back, backAfter), 'a long pull keeps the background behind the fixed side sharp')
    assert.ok(darkEye(otherEye), 'the feature farther from the pinch stays in place')

    await page.evaluate(() => { window.qa.expressive = true })
    await page.waitForTimeout(175)
    const [liveEye, liveMouth, liveSkin] = await colors(page, await page.screenshot(), [[.86, .47], [.5, .66], [.47, .31]])
    assert.ok(sameColor(liveEye, [246, 59, 213, 255]), `held texture follows the live frame: ${liveEye}`)
    assert.ok(sameColor(liveMouth, [135, 60, 77, 255]), `mouth opens live outside the pinch: ${liveMouth}`)
    assert.ok(sameColor(liveSkin, [242, 170, 119, 255]), `unaffected skin keeps the live brightness: ${liveSkin}`)
    await page.evaluate(() => { window.qa.expressive = false })

    await hand(page, .86, .47, false)
    await state(page, 'elastic', 'returning')
    await state(page, 'elastic', 'idle')
    assert.equal(await page.locator('.rubber-overlay').isVisible(), false)
    const restored = await shoot(page, '04-camera-restored')
    assert.ok(cyan((await colors(page, restored, [[.6, .44]]))[0]), 'original eye returns to the start position')

    await hands(page, [.4, .44, false, 'Left'], [.6, .44, false, 'Right'])
    await page.waitForTimeout(155)
    await hands(page, [.6, .44, true, 'Right'], [.4, .44, true, 'Left'])
    await state(page, 'elastic', 'held')
    await hands(page, [.28, .45, true, 'Left'], [.72, .45, true, 'Right'])
    await page.waitForTimeout(160)
    await hands(page, [.86, .46, true, 'Right'], [.14, .46, true, 'Left'])
    await page.waitForTimeout(220)
    const [twoLeft, twoRight] = await colors(page, await shoot(page, '07-two-hand-stretch'), [[.14, .46], [.86, .46]])
    assert.ok(darkEye(twoLeft) && cyan(twoRight), `both grips track simultaneously: ${twoLeft} and ${twoRight}`)
    await hands(page, [.14, .46, false, 'Left'], [.88, .455, true, 'Right'])
    await page.waitForTimeout(730)
    await state(page, 'elastic', 'held')
    const [returnedLeft, stillHeldRight] = await colors(page, await page.screenshot(), [[.4, .44], [.88, .455]])
    assert.ok(darkEye(returnedLeft) && cyan(stillHeldRight), 'releasing one hand returns its side while the other keeps pulling')
    await hands(page, [.88, .455, false, 'Right'])
    await state(page, 'elastic', 'returning')
    await state(page, 'elastic', 'idle')

    await page.evaluate(() => { window.qa.hand = [] })
    await page.waitForTimeout(140)
    await page.mouse.move(576, 317)
    await page.mouse.down()
    await page.mouse.move(465, 490)
    await state(page, 'elastic', 'held')
    await page.evaluate(() => { window.qa.faceSeen = false })
    await state(page, 'elastic', 'returning')
    await page.mouse.up()
    await state(page, 'elastic', 'idle')
    assert.equal(await page.evaluate(() => window.qa.streams[0].getTracks()[0].readyState), 'live')

    await page.evaluate(() => {
      window.qa.faceSeen = true
      window.qa.availability.hands = false
    })
    await state(page, 'camera', 'partial')
    await page.evaluate(() => { window.qa.availability.hands = true })
    await page.locator('.rubber-retry').click()
    await state(page, 'camera', 'live')
    assert.equal(await page.evaluate(() => window.qa.requests), 1)
    await page.evaluate(() => { location.hash = 'clover' })
    await page.locator('#panel-clover').waitFor()
    assert.equal(await page.evaluate(() => window.qa.streams[0].getTracks()[0].readyState), 'ended')
    assert.ok(await page.evaluate(() => window.qa.workers.every(worker => worker.closed)))
    await page.evaluate(() => { location.hash = 'rubber-face'; window.qa.delay = 350 })
    await page.locator('.rubber-start-camera').click()
    await state(page, 'camera', 'requesting')
    await page.evaluate(() => { location.hash = 'clover' })
    await page.waitForFunction(() => window.qa.streams[1]?.getTracks()[0].readyState === 'ended')
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS live color and expression, independent two-hand grips, sharp background, spring and camera recovery')
  }
  {
    const { page, context, errors } = await setup({ width: 390, height: 844, mobile: true, denied: true })
    await page.locator('.rubber-start-camera').tap()
    await page.waitForFunction(() => document.querySelector('.rubber-feedback').textContent.includes('권한을 허용'))
    await page.locator('.rubber-start-demo').tap()
    await state(page, 'mode', 'demo')
    const client = await context.newCDPSession(page)
    const touch = (type, point) => client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
    await touch('touchStart', { x: 244, y: 426 })
    await touch('touchMove', { x: 356, y: 533 })
    await state(page, 'elastic', 'held')
    await shoot(page, '05-mobile-stretched')
    await touch('touchEnd')
    await state(page, 'elastic', 'returning')
    await state(page, 'elastic', 'idle')
    await page.keyboard.press('Space')
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ArrowLeft')
    await state(page, 'elastic', 'held')
    await page.keyboard.press('Space')
    await state(page, 'elastic', 'idle')
    assert.equal(await page.evaluate(() => window.qa.requests), 1)
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS permission denial, camera-free touch and keyboard')
  }
  {
    const { page, context, errors } = await setup({ realWorker: true })
    const frames = []
    page.on('console', message => { if (message.type() === 'error') frames.push(message.text()) })
    await page.locator('.rubber-start-camera').click()
    await state(page, 'camera', 'live', 35000)
    await page.waitForFunction(() => window.qa.inference.some(frame => frame.face), null, { timeout: 15000 })
    const nose = await page.evaluate(() => window.qa.nose)
    await page.mouse.move(nose.x * 960, nose.y * 720)
    await page.mouse.down()
    await state(page, 'elastic', 'held')
    await page.mouse.move(nose.x * 960 + 170, nose.y * 720 + 65)
    await shoot(page, '06-portrait-stretched')
    await page.mouse.up()
    await state(page, 'elastic', 'idle')
    await page.evaluate(() => { window.qa.clip = 1 })
    await page.waitForFunction(() => window.qa.inference.some(frame => frame.hands === 2), null, { timeout: 15000 })
    await state(page, 'camera', 'live')
    assert.ok(await page.evaluate(() => window.qa.inference.every(({ available }) => available.hands && available.face)))
    assert.equal(await page.evaluate(() => window.qa.streams[0].getTracks()[0].readyState), 'live')
    assert.deepEqual(errors, [], frames.join('\n'))
    await context.close()
    console.log('PASS production worker detects a face and two hands from local camera fixtures')
  }
} finally { await browser.close() }
