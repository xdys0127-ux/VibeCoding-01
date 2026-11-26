import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { voyageIslands, voyageStampKey } from '../src/voyage-world.ts'
import { openExample } from './qa-example-navigation.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const output = join(root, '자료/픽셀 항해/검증')
const origin = 'https://workshop.test'
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg',
  '.png': 'image/png', '.wasm': 'application/wasm', '.woff2': 'font/woff2',
}
await mkdir(output, { recursive: true })
const options = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options))

async function setup({ width = 1440, height = 900, denied = false, real = false, passport = [] } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width < 700, acceptDownloads: true, serviceWorkers: 'block',
  })
  await context.route(origin + '/**', async route => {
    const pathname = decodeURIComponent(new URL(route.request().url()).pathname)
    if (pathname === '/qa-seafarer.jpg') {
      return route.fulfill({ path: join(root, '자료/Snow/검증/portrait.jpg'), contentType: 'image/jpeg' })
    }
    const path = resolve(dist, pathname === '/' ? 'index.html' : pathname.slice(1))
    if (!path.startsWith(dist + '/')) return route.fulfill({ status: 403 })
    try { await route.fulfill({ body: await readFile(path), contentType: types[extname(path)] || 'application/octet-stream' }) }
    catch { await route.fulfill({ status: 404 }) }
  })
  await context.addInitScript(({ denied, real, passport, voyageStampKey }) => {
    if (passport.length && !localStorage.getItem(voyageStampKey)) localStorage.setItem(voyageStampKey, JSON.stringify(passport))
    window.voyageQA = { streams: [], hands: [], requests: 0, workers: [] }
    const qa = window.voyageQA
    qa.fist = (x, y, closed = true) => {
      const points = Array.from({ length: 21 }, () => ({ x, y }))
      points[0] = { x, y: y + .09 }
      for (let j = 0; j < 4; j++) {
        const fx = x + (j - 1) * .014
        points[5 + j * 4] = { x: fx, y }
        points[6 + j * 4] = { x: fx, y: y - .042 }
        points[8 + j * 4] = { x: fx, y: y + (closed ? .018 : -.1) }
      }
      points[4] = { x: x + .08, y: y - .05 }
      return points
    }
    navigator.mediaDevices.getUserMedia = async () => {
      qa.requests++
      if (denied) throw new DOMException('Camera denied', 'NotAllowedError')
      const canvas = document.createElement('canvas')
      canvas.width = 640
      canvas.height = 480
      const ctx = canvas.getContext('2d'), stream = canvas.captureStream(24)
      const photo = new Image()
      photo.src = '/qa-seafarer.jpg'
      await photo.decode()
      function paint() {
        ctx.fillStyle = '#75a6a0'
        ctx.fillRect(0, 0, 640, 480)
        const h = 440, w = photo.width / photo.height * h
        ctx.drawImage(photo, (640 - w) / 2, 22, w, h)
        if (stream.getVideoTracks()[0].readyState === 'live') requestAnimationFrame(paint)
      }
      qa.streams.push(stream)
      paint()
      return stream
    }
    if (real) return
    const face = Array.from({ length: 478 }, () => ({ x: .5, y: .5 }))
    face[10] = { x: .5, y: .36 }
    face[33] = { x: .425, y: .46 }
    face[263] = { x: .575, y: .46 }
    face[234] = { x: .388, y: .49 }
    face[454] = { x: .612, y: .49 }
    face[152] = { x: .5, y: .64 }
    const Worker = window.Worker
    window.Worker = class {
      constructor(url, options) {
        this.photo = String(url).includes('rubber-face-worker')
        if (!this.photo && !String(url).includes('water-hand-worker')) return new Worker(url, options)
        this.closed = false
        qa.workers.push(this)
      }
      postMessage(data) {
        const available = { face: true, hands: true }
        if (data.type === 'frame') data.image.close()
        const result = data.type === 'init' ? { type: 'ready', available } : this.photo ?
          { type: 'result', available, face, hands: qa.hands.map(points => ({ points })), duration: 5 } :
          { type: 'result', landmarks: qa.hands, labels: ['Left', 'Right'], duration: 5 }
        setTimeout(() => { if (!this.closed) this.onmessage?.({ data: result }) }, 0)
      }
      terminate() { this.closed = true }
    }
  }, { denied, real, passport, voyageStampKey })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(origin + '/#voyage')
  await page.waitForFunction(() => document.querySelector('.voyage-scene')?.width !== 300)
  return { page, context, errors }
}

const bearing = async page => parseInt(await page.locator('.voyage-bearing').innerText(), 10)
const count = page => page.locator('.voyage-count').textContent()
const snapshot = (page, name) => page.screenshot({ path: join(output, name + '.png') })

async function sailTo(page, id) {
  const selector = `.voyage-map-island[data-island="${id}"]`
  const marker = page.locator(selector)
  if (await marker.getAttribute('aria-pressed') !== 'true') await marker.click()
  await page.evaluate(async ({ selector, id }) => {
    const marker = document.querySelector(selector), boat = document.querySelector('.voyage-map-boat')
    const events = { ArrowLeft: false, ArrowRight: false, ArrowUp: false }
    const send = (code, pressed) => {
      if (events[code] === pressed) return
      events[code] = pressed
      window.dispatchEvent(new KeyboardEvent(pressed ? 'keydown' : 'keyup', { key: code, code, cancelable: true }))
    }
    const angle = value => Math.atan2(Math.sin(value), Math.cos(value))
    const sleep = () => new Promise(resolve => setTimeout(resolve, 30))
    try {
      for (let i = 0; i < 440; i++) {
        if (marker.dataset.stamped === 'true') return
        const dx = parseFloat(marker.style.left) - parseFloat(boat.style.left)
        const dz = parseFloat(marker.style.top) - parseFloat(boat.style.top)
        const heading = Number(boat.style.transform.split('rotate(')[1]?.replace('rad)', '') ?? 0)
        const error = angle(Math.atan2(dx, -dz) - heading)
        send('ArrowLeft', error < -.095)
        send('ArrowRight', error > .095)
        if (Math.abs(error) < .085) send('ArrowUp', true)
        await sleep()
      }
      throw new Error('Could not reach ' + id)
    } finally {
      for (const code of Object.keys(events)) send(code, false)
    }
  }, { selector, id })
}

try {
  {
    const { page, context, errors } = await setup()
    assert.equal(await page.locator('.workshop-example').count(), 17)
    assert.equal(await page.locator('.workshop-examples').isVisible(), false)
    await snapshot(page, 'start-1440')
    await page.locator('.voyage-start-play').click()
    await page.keyboard.press('ArrowDown')
    assert.equal(await count(page), '0 / 7')
    assert.equal(await page.locator('.voyage-open-photo').isVisible(), false)
    await snapshot(page, 'third-1440')
    await page.keyboard.press('v')
    await page.locator('.voyage-wheel').waitFor()
    const wheel = await page.locator('.voyage-wheel').boundingBox()
    const before = await bearing(page)
    await page.mouse.move(wheel.x + wheel.width * .23, wheel.y + wheel.height * .51)
    await page.mouse.down()
    await page.mouse.move(wheel.x + wheel.width * .73, wheel.y + wheel.height * .38, { steps: 10 })
    await page.waitForTimeout(280)
    assert.ok((await bearing(page) - before + 360) % 360 > 3)
    await page.mouse.up()
    await snapshot(page, 'first-1440')
    await page.keyboard.press('v')

    for (const [index, island] of voyageIslands.entries()) {
      await sailTo(page, island.id)
      assert.equal(await page.locator('#voyage-arrived-title').textContent(), island.name)
      assert.equal(await page.locator('.voyage-island-description').textContent(), island.description)
      assert.equal(await count(page), `${index + 1} / 7`)
      assert.equal(await page.locator('.voyage-open-photo').isVisible(), index === 6)
      if (index === 0) await snapshot(page, 'first-stamp')
    }
    await page.locator('.voyage-passport').click()
    assert.equal(await page.locator('.voyage-log li[data-stamped=true]').count(), 7)
    await page.locator('.voyage-log-close').click()
    await page.reload()
    await page.locator('.voyage-start-play').click()
    await page.keyboard.press('ArrowDown')
    assert.equal(await count(page), '7 / 7')
    await page.locator('.voyage-open-photo').click()
    await page.waitForFunction(() => document.querySelector('.voyage-page').dataset.pirateFace === 'true')
    const shutter = page.locator('.voyage-shutter')
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.26, .51)] })
    await page.waitForFunction(() => document.querySelector('.voyage-page').dataset.pirateHook === 'true')
    await page.evaluate(() => { voyageQA.hands.push(voyageQA.fist(.73, .51)) })
    await page.waitForFunction(() => document.querySelector('.voyage-page').dataset.pirateHook === 'false')
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.26, .51, false)] })
    await page.waitForTimeout(180)
    assert.equal(await page.locator('.voyage-page').getAttribute('data-pirate-hook'), 'false')
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.26, .51)] })
    await page.waitForFunction(() => document.querySelector('.voyage-page').dataset.pirateHook === 'true')
    await shutter.click()
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.voyage-save').click()])
    assert.equal(download.suggestedFilename(), 'pixel-voyage-pirate.png')
    const png = await readFile(await download.path())
    assert.equal(png.subarray(1, 4).toString(), 'PNG')
    assert.ok(png.readUInt32BE(16) > 300 && png.readUInt32BE(20) > 200)
    await page.locator('.voyage-retake').click()
    await shutter.waitFor()
    await page.locator('.voyage-photo-close').click()
    assert.equal(await page.evaluate(() => voyageQA.streams[0].getVideoTracks()[0].readyState), 'ended')
    await page.locator('.voyage-camera').click()
    await page.waitForFunction(() => document.querySelector('.voyage-camera').getAttribute('aria-pressed') === 'true')
    await page.setViewportSize({ width: 844, height: 390 })
    await page.locator('.voyage-passport').click()
    const restart = page.getByRole('button', { name: '도장 지우고 다시 시작' })
    const restartBox = await restart.boundingBox()
    assert.ok(restartBox.y >= 0 && restartBox.y + restartBox.height <= 390)
    await restart.click()
    await page.locator('.voyage-start-camera').waitFor()
    assert.equal(await page.locator('.voyage-log').isVisible(), false)
    assert.equal(await count(page), '0 / 7')
    assert.equal(await page.locator('.voyage-open-photo').evaluate(button => button.hidden), true)
    assert.deepEqual(await page.locator('.voyage-map-boat').evaluate(node => [node.style.left, node.style.top]), ['50%', '50%'])
    assert.equal(await page.evaluate(() => voyageQA.streams.at(-1).getVideoTracks()[0].readyState), 'ended')
    assert.equal(await page.evaluate(key => localStorage.getItem(key), voyageStampKey), null)
    await page.reload()
    await page.locator('.voyage-start-play').click()
    assert.equal(await count(page), '0 / 7')
    await page.locator('.voyage-arrival').waitFor()
    assert.equal(await count(page), '1 / 7')
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS wheel drag, seven docks, AR and PNG download, persistent reset and first stamp after restart')
  }

  {
    const { page, context, errors } = await setup({ width: 390, height: 844 })
    await page.locator('.voyage-start-camera').tap()
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(() => document.querySelector('.voyage-preview-caption').textContent.includes('키를'))
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.67, .53), voyageQA.fist(.33, .53)] })
    await page.waitForFunction(() => document.querySelector('.voyage-preview-caption').textContent.includes('조타'))
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.67, .53), voyageQA.fist(.33, .66)] })
    await page.waitForFunction(() => parseInt(document.querySelector('.voyage-bearing').textContent, 10) > 5)
    await page.evaluate(() => { voyageQA.hands = [] })
    await page.waitForFunction(() => document.querySelector('.voyage-preview-caption').textContent.includes('키를'))
    await snapshot(page, 'first-390')
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.52, .5, false)] })
    await page.waitForTimeout(350)
    assert.equal(await page.locator('.voyage-sail').getAttribute('aria-pressed'), 'false')
    await sailTo(page, 'lantern')
    assert.equal(await count(page), '1 / 7')
    assert.equal(await page.locator('#voyage-arrived-title').textContent(), '등불섬')
    await page.locator('.voyage-departure-hint').waitFor()
    await page.waitForTimeout(350)
    assert.equal(await page.locator('.voyage-sail').getAttribute('aria-pressed'), 'false')
    const harborPosition = await page.locator('.voyage-map-boat').evaluate(node => [parseFloat(node.style.left), parseFloat(node.style.top)])
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.52, .5)] })
    await page.waitForTimeout(375)
    await page.evaluate(() => { voyageQA.hands = [voyageQA.fist(.52, .5, false)] })
    await page.locator('.voyage-arrival').waitFor({ state: 'hidden' })
    assert.equal(await page.locator('.voyage-sail').getAttribute('aria-pressed'), 'true')
    await page.waitForFunction(([x, z]) => {
      const { left, top } = document.querySelector('.voyage-map-boat').style
      return Math.hypot(parseFloat(left) - x, parseFloat(top) - z) > 3
    }, harborPosition)
    assert.equal(await count(page), '1 / 7')
    await page.getByRole('link', { name: '예제 홈으로' }).click()
    await page.locator('.workshop-home').waitFor()
    assert.equal(await page.evaluate(() => voyageQA.streams[0].getVideoTracks()[0].readyState), 'ended')
    assert.ok(await page.evaluate(() => voyageQA.workers.every(worker => worker.closed)))
    await openExample(page, 'voyage')
    assert.equal(await count(page), '1 / 7')
    assert.equal(await page.locator('.voyage-start').isVisible(), false)
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS mobile helm, automatic contact stamp, open-palm departure and camera shutdown')
  }

  {
    const { page, context, errors } = await setup({ width: 320, height: 568, denied: true })
    await page.locator('.voyage-start-camera').tap()
    await page.keyboard.press('ArrowDown')
    await page.waitForFunction(() => document.querySelector('.voyage-feedback').textContent.includes('권한'))
    const before = await bearing(page)
    await page.locator('.voyage-turn-right').tap()
    await page.waitForFunction(before => parseInt(document.querySelector('.voyage-bearing').textContent, 10) !== before, before)
    assert.ok(await page.locator('.voyage-controls').evaluate(node => node.scrollWidth <= node.clientWidth + 1))
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS permission denied with touch fallback at 320px')
  }

  {
    const { page, context, errors } = await setup({ real: true, passport: voyageIslands.map(island => island.id) })
    await page.locator('.voyage-start-play').click()
    await page.keyboard.press('ArrowDown')
    await page.locator('.voyage-open-photo').click()
    await page.waitForFunction(() => document.querySelector('.voyage-page').dataset.pirateFace === 'true', null, { timeout: 45000 })
    await snapshot(page, 'pirate-ar-1440')
    assert.equal(await page.locator('.voyage-shutter').isEnabled(), true)
    assert.deepEqual(errors, [])
    await context.close()
    console.log('PASS production MediaPipe face detection through the pirate photo UI')
  }
} finally {
  await browser.close()
}
