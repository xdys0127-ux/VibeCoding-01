import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { PerspectiveCamera, Vector3 } from 'three'
import { defaultStudioLayout, studioKey, studioPixels } from '../src/pixel-studio-state.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = join(root, '자료/픽셀 스튜디오/검증')
await mkdir(output, { recursive: true })
const url = (process.env.STUDIO_QA_URL ?? 'https://localhost:5173') + '/#pixel-studio'
const options = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options))

async function setup(width, height, denied = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 700 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(({ denied }) => {
    const qa = { streams: [], lenses: [], masks: [], shot: '', smallShot: '', cameraShot: '' }
    window.studioQA = qa
    const art = document.createElement('canvas')
    art.width = 640; art.height = 480
    const g = art.getContext('2d')
    function paint() {
      if (qa.cameraShot) {
        g.drawImage(clean, 0, 0)
        if (qa.cameraShot === 'prop') {
          g.drawImage(clean, 3, 0)
          g.fillStyle = '#4b9996'
          g.strokeStyle = '#4b9996'
          g.lineWidth = 14
          g.beginPath(); g.ellipse(374, 226, 43, 39, 0, 0, Math.PI * 2); g.stroke()
          g.beginPath(); g.roundRect(209, 158, 145, 155, [6, 6, 34, 34]); g.fill()
        }
        return
      }
      const background = g.createLinearGradient(0, 0, 640, 480)
      background.addColorStop(0, '#eee0c5'); background.addColorStop(1, '#dfc3a6')
      g.fillStyle = background; g.fillRect(0, 0, 640, 480)
      g.fillStyle = '#bca487'
      g.beginPath(); g.ellipse(328, 365, 127, 26, 0, 0, Math.PI * 2); g.fill()
      g.lineWidth = 25; g.strokeStyle = '#c26043'
      g.beginPath(); g.ellipse(403, 234, 56, 53, -.2, 0, Math.PI * 2); g.stroke()
      const glaze = g.createLinearGradient(216, 130, 400, 350)
      glaze.addColorStop(0, '#eb9468'); glaze.addColorStop(.6, '#cd593e'); glaze.addColorStop(1, '#ad4636')
      g.fillStyle = glaze
      g.beginPath(); g.roundRect(213, 133, 192, 222, [24, 32, 54, 54]); g.fill()
      g.fillStyle = '#6b4d40'
      g.beginPath(); g.ellipse(308, 144, 78, 23, 0, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#f6b48a'; g.fillRect(252, 204, 17, 65)
    }
    paint()
    qa.shot = art.toDataURL()
    const small = document.createElement('canvas')
    small.width = art.width; small.height = art.height
    const sg = small.getContext('2d')
    sg.fillStyle = '#c2a48b'; sg.fillRect(0, 0, 640, 480)
    for (let i = 0; i < 75; i++) {
      sg.fillStyle = ['#b2907c', '#bda08e', '#ddd3b8', '#cba693'][i % 4]
      sg.fillRect((i * 67) % 640, (i * 41) % 480, 39, 13)
    }
    sg.fillStyle = '#be6651'; sg.fillRect(87, 59, 91, 288)
    const clean = document.createElement('canvas')
    clean.width = art.width; clean.height = art.height
    clean.getContext('2d').drawImage(small, 0, 0)
    sg.drawImage(art, 179, 102, 323, 286, 365, 242, 124, 112)
    qa.smallShot = small.toDataURL()
    navigator.mediaDevices.getUserMedia = async constraints => {
      if (denied) throw new DOMException('QA denied', 'NotAllowedError')
      const stream = art.captureStream(20)
      qa.streams.push(stream)
      qa.lenses.push(constraints.video?.facingMode?.ideal)
      const tick = () => {
        paint()
        if (stream.getTracks()[0].readyState === 'live') requestAnimationFrame(tick)
      }
      tick()
      return stream
    }
    const NativeWorker = window.Worker
    window.Worker = class extends NativeWorker {
      constructor(source, options) {
        super(source, options)
        if (String(source).includes('pixel-studio-worker')) {
          this.addEventListener('message', ({ data }) => qa.masks.push({
            type: data.type, id: data.id, message: data.message, passes: data.results?.length, guided: data.guided,
          }))
        }
      }
    }
  }, { denied })
  await page.goto(url)
  await page.waitForFunction(() => document.querySelector('.ps-scene')?.width !== 300)
  return { page, errors }
}

const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), studioKey)
async function snapshot(page, name) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return page.screenshot({ path: join(output, name + '.png') })
}
async function place(page, space, quantity) {
  const box = await page.locator('.ps-scene').boundingBox()
  for (const [x, y] of [[.65, .65], [.55, .59], [.54, .72]]) {
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y)
    if ((await saved(page)).layouts[space].objects.length === quantity) return
  }
  throw new Error('Object was not placed in ' + space)
}

async function uploadShot(page, sample) {
  const image = await page.evaluate(key => studioQA[key].split(',')[1], sample)
  await page.locator('.ps-photo-file input').setInputFiles({ name: 'cup.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') })
  await page.locator('.ps-capture-canvas').waitFor()
}

async function pixelPhoto(page) {
  return page.locator('.ps-photo-save').evaluate(async link => {
    const blob = await (await fetch(link.href)).blob()
    const img = await createImageBitmap(blob)
    const preview = document.createElement('canvas')
    preview.width = img.width; preview.height = img.height
    const ctx = preview.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data
    let accents = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i + 2] > pixels[i] + 12 && pixels[i + 2] > pixels[i + 1] + 10) accents++
    }
    const result = { type: blob.type, width: img.width, height: img.height, accents }
    img.close()
    return result
  })
}

try {
  const { page, errors } = await setup(1440, 900)
  await page.locator('.ps-start-editor').click()
  assert.ok(!(await page.locator('.ps-editor').isVisible()))
  assert.equal(await page.locator('.ps-view-card:visible').count(), 4)
  await page.waitForFunction(() => Array.from(document.querySelectorAll('.ps-view-card canvas')).every(canvas => {
    const area = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    return area.some((value, index) => index % 4 === 3 && value > 0)
  }))
  await snapshot(page, 'studio-room')
  const overview = await page.locator('.ps-scene').screenshot()
  await page.locator('[data-scene-view="desk"]').click()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.notDeepEqual(await page.locator('.ps-scene').screenshot(), overview)
  await page.locator('.ps-view-home').click()
  await page.locator('[data-desktop-tool="animal"]').click()
  assert.ok(!(await page.locator('.ps-view-rail-right').isVisible()))
  await snapshot(page, 'studio-retro-editor')
  const wideView = await page.locator('.ps-scene').screenshot()
  await page.locator('.ps-zoom-in').click()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  assert.notDeepEqual(await page.locator('.ps-scene').screenshot(), wideView)
  await page.locator('.ps-zoom-out').click()
  assert.equal(await page.locator('.ps-species button').count(), 5)
  for (const animal of ['frog', 'bear', 'dog', 'rabbit', 'cat']) {
    await page.locator(`[data-animal="${animal}"]`).click()
    assert.equal((await saved(page)).animal, animal)
  }
  await page.locator('.ps-expressions select').nth(0).selectOption('oval')
  await page.locator('.ps-expressions select').nth(1).selectOption('open')
  await page.locator('.ps-expressions select').nth(2).selectOption('patch')
  await page.locator('[data-tone="#89b5bc"]').click()
  for (const item of ['phone', 'buds', 'headphones', 'earring', 'necklace']) await page.locator(`[data-accessory="${item}"]`).click()
  assert.deepEqual((await saved(page)).looks.cat, {
    tone: '#89b5bc', eyes: 'oval', mouth: 'open', pattern: 'patch', accessories: ['phone', 'buds', 'headphones', 'earring', 'necklace'],
  })
  await page.locator('.ps-move').click()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  assert.notEqual((await saved(page)).layouts.room.pet.x, -.45)
  await page.locator('.ps-capture').click()
  await page.locator('.ps-capture-frame video').waitFor()
  const camera = await page.locator('.ps-capture-frame').boundingBox()
  await page.mouse.click(camera.x + camera.width * .49, camera.y + camera.height * .53)
  await page.locator('.ps-capture-canvas').waitFor()
  await page.waitForFunction(() => studioQA.masks.some(row => row.type === 'mask' || row.type === 'failed'), null, { timeout: 24000 })
  assert.ok(await page.evaluate(() => studioQA.masks.some(row => row.type === 'mask' && row.passes === 3)), JSON.stringify(await page.evaluate(() => studioQA.masks)))
  assert.equal(await page.evaluate(() => studioQA.streams[0].getTracks()[0].readyState), 'ended')
  await page.locator('.ps-pixel-size').selectOption('56')
  await page.locator('.ps-prop-name').fill('살구색 컵')
  await snapshot(page, 'capture')
  await page.locator('.ps-store-prop').click()
  await place(page, 'room', 1)
  const first = (await saved(page)).props[0]
  assert.equal(first.name, '살구색 컵')
  assert.equal(Math.max(first.width, first.height), 56)
  assert.ok(studioPixels(first).some((value, pixel) => pixel % 4 === 3 && value === 0))
  await page.locator('.ps-rotate').click()
  assert.ok((await saved(page)).layouts.room.objects[0].turn > 0)
  await page.locator('.ps-size').fill('1.4')
  assert.equal((await saved(page)).layouts.room.objects[0].size, 1.4)
  await page.locator('.ps-level').selectOption('desk')
  assert.equal((await saved(page)).layouts.room.objects[0].surface, 'desk')
  await page.locator('.ps-copy').click()
  await page.locator('.ps-level').selectOption('upper')
  const [original, copy] = (await saved(page)).layouts.room.objects
  assert.equal(copy.surface, 'upper')
  assert.equal(copy.item, original.item)
  assert.equal(copy.size, original.size)
  await page.locator('[data-desktop-tool="animal"]').click()
  await page.locator('.ps-pet-visible input').uncheck()
  assert.equal((await saved(page)).layouts.room.hidePet, true)
  await snapshot(page, 'studio-display')
  await page.locator('.ps-pet-visible input').check()
  await page.locator('.ps-remove').click()
  assert.equal((await saved(page)).layouts.room.objects.length, 1)
  await page.locator('[data-desktop-tool="props"]').click()

  await page.locator('.ps-spaces [data-space="garden"]').click()
  await page.getByRole('button', { name: '살구색 컵' }).click()
  await place(page, 'garden', 1)
  await snapshot(page, 'studio-garden')
  await page.locator('.ps-spaces [data-space="ar"]').click()
  await page.locator('.ps-ar-video').waitFor()
  await page.getByRole('button', { name: '살구색 컵' }).click()
  await page.keyboard.press('Enter')
  assert.equal((await saved(page)).layouts.ar.objects.length, 1)
  assert.equal(await page.locator('.ps-ar-video').isVisible(), true)
  await snapshot(page, 'camera-ar')
  await page.locator('.ps-ar-photo').click()
  await page.locator('.ps-photo-save').waitFor()
  const arPrint = await pixelPhoto(page)
  assert.equal(arPrint.type, 'image/png')
  assert.equal(Math.max(arPrint.width, arPrint.height), 1000)
  assert.ok(arPrint.accents > 50, JSON.stringify(arPrint))
  await page.locator('.ps-photo-close').click()
  await page.locator('.ps-ar-video').waitFor()
  await page.getByRole('link', { name: '예제 홈으로' }).click()
  await page.locator('.workshop-home').waitFor()
  assert.equal(await page.evaluate(() => studioQA.streams.at(-1).getTracks()[0].readyState), 'ended')
  await page.locator('.workshop-example[href="#pixel-studio"]').dblclick()
  await page.locator('.ps-header').waitFor()
  assert.equal((await saved(page)).layouts.garden.objects.length, 1)
  await page.locator('.ps-spaces [data-space="room"]').click()
  const beforeReset = await saved(page)
  await page.locator('.ps-reset-space').click()
  const afterReset = await saved(page)
  assert.deepEqual(afterReset.layouts.room, defaultStudioLayout('room'))
  assert.deepEqual(afterReset.layouts.garden, beforeReset.layouts.garden)
  assert.deepEqual(afterReset.layouts.ar, beforeReset.layouts.ar)
  assert.deepEqual(afterReset.props, beforeReset.props)
  assert.deepEqual(afterReset.looks, beforeReset.looks)
  await page.locator('.ps-undo-reset').click()
  assert.deepEqual(await saved(page), beforeReset)
  await page.reload()
  await page.locator('.ps-start-editor').click()
  assert.equal((await saved(page)).animal, 'cat')
  assert.equal((await saved(page)).layouts.room.objects.length, 1)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('PASS actual MediaPipe worker, captured prop, all animals and customization, room/garden/camera placement and persistence')

  const phone = await setup(390, 844, true)
  const p = phone.page
  await p.locator('.ps-start-camera').tap()
  await p.waitForFunction(() => document.querySelector('.ps-capture-note').textContent.includes('권한'))
  await uploadShot(p, 'shot')
  const box = await p.locator('.ps-capture-frame').boundingBox()
  await p.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  await p.locator('.ps-store-prop').tap()
  const surface = await p.locator('.ps-scene').boundingBox()
  await p.touchscreen.tap(surface.x + surface.width * .55, surface.y + surface.height * .65)
  assert.equal((await saved(p)).layouts.room.objects.length, 1)
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(phone.errors, [])
  await snapshot(p, 'studio-mobile')
  await p.locator('[data-open-panel="camera"]').tap()
  await p.locator('.ps-menu-capture').tap()
  await p.waitForFunction(() => document.querySelector('.ps-capture-note').textContent.includes('권한'))
  await uploadShot(p, 'smallShot')
  await p.locator('.ps-cut-toggle').tap()
  await p.locator('[data-brush="outline"]').tap()
  const touchFrame = await p.locator('.ps-capture-frame').boundingBox()
  const touch = await p.context().newCDPSession(p)
  const sendTouch = (type, x, y) => touch.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x: touchFrame.x + x * touchFrame.width, y: touchFrame.y + y * touchFrame.height }],
  })
  await sendTouch('touchStart', .60, .54)
  await p.locator('.ps-outline-start').waitFor()
  await sendTouch('touchMove', .73, .54)
  await sendTouch('touchMove', .73, .70)
  await p.waitForFunction(({ x, y }) => {
    const finger = document.querySelector('.ps-outline-point').getBoundingClientRect()
    return Math.abs(finger.x + finger.width / 2 - x) < 3 && Math.abs(finger.y + finger.height / 2 - y) < 3
  }, { x: touchFrame.x + touchFrame.width * .73, y: touchFrame.y + touchFrame.height * .70 })
  assert.match(await p.locator('.ps-outline-close-line').getAttribute('d'), /^M.+ L/)
  await snapshot(p, 'capture-outline-touch')
  await sendTouch('touchEnd')
  assert.ok(await p.locator('.ps-outline-apply').isEnabled())
  await p.locator('.ps-outline-apply').tap()
  assert.ok(!(await p.locator('.ps-outline-guide').isVisible()))
  assert.deepEqual(phone.errors, [])
  await p.close()
  console.log('PASS mobile camera fallback, touch placement and tracing guide at the finger location')

  const guided = await setup(1180, 830, true)
  const q = guided.page
  await q.locator('.ps-start-camera').click()
  await q.waitForFunction(() => document.querySelector('.ps-capture-note').textContent.includes('권한'))
  await uploadShot(q, 'smallShot')
  await q.locator('[data-brush="box"]').click()
  const cut = await q.locator('.ps-capture-frame').boundingBox()
  await q.mouse.move(cut.x + cut.width * .585, cut.y + cut.height * .505)
  await q.mouse.down()
  await q.mouse.move(cut.x + cut.width * .756, cut.y + cut.height * .725, { steps: 8 })
  await q.mouse.up()
  await q.waitForFunction(() => studioQA.masks.some(row => row.type === 'mask' || row.type === 'failed'), null, { timeout: 35000 })
  assert.ok(await q.evaluate(() => studioQA.masks.some(row => row.guided && row.passes === 3)), JSON.stringify(await q.evaluate(() => studioQA.masks)))
  assert.ok(await q.locator('.ps-store-prop').isEnabled())
  const summary = await q.locator('.ps-capture-canvas').evaluate(canvas => {
    const ctx = canvas.getContext('2d'), red = (x, y) => ctx.getImageData(x, y, 1, 1).data[0]
    return { cup: red(414, 301), wall: red(115, 235) }
  })
  assert.ok(summary.cup >= 190 && summary.wall < 130, JSON.stringify(summary))
  await snapshot(q, 'capture-small-obj')
  await q.locator('.ps-store-prop').click()
  assert.equal((await saved(q)).props.length, 1)
  assert.deepEqual(guided.errors, [])
  console.log('PASS small prop from a busy photo, multi-scale guided recognition and foreground selection')

  const comparisonPhone = await setup(390, 844)
  const cp = comparisonPhone.page
  await cp.evaluate(() => { studioQA.cameraShot = 'background' })
  await cp.locator('.ps-start-camera').tap()
  const video = cp.locator('.ps-capture-frame video')
  await video.waitFor()
  await cp.locator('.ps-cut-toggle').tap()
  await cp.locator('[data-brush="compare"]').tap()
  await video.evaluate(v => new Promise(resolve => v.requestVideoFrameCallback(resolve)))
  await cp.locator('.ps-compare-shot').tap()
  assert.ok(await cp.locator('.ps-background-guide').isVisible())
  assert.equal(await cp.evaluate(() => studioQA.streams[0].getTracks()[0].readyState), 'live')
  await cp.evaluate(() => { studioQA.cameraShot = 'prop' })
  await video.evaluate(v => new Promise(resolve => v.requestVideoFrameCallback(() => v.requestVideoFrameCallback(resolve))))
  await cp.locator('.ps-compare-shot').tap()
  assert.ok(await cp.locator('.ps-store-prop').isEnabled())
  assert.ok(await cp.locator('.ps-compare-level').isVisible())
  assert.equal(await cp.evaluate(() => studioQA.streams[0].getTracks()[0].readyState), 'ended')
  const delta = await cp.locator('.ps-capture-canvas').evaluate(canvas => {
    const ctx = canvas.getContext('2d'), green = (x, y) => ctx.getImageData(x, y, 1, 1).data[1]
    return { cup: green(248, 201), behindHandle: green(380, 226), background: green(113, 196) }
  })
  assert.ok(delta.cup >= 145 && delta.behindHandle < 130 && delta.background < 95, JSON.stringify(delta))
  await snapshot(cp, 'capture-background-compare')
  await cp.locator('.ps-prop-name').fill('배경 제거 컵')
  await cp.locator('.ps-store-prop').tap()
  assert.equal((await saved(cp)).props[0].name, '배경 제거 컵')
  assert.deepEqual(comparisonPhone.errors, [])
  await cp.close()

  await q.locator('.ps-capture').click()
  await q.waitForFunction(() => document.querySelector('.ps-capture-note').textContent.includes('권한'))
  await uploadShot(q, 'smallShot')
  await q.locator('[data-brush="outline"]').click()
  const lt = await q.locator('.ps-capture-frame').boundingBox()
  const at = (x, y) => [lt.x + lt.width * x, lt.y + lt.height * y]
  await q.mouse.move(...at(.60, .56))
  assert.ok(await q.locator('.ps-outline-point').isVisible())
  const overlay = await q.locator('.ps-outline-guide svg').boundingBox()
  assert.ok(lt.width - overlay.width < 3 && lt.height - overlay.height < 3)
  await q.mouse.down()
  for (const [x, y] of [[.653, .529], [.721, .55], [.736, .63], [.704, .70], [.608, .70]]) {
    await q.mouse.move(...at(x, y), { steps: 4 })
  }
  await q.mouse.up()
  await q.mouse.move(...at(.601, .67))
  assert.match(await q.locator('.ps-outline-next-line').getAttribute('d'), /^M.+ L/)
  assert.match(await q.locator('.ps-outline-close-line').getAttribute('d'), /^M.+ L/)
  assert.ok(await q.locator('.ps-outline-start').isVisible())
  await snapshot(q, 'capture-outline-mouse')
  await q.locator('.ps-outline-undo').click()
  await q.mouse.click(...at(.606, .70))
  assert.ok(await q.locator('.ps-outline-guide').isVisible())
  await q.locator('.ps-outline-apply').click()
  assert.ok(await q.locator('.ps-store-prop').isEnabled())
  assert.ok(!(await q.locator('.ps-outline-guide').isVisible()))
  await snapshot(q, 'capture-manual-outline')
  await q.locator('.ps-store-prop').click()
  assert.equal((await saved(q)).props.length, 2)
  assert.deepEqual(guided.errors, [])
  console.log('PASS two-shot background removal on mobile and manual outline on a photo')

  const game = await setup(390, 844)
  const gp = game.page
  await gp.locator('.ps-start-editor').tap()
  const layout = gp.locator('.ps-scene')
  const screen = await layout.boundingBox()
  assert.ok(screen.height > 640)
  assert.ok(!(await gp.locator('.ps-editor').isVisible()))
  assert.ok(!(await gp.locator('.ps-spaces').isVisible()))
  const cam = new PerspectiveCamera(39, screen.width / screen.height, .05, 90)
  const distance = 11.45 + Math.max(0, 1.3 - cam.aspect) * 4.3 + Math.max(0, .88 - cam.aspect) * 12
  cam.position.set(Math.sin(.52) * Math.cos(.53) * distance, Math.sin(.53) * distance, Math.cos(.52) * Math.cos(.53) * distance)
  cam.lookAt(-.10, .91, -.2); cam.updateMatrixWorld()
  const pet = new Vector3(-.45, 1.50, .70).project(cam)
  await gp.touchscreen.tap(screen.x + screen.width * (pet.x + 1) / 2, screen.y + screen.height * (1 - pet.y) / 2)
  await gp.locator('.ps-animal').waitFor()
  assert.ok(!(await gp.locator('.ps-selection').isVisible()))
  await gp.locator('[data-tone="#716c7d"]').tap()
  await gp.locator('[data-pet-tab="placement"]').tap()
  await gp.locator('.ps-selection').waitFor()
  assert.ok(!(await gp.locator('.ps-animal').isVisible()))
  await gp.locator('.ps-editor [data-sheet-close]').tap()
  await gp.locator('[data-open-panel="props"]').tap()
  await gp.locator('[data-item="lamp"]').tap()
  assert.ok(!(await gp.locator('.ps-editor').isVisible()))
  await gp.keyboard.press('Enter')
  const point = (await saved(gp)).layouts.room.objects[0]
  const light = new Vector3(point.x, point.surface === 'floor' ? 1 : 2, point.z).project(cam)
  await gp.touchscreen.tap(screen.x + screen.width * (light.x + 1) / 2, screen.y + screen.height * (1 - light.y) / 2)
  await gp.locator('.ps-selection').waitFor()
  assert.equal(await gp.locator('.ps-sheet-title').innerText(), '버섯 조명')
  assert.ok(!(await gp.locator('.ps-animal').isVisible()))
  await snapshot(gp, 'studio-mobile-object')
  await gp.locator('[data-open-panel="spaces"]').tap()
  await gp.locator('.ps-reset-space').tap()
  assert.ok(!(await gp.locator('.ps-spaces').isVisible()))
  assert.equal((await saved(gp)).layouts.room.objects.length, 0)
  await gp.locator('.ps-undo-reset').tap()
  assert.deepEqual((await saved(gp)).layouts.room.objects, [point])
  await gp.locator('[data-open-panel="spaces"]').tap()
  await gp.locator('.ps-spaces [data-space="garden"]').tap()
  assert.ok(!(await gp.locator('.ps-spaces').isVisible()))
  assert.equal(await gp.locator('.ps-page').getAttribute('data-space'), 'garden')
  await gp.locator('[data-open-panel="camera"]').tap()
  await gp.locator('.ps-menu-portrait').tap()
  await gp.locator('.ps-photo-shutter:enabled').waitFor()
  await gp.locator('.ps-photo-lens').tap()
  await gp.locator('.ps-photo-shutter:enabled').waitFor()
  assert.deepEqual(await gp.evaluate(() => studioQA.lenses), ['user', 'environment'])
  await gp.locator('.ps-photo-filter').selectOption('pixel')
  await gp.locator('.ps-photo-wave').tap()
  const picture = await gp.locator('.ps-photo-frame canvas').boundingBox()
  await gp.touchscreen.tap(picture.x + picture.width * .27, picture.y + picture.height * .52)
  await gp.locator('.ps-photo-timer').tap()
  await gp.locator('.ps-photo-count').waitFor()
  await gp.locator('.ps-photo-save').waitFor()
  const portrait = await pixelPhoto(gp)
  assert.equal(portrait.type, 'image/png')
  assert.deepEqual([portrait.width, portrait.height], [448, 560])
  assert.ok(portrait.accents > 350, JSON.stringify(portrait))
  assert.ok(await gp.evaluate(() => studioQA.streams.every(stream => stream.getTracks()[0].readyState === 'ended')))
  await snapshot(gp, 'studio-mobile-portrait')
  await gp.locator('.ps-photo-retake').tap()
  await gp.locator('.ps-photo-shutter:enabled').waitFor()
  await gp.locator('.ps-photo-close').tap()
  assert.ok(await gp.evaluate(() => studioQA.streams.every(stream => stream.getTracks()[0].readyState === 'ended')))
  assert.deepEqual(game.errors, [])
  console.log('PASS mobile object menus, dock and camera portrait with lens switch, filter, timer, PNG and camera release')
} finally {
  await browser.close()
}
