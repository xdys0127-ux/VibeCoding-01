import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium, webkit } from 'playwright'
import { openExample } from './qa-example-navigation.mjs'

const origin = process.env.PAPER_QA_URL || 'https://localhost:5173'
const output = fileURLToPath(new URL('../자료/페이퍼 펀치/검증/', import.meta.url))
await mkdir(output, { recursive: true })
const options = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const safari = process.env.PAPER_QA_ENGINE === 'webkit'
const browser = safari ? await webkit.launch() : await chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options))

async function checkSpread(page, spread) {
  await page.waitForFunction(expected => {
    const art = document.querySelector('.paper-art')
    const box = art.getBoundingClientRect()
    const stage = art.closest('.paper-page')
    const bounds = stage.getBoundingClientRect()
    return stage.dataset.spread === expected &&
      box.x === bounds.x && box.y === bounds.y && box.width === bounds.width && box.height === bounds.height &&
      Math.abs(art.width / art.height * box.height - box.width) <= 2
  }, spread)
}

async function checkCameraControls(page) {
  const result = await page.locator('.paper-controls').evaluate(dock => {
    const buttons = [...dock.querySelectorAll('button')]
    const [placement, left, shutter, right, editor] = buttons.map(button => button.getBoundingClientRect())
    const center = rect => rect.x + rect.width / 2
    const y = shutter.y + shutter.height / 2
    const close = document.querySelector('.paper-close').getBoundingClientRect()
    const timer = document.querySelector('.paper-timer').getBoundingClientRect()
    const help = document.querySelector('.paper-help button').getBoundingClientRect()
    const menu = document.querySelector('.examples-home-link').getBoundingClientRect()
    const stage = dock.closest('.paper-page').getBoundingClientRect()
    return {
      centered: Math.abs(center(shutter) - center(stage)) <= 1 && left.right < shutter.left && right.left > shutter.right &&
        Math.abs(center(shutter) - center(left) - (center(right) - center(shutter))) <= 1 &&
        placement.left >= stage.left && placement.right < left.left && right.right < editor.left && editor.right <= stage.right,
      touchTargets: buttons.every(button => button.offsetWidth >= 44 && button.offsetHeight === button.offsetWidth &&
        getComputedStyle(button).borderRadius === '50%') && shutter.width > left.width,
      transparent: getComputedStyle(dock).backgroundColor === 'rgba(0, 0, 0, 0)' &&
        document.elementFromPoint((left.right + shutter.left)/2, y)?.matches('.paper-art'),
      top: close.left >= stage.left && close.bottom < shutter.top && close.right < timer.left && timer.right < help.left &&
        timer.top === close.top && timer.width >= 44 && (help.right < menu.left || help.top >= menu.bottom),
    }
  })
  assert.ok(Object.values(result).every(Boolean), 'camera controls: ' + JSON.stringify(result))
}

async function checkTimedPhoto(page) {
  const preview = page.getByRole('button', { name: '카메라 없이 미리보기' })
  const timer = page.getByRole('button', { name: '4초 타이머 촬영' })
  const countdown = page.locator('.paper-countdown')
  const art = page.locator('.paper-art')
  await preview.click()
  await timer.click()
  assert.equal(await countdown.textContent(), '4')
  await timer.click()
  assert.equal(await countdown.textContent(), '')
  await timer.click()
  await page.getByRole('button', { name: '미리보기 닫기' }).click()
  assert.equal(await countdown.textContent(), '')
  await preview.click()
  const before = await art.evaluate(c => c.toDataURL('image/jpeg', .94))
  await countdown.evaluate(el => {
    window.ticks = []
    new MutationObserver(() => window.ticks.push([el.textContent, performance.now()])).observe(el, { childList: true })
    window.blockFileSharing = true
    window.encodedShots = 0
    const canvas = document.querySelector('.paper-art')
    const encode = canvas.toBlob.bind(canvas)
    canvas.toBlob = (...args) => { window.encodedShots++; encode(...args) }
  })
  const downloadReady = page.waitForEvent('download')
  await timer.click()
  const box = await countdown.boundingBox(), stage = await art.boundingBox()
  assert.ok(Math.abs(box.x + box.width / 2 - stage.x - stage.width / 2) < 1 &&
    Math.abs(box.y + box.height / 2 - stage.y - stage.height / 2) < 1)
  await art.focus()
  await page.keyboard.press('ArrowRight')
  const finalFrame = await art.evaluate(c => c.toDataURL('image/jpeg', .94))
  assert.notEqual(finalFrame, before)
  const download = await downloadReady
  const jpeg = await readFile(await download.path())
  assert.ok(jpeg.equals(Buffer.from(finalFrame.split(',')[1], 'base64')), 'timer saves the final two panes without its digits')
  const { ticks, shots } = await page.evaluate(() => ({ ticks: window.ticks, shots: window.encodedShots }))
  assert.deepEqual(ticks.map(([text]) => text), ['4','3','2','1',''])
  assert.ok(ticks[4][1] - ticks[0][1] >= 3950, 'the automatic shot follows a full four-second countdown')
  assert.equal(shots, 1, 'canceled countdowns must not take extra shots')
}

async function checkPunchPlacement(page) {
  const results = await page.evaluate(async () => {
    const {createPaperPunchRenderer, paperPunches} = await import('/src/paper-punch-renderer.ts')
    let seed = 0
    while (paperPunches(seed).mode !== 'none') seed++
    const w = 256, h = 224
    const source = document.createElement('canvas')
    source.width = w; source.height = h; source.getContext('2d').fillRect(0,0,w,h)
    const mask = {width:w, height:h, data:new Uint8Array(w*h)}
    for (let y=38; y<180; y++) {
      mask.data.fill(255,y*w+76,y*w+110)
      mask.data.fill(255,y*w+136,y*w+166)
      if (y>65 && y<80) mask.data.fill(255,y*w+51,y*w+180)
    }
    return [false,true].map(mirror => {
      const surface = document.createElement('canvas'), renderer = createPaperPunchRenderer(surface,seed)
      renderer.resize(w,h,!mirror); renderer.capture(source,w,h,mask,mirror)
      const read = () => surface.getContext('2d').getImageData(0,0,w,h).data
      const body = read()
      renderer.setPunchStyle(false,null)
      const nearby = read()
      renderer.setPunchStyle(true,null)
      const overlap = read()
      let outside = 0, touching = 0, insideOverlap = 0, outsideOverlap = 0
      for (let y=2; y<h-2; y++) for (let x=2; x<w-2; x++) {
        const i = (y*w+x)*4
        if (body[i] > 150 && nearby[i] < 30) {
          outside++
          for (let dy=-2; dy<=2; dy++) for (let dx=-2; dx<=2; dx++) {
            if (body[i+(dy*w+dx)*4] < 40) touching++
          }
        }
        if (body[i] < 30 && overlap[i] > 150) insideOverlap++
        if (body[i] > 150 && overlap[i] < 30) outsideOverlap++
      }
      return {outside,touching,insideOverlap,outsideOverlap}
    })
  })
  for (const r of results) {
    assert.ok(r.outside > 80 && r.touching === 0, 'nearby cuts leave a gap around the joined silhouettes: '+JSON.stringify(r))
    assert.ok(r.insideOverlap > 40 && r.outsideOverlap > 40, 'overlapping cuts exchange paper and photo on both sides of the edge')
  }
}

async function checkCustomPunch(page) {
  const preview = page.getByRole('button', {name:'카메라 없이 미리보기'})
  const toggle = page.getByRole('button', {name:'실루엣 겹침 배치'})
  const edit = page.getByRole('button', {name:'나만의 펀칭 편집'})
  const apply = page.getByRole('button', {name:'내 모양 적용'})
  const art = page.locator('.paper-art')
  await preview.tap()
  await page.locator('.paper-shutter:enabled').waitFor()
  await toggle.tap()
  assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  const before = await art.evaluate(c => c.toDataURL())
  await edit.tap()
  assert.ok(await apply.isDisabled())
  const pad = page.locator('.paper-drawing'), box = await pad.boundingBox()
  const points = [[.2,.2],[.8,.2],[.8,.45],[.5,.45],[.5,.8],[.2,.8]].map(([x,y]) => ({x:box.x+x*box.width,y:box.y+y*box.height}))
  if (safari) {
    await page.mouse.move(points[0].x,points[0].y); await page.mouse.down()
    for (const p of points.slice(1)) await page.mouse.move(p.x,p.y)
    await page.mouse.up()
  } else {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[points[0]]})
    for (const p of points.slice(1)) await cdp.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[p]})
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]})
    await cdp.detach()
  }
  await apply.tap()
  assert.notEqual(await art.evaluate(c => c.toDataURL()),before)
  assert.equal(await edit.getAttribute('data-selected'),'true')
  await toggle.tap()
  await page.getByRole('button',{name:'종이 리셋'}).tap()
  await edit.tap()
  const saved = await pad.locator('path').getAttribute('d')
  await page.getByRole('button',{name:'다시 그리기'}).tap()
  await page.keyboard.press('Escape')
  await page.reload(); await preview.tap()
  await page.locator('.paper-shutter:enabled').waitFor()
  assert.equal(await toggle.getAttribute('aria-pressed'),'false')
  assert.equal(await edit.getAttribute('data-selected'),'true')
  await edit.tap()
  assert.equal(await pad.locator('path').getAttribute('d'),saved)
  await page.getByRole('button',{name:'기본 모양 사용'}).tap()
  assert.equal(await edit.getAttribute('data-selected'),'false')
}

try {
  const page = await browser.newPage({ viewport: safari ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: safari, hasTouch: safari, ignoreHTTPSErrors: true })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(mobile => {
    sessionStorage.setItem('paper-punch.stock.v1', '156')
    window.modelLoads = window.cameraRequests = 0
    window.loadStages = []
    window.holdPaperReady = window.holdFirstCut = true
    const NativeWorker = Worker
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        super(url, options)
        if (!String(url).includes('paper-punch-worker')) return
        window.modelLoads++
        this.addEventListener('message', event => {
          const data = event.data
          if (data.type === 'progress') window.loadStages.push(data.task)
          const hold = data.type === 'ready' ? 'holdPaperReady' : data.mask && data.bodyFrame ? 'holdFirstCut' : ''
          if (!window[hold]) return
          event.stopImmediatePropagation()
          window.releasePaperMessage = () => {
            window[hold] = false
            window.releasePaperMessage = null
            this.dispatchEvent(new MessageEvent('message', { data }))
          }
        })
        this.addEventListener('message', ({ data }) => {
          if (!data.mask) return
          const { width, height, data: pixels } = data.mask
          const sample = (x, y) => pixels[Math.floor(y * height) * width + Math.floor(x * width)]
          window.observed = { left: sample(.35, .38), right: sample(.66, .37), shifted: sample(.85, .37) }
        })
      }
    }
    const devices = ['front', 'back'].map(deviceId => ({ kind: 'videoinput', deviceId }))
    Object.defineProperty(MediaDevices.prototype, 'enumerateDevices', { value: async () => devices })
    Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { value: async ({video}) => {
      window.cameraRequests++
      const photo = new Image()
      photo.src = '/paper-punch/seaside.jpg'
      await photo.decode()
      const c = document.createElement('canvas')
      c.width = 768; c.height = 512
      const ctx = c.getContext('2d')
      const draw = () => {
        ctx.fillStyle = '#60748b'; ctx.fillRect(0, 0, 768, 512)
        if (window.subjects !== 'empty') {
          ctx.save()
          if (window.subjects === 'shifted') ctx.translate(.19 * 768, 0)
          if (window.subjects === 'one') { ctx.beginPath(); ctx.rect(0, 0, 384, 512); ctx.clip() }
          ctx.drawImage(photo, 0, 0, 768, 512); ctx.restore()
        }
      }
      draw()
      const stream = c.captureStream(22), timer = setInterval(draw, 45)
      window.lastTrack = stream.getVideoTracks()[0]
      const facing = video.facingMode.ideal
      const deviceId = mobile && facing === 'environment' ? 'back' : video.deviceId?.ideal || 'front'
      window.lastTrack.getSettings = () => ({ deviceId, facingMode: mobile ? facing : undefined })
      const stop = window.lastTrack.stop.bind(window.lastTrack)
      window.lastTrack.stop = () => { clearInterval(timer); stop() }
      return stream
    } })
    window.subjects = 'empty'
  }, safari)
  await page.goto(origin + '/#paper-punch')
  await page.locator('.paper-entry .start-primary').waitFor()
  await page.waitForFunction(() => performance.getEntriesByName(location.origin + '/paper-punch/seaside-mask.png').length)
  await page.waitForFunction(() => !!window.releasePaperMessage)
  const cameraStart = page.locator('.paper-entry .start-primary')
  assert.ok(await cameraStart.isDisabled())
  assert.ok(await page.getByRole('progressbar').isVisible())
  assert.equal(await page.getByRole('progressbar').getAttribute('value'), '3')
  assert.deepEqual(await page.evaluate(() => window.loadStages), ['body','pose','hands'])
  await cameraStart.evaluate(button => button.click())
  assert.equal(await page.evaluate(() => window.cameraRequests), 0)
  await page.evaluate(() => window.releasePaperMessage())
  await checkSpread(page, safari ? 'stack' : 'side')
  assert.equal(await page.getByRole('button', { name: '사진 촬영' }).count(), 0)
  if (!safari) await page.screenshot({ path: output + '01-entry.png' })
  await cameraStart.click()
  await page.waitForFunction(() => !!window.releasePaperMessage)
  assert.ok(await page.getByRole('progressbar').isVisible())
  assert.equal(await page.getByRole('button', { name: '사진 촬영' }).count(), 0)
  assert.deepEqual(await page.evaluate(() => [window.modelLoads, window.cameraRequests]), [1, 1])
  await page.evaluate(() => window.releasePaperMessage())
  await page.getByRole('button', { name: '사진 촬영' }).waitFor()
  assert.ok(await page.getByRole('progressbar').isHidden(), 'an empty but processed image can open the camera')
  await page.evaluate(() => { window.subjects = 'one' })
  const check = { timeout: 45000 }
  await page.waitForFunction(() => window.observed?.left > 180 && window.observed?.right < 125, null, check)
  await page.evaluate(() => { window.subjects = 'two' })
  await page.waitForFunction(() => window.observed?.left > 180 && window.observed?.right > 180, null, check)
  if (!safari) await page.screenshot({ path: output + '02-two-people.png' })
  await checkSpread(page, safari ? 'stack' : 'side')
  await checkCameraControls(page)
  const aligned = await page.locator('.paper-art').evaluate(c => {
    const side = c.closest('.paper-page').dataset.spread === 'side', ctx = c.getContext('2d')
    const w = side ? c.width/2 : c.width, h = side ? c.height : c.height/2
    const first = ctx.getImageData(0,0,w,h).data, second = ctx.getImageData(side?w:0,side?0:h,w,h).data
    let matched = 0
    for (let i=0;i<first.length;i+=16) {
      if (first[i] > first[i+1]+70 && first[i+1] < 125 && second[i+1] > first[i+1]+75) matched++
    }
    return matched
  })
  assert.ok(aligned > 150, 'red shirt appears in the first pane and same-position paper in the second')
  const corner = () => page.locator('.paper-art').evaluate(c => Array.from(c.getContext('2d').getImageData(3, Math.floor(c.height * .23), 1, 1).data))
  const locked = await corner()
  await page.evaluate(() => { window.subjects = 'shifted' })
  await page.waitForFunction(() => window.observed?.shifted > 180 && window.observed?.left < 125, null, check)
  assert.deepEqual(await corner(), locked, 'unchanged paper under movement')
  await page.evaluate(() => { window.subjects = 'empty' })
  await page.waitForFunction(() => window.observed?.shifted < 125 && window.observed?.left < 125 && window.observed?.right < 125, null, check)
  const before = await page.locator('.paper-art').evaluate(c => {
    const ctx = c.getContext('2d'), side = c.closest('.paper-page').dataset.spread === 'side'
    return [0, 1].map(i => [...ctx.getImageData(Math.floor(c.width*(side ? .25+i*.5 : .5)), Math.floor(c.height*(side ? .5 : .25+i*.5)),1,1).data])
  })
  assert.ok(Math.abs(before[1][0] - 96) < 10 && Math.abs(before[1][2] - 139) < 10, 'camera fills lower panel after exit')
  assert.ok(before[0][0] > 190 && before[0][2] < 160, 'paper fills upper panel after exit')
  const shutter = page.getByRole('button', { name: '사진 촬영' })
  let downloaded = ''
  if (safari) {
    await page.evaluate(() => Object.defineProperties(navigator, {
      canShare: { value: ({files}) => !window.blockFileSharing && files.length === 1 && files[0].type === 'image/jpeg' },
      share: { value: async ({files}) => { window.testPhoto = files[0] } },
    }))
    await shutter.tap()
    await page.waitForFunction(() => window.testPhoto instanceof File)
    assert.match(await page.evaluate(() => window.testPhoto.name), /^페이퍼펀치-.+\.jpg$/)
  } else {
    const nextDownload = page.waitForEvent('download')
    await shutter.click()
    const download = await nextDownload
    assert.match(download.suggestedFilename(), /^페이퍼펀치-.+\.jpg$/)
    const jpeg = await readFile(await download.path())
    assert.deepEqual([...jpeg.subarray(0, 3)], [255, 216, 255])
    downloaded = jpeg.toString('base64')
  }
  const jpegCheck = await page.evaluate(async encoded => {
    const file = encoded ? await (await fetch('data:image/jpeg;base64,' + encoded)).blob() : window.testPhoto
    const image = await createImageBitmap(file)
    const art = document.querySelector('.paper-art'), ctx = art.getContext('2d')
    const copy = document.createElement('canvas')
    copy.width = image.width; copy.height = image.height
    const shot = copy.getContext('2d')
    shot.drawImage(image, 0, 0); image.close()
    const sizeMatches = copy.width === art.width && copy.height === art.height
    // Include pixels under the navigation and dock as well as inside both panes.
    let maxError = 0
    for (const [u,v] of [[.25,.25],[.75,.75],[.96,.04],[.53,.96]]) {
      const x = Math.floor(art.width*u), y = Math.floor(art.height*v)
      const original = ctx.getImageData(x,y,8,8).data, saved = shot.getImageData(x,y,8,8).data
      const error = original.reduce((sum, value, i) => sum + Math.abs(value - saved[i]), 0) / original.length
      maxError = Math.max(maxError, error)
    }
    return { sizeMatches, maxError }
  }, downloaded)
  assert.ok(jpegCheck.sizeMatches && jpegCheck.maxError < 9, 'saved JPEG should match canvas dimensions and both panels: ' + JSON.stringify(jpegCheck))
  await page.getByRole('button', {name: '종이 리셋'}).click()
  assert.notDeepEqual(await corner(), locked)
  const resetSeed = await page.evaluate(() => sessionStorage.getItem('paper-punch.stock.v1'))
  await page.evaluate(() => { window.frontTrack = window.lastTrack })
  await page.getByRole('button', {name: '카메라 전환'}).click()
  await page.waitForFunction(() => window.frontTrack.readyState === 'ended' &&
    window.lastTrack.getSettings().deviceId === 'back' && !document.querySelector('.paper-flip').disabled)
  assert.equal(await page.evaluate(() => window.modelLoads), 1, 'switching lenses reuses the prepared models')
  await page.getByRole('button', {name: '카메라 끄기'}).click()
  await page.getByRole('button', {name: '카메라로 시작'}).waitFor()
  assert.equal(await page.evaluate(() => window.lastTrack.readyState), 'ended')
  await page.getByRole('button', {name: '카메라 없이 미리보기'}).click()
  await page.evaluate(() => { window.holdFirstCut = true })
  await page.getByRole('button', {name: '카메라 켜기'}).click()
  await page.waitForFunction(() => !!window.releasePaperMessage)
  await page.getByRole('button', {name: '카메라 끄기'}).click()
  assert.equal(await page.evaluate(() => window.lastTrack.readyState), 'ended')
  await cameraStart.click()
  await page.waitForFunction(() => document.querySelector('.paper-video').readyState >= 2)
  assert.equal(await page.evaluate(() => {
    window.releasePaperMessage()
    return document.querySelector('.paper-page').dataset.mode
  }), 'connecting', 'a late cut from the canceled camera cannot reveal the next session')
  await page.getByRole('button', {name: '카메라 전환'}).waitFor()
  await openExample(page, 'minecraft')
  assert.equal(await page.evaluate(() => window.lastTrack.readyState), 'ended')
  await openExample(page, 'paper-punch')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('paper-punch.stock.v1')), resetSeed)
  assert.deepEqual(errors, [])
  if (!safari) {
    await page.setViewportSize({width:600,height:760})
    await checkSpread(page, 'side')
  }
  const families = await page.evaluate(async () => {
    const { paperPunches } = await import('/src/paper-punch-renderer.ts')
    const modes = new Set(), singleKinds = new Set()
    for (let i=0;i<400;i++) {
      const seed = Math.imul(i,2654435761) >>> 0, { mode, shapes } = paperPunches(seed)
      modes.add(mode)
      const kinds = new Set(shapes.map(s => s.kind))
      if (shapes.length) {
        const sizes = shapes.map(s => s.size), depths = shapes.map(s => s.clearance)
        const turn = 2*Math.PI
        const angles = shapes.map(s => (s.angle % turn + turn) % turn).sort((a,b) => a-b)
        const gaps = angles.map((a,i) => i ? a-angles[i-1] : a+turn-angles.at(-1))
        if (Math.max(...sizes) < 4*Math.min(...sizes)) throw Error('missing size contrast')
        if (Math.max(...gaps) < 3*Math.min(...gaps)) throw Error('evenly spaced cuts')
        if (Math.max(...depths)-Math.min(...depths) < .029) throw Error('missing depth variation')
      }
      if (mode === 'single') {
        if (kinds.size !== 1) throw Error('multiple dies on a single-shape sheet')
        singleKinds.add(shapes[0].kind)
      }
      if (mode === 'mixed' && kinds.size < 4 || mode === 'none' && shapes.length) throw Error('invalid punches')
      if (JSON.stringify(shapes) !== JSON.stringify(paperPunches(seed).shapes)) throw Error('unstable punches')
    }
    return [modes.size,singleKinds.size]
  })
  assert.deepEqual(families,[3,6])
  const margins = await page.evaluate(async () => {
    const { createPaperPunchRenderer, paperPunches } = await import('/src/paper-punch-renderer.ts')
    let seed = 0
    while (paperPunches(seed).mode !== 'none') seed++
    const w = 400, h = 320
    const source = document.createElement('canvas')
    source.width = w; source.height = h
    const photo = source.getContext('2d')
    photo.fillStyle = '#080808'; photo.fillRect(0, 0, w, h)
    const mask = { width: w, height: h, data: new Uint8Array(w*h) }
    for (let y = 100; y < 240; y++) mask.data.fill(255, y*w + 140, y*w + 230)
    const surface = document.createElement('canvas'), ctx = surface.getContext('2d')
    const renderer = createPaperPunchRenderer(surface, seed)
    const dark = (x,y) => Math.max(...ctx.getImageData(x,y,1,1).data.slice(0,3)) < 25
    const pairs = []
    for (const side of [true,false]) {
      renderer.resize(w, h, side)
      renderer.capture(source,w,h,mask)
      const pair = (x,y) => [dark(x,y),dark(x+(side?w:0),y+(side?0:h))]
      // The original forehead starts at y=100. At a 320 px short edge the
      // cut must cover four extra pixels, in both directions of the composite.
      pairs.push(pair(180,96),pair(136,160),pair(233,160),pair(180,243),pair(180,93))
    }
    mask.data.fill(255)
    renderer.resize(200,320,true); renderer.capture(source,w,h,mask,true)
    pairs.push([dark(100,10),dark(300,10)], [dark(100,310),dark(300,310)])
    renderer.capture(source,w,h,undefined,true)
    pairs.push([dark(100,10),dark(300,10)])
    return pairs
  })
  const covered = [true,false], outside = [false,true]
  const pane = [covered,covered,covered,covered,outside]
  assert.deepEqual(margins,[...pane,...pane,covered,covered,outside], 'both cuts expand by 1.5% and stay aligned at the frame edges')
  const crowdCuts = await page.evaluate(async () => {
    const { createPaperPunchRenderer, paperPunches } = await import('/src/paper-punch-renderer.ts')
    let seed = 0
    while (paperPunches(seed).mode !== 'none') seed++
    const w = 320, h = 200
    const source = document.createElement('canvas'), surface = document.createElement('canvas')
    source.width = w; source.height = h
    source.getContext('2d').fillRect(0, 0, w, h)
    const renderer = createPaperPunchRenderer(surface, seed), ctx = surface.getContext('2d')
    const mask = { width: w, height: h, data: new Uint8Array(w*h) }
    const rect = (x,y,r,b) => { for (let i=y; i<b; i++) mask.data.fill(255,i*w+x,i*w+r) }
    function person(x, foot) {
      rect(x,24,x+40,123); rect(x,123,x+9,foot); rect(x+31,123,x+40,foot-7)
    }
    const cases = []
    for (const side of [true,false]) {
      const at = (x,y) => {
        const dark = (a,b) => Math.max(...ctx.getImageData(a,b,1,1).data.slice(0,3)) < 8
        const photo = dark(x,y)
        if (photo === dark(x+(side?w:0),y+(side?0:h))) throw Error('crowd cuts differ across panels')
        return Number(photo)
      }
      renderer.clear(); renderer.resize(w,h,side)
      mask.data.fill(0); person(35,185); person(96,162); person(154,174)
      renderer.capture(source,w,h,mask)
      const row = [at(85,145),at(145,145),at(85,80),at(145,194)]
      // The lower edge is the diagonal between the two outer shoes, including over the raised middle feet.
      row.push(at(125,174),at(125,187))
      rect(101,149,104,166); renderer.capture(source,w,h,mask)
      row.push(at(125,174))
      mask.data.fill(0); person(35,185); person(239,174)
      renderer.capture(source,w,h,mask)
      row.push(at(140,150),at(55,155))
      mask.data.fill(0); person(35,185); renderer.capture(source,w,h,mask)
      row.push(at(55,155))
      cases.push(row)
    }
    return cases
  })
  for (const row of crowdCuts) assert.deepEqual(row,[1,1,0,0,1,0,1,0,0,0], 'only neighboring lower silhouettes form a stable faceted cut')
  const cropErrors = await page.evaluate(async () => {
    const { createPaperPunchRenderer } = await import('/src/paper-punch-renderer.ts')
    const source = document.createElement('canvas')
    source.width = 320; source.height = 240
    const camera = source.getContext('2d'), image = camera.createImageData(source.width, source.height)
    // The red and green channels identify the real camera column and row.
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      const i = (y * source.width + x) * 4
      image.data[i] = (x + .5) * 255 / source.width
      image.data[i + 1] = (y + .5) * 255 / source.height
      image.data[i + 3] = 255
    }
    camera.putImageData(image, 0, 0)
    const fullMask = { width: 64, height: 48, data: new Uint8Array(64 * 48).fill(255) }
    const surface = document.createElement('canvas'), ctx = surface.getContext('2d')
    const renderer = createPaperPunchRenderer(surface, 156)
    const errors = []
    for (const [w,h,side,mirror] of [[192,240,true,false],[195,211,false,true],[422,98,false,false]]) {
      renderer.resize(w, h, side)
      const scale = Math.max(w / source.width, h / source.height)
      let maxError = 0
      for (const foreground of [true, false]) {
        renderer.capture(source, source.width, source.height, foreground ? fullMask : undefined, mirror)
        const left = !foreground && side ? w : 0, top = !foreground && !side ? h : 0
        for (const y of [0, 3, Math.floor(h / 2), h - 4, h - 1]) {
          for (const x of [0, Math.floor(w / 2), w - 1]) {
            const pixel = ctx.getImageData(left + x, top + y, 1, 1).data
            const u = .5 + (x + .5 - w / 2) / (scale * source.width)
            const v = .5 + (y + .5 - h / 2) / (scale * source.height)
            maxError = Math.max(maxError, Math.abs(pixel[0] - 255 * (mirror ? 1 - u : u)), Math.abs(pixel[1] - 255 * v))
          }
        }
      }
      errors.push(Math.round(maxError))
    }
    return errors
  })
  assert.ok(cropErrors.every(error => error <= 2), 'photo coordinates must stay proportional to the camera through all four edges: ' + cropErrors)
  await page.route('**/__paper_hands.jpg', route => route.fulfill({path:fileURLToPath(new URL('../자료/WaterTouch/검증/right_hands.jpg',import.meta.url))}))
  await page.route('**/__paper_pose.jpg', route => route.fulfill({path:output+'pose.jpg'}))
  const details = await page.evaluate(async () => {
    const worker = new Worker('/vision/paper-punch-worker.js')
    let resolve
    worker.onmessage = ({data}) => { if (data.type !== 'progress') resolve(data) }
    const send = (data, transfers=[]) => new Promise((r, reject) => {
      const timeout = setTimeout(()=>reject(Error('detail worker timed out')),40000)
      resolve = result => { clearTimeout(timeout); result.type === 'error' ? reject(Error(result.message)) : r(result) }
      worker.postMessage(data,transfers)
    })
    try {
      await send({type:'init'})
      let time = 1000
      const out = []
      for (const [url, inside, outside] of [
        ['/__paper_hands.jpg', [[70/720,283/382],[128/720,302/382],[185/720,326/382],[534/720,31/382],[597/720,55/382],[649/720,95/382]], [[92/720,279/382],[157/720,294/382],[500/720,66/382],[566/720,63/382]]],
        ['/__paper_pose.jpg', [[.28,.458],[.365,.472],[.683,.475],[.352,.828],[.65,.86]], [[.37,.424],[.618,.565],[.499,.808],[.65,.745]]],
      ]) {
        const blob = await (await fetch(url)).blob()
        let mask, seen = 0
        for (let n=0;n<5;n++) {
          const image = await createImageBitmap(blob)
          const d = await send({ type:'frame',image,timestamp:time },[image])
          d.bodyFrame?.close(); time += 95; seen = Math.max(seen,d.landmarks?.length || 0)
          if (d.mask) mask=d.mask
        }
        const sample = ([x,y]) => mask.data[Math.floor(y*mask.height)*mask.width+Math.floor(x*mask.width)]
        out.push({seen, inside:inside.map(sample), outside:outside.map(sample)})
        time += 500
      }
      // Bring two photographic cutouts together; their known union stays valid
      // when a hand, shoulder or leg is partly occluded by the other person.
      const [photo, matte] = await Promise.all(['seaside.jpg','seaside-mask.png'].map(async file =>
        createImageBitmap(await (await fetch('/paper-punch/'+file)).blob())))
      const w=600, h=400
      const make = () => new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})
      const original=make(), alpha=make(), front=make(), back=make(), scene=make(), truth=make()
      original.drawImage(photo,0,0,w,h); alpha.drawImage(matte,0,0,w,h)
      const source=original.getImageData(0,0,w,h), stencil=alpha.getImageData(0,0,w,h)
      const first=front.createImageData(w,h), second=back.createImageData(w,h)
      for (let i=0;i<w*h;i++) {
        const pixels = i%w < w/2 ? first.data : second.data, j=i*4
        pixels[j]=source.data[j]; pixels[j+1]=source.data[j+1]; pixels[j+2]=source.data[j+2]; pixels[j+3]=stencil.data[j]
      }
      front.putImageData(first,0,0); back.putImageData(second,0,0)
      const outlines=[], lowerJoins=[]
      const { createPaperCutMask } = await import('/src/paper-cut-mask.ts')
      const { createPaperPunchRenderer, paperPunches } = await import('/src/paper-punch-renderer.ts')
      let seed=0
      while (paperPunches(seed).mode !== 'none') seed++
      const black=make(); black.fillRect(0,0,w,h)
      const surface=document.createElement('canvas'), renderer=createPaperPunchRenderer(surface,seed)
      renderer.resize(w,h,true)
      const bodyCut = createPaperCutMask(w,h), headMisses = []
      for (const shift of [0,-.21]) {
        truth.clearRect(0,0,w,h); truth.drawImage(back.canvas,shift*w,0); truth.drawImage(front.canvas,0,0)
        scene.drawImage(photo,0,0,photo.width*.22,photo.height,0,0,w,h); scene.drawImage(truth.canvas,0,0)
        let mask
        for (let n=0;n<3;n++) {
          const image=await createImageBitmap(scene.canvas)
          const result=await send({type:'frame',image,timestamp:time},[image])
          result.bodyFrame?.close(); mask=result.mask; time+=110
        }
        const known=truth.getImageData(0,0,w,h).data
        const padded = bodyCut.update(mask.data).data
        renderer.capture(black.canvas,w,h,mask)
        const cut=surface.getContext('2d').getImageData(0,0,w,h).data
        let lower=0, upper=0
        let rawMisses = 0, paddedMisses = 0
        let union=0, overlap=0, perimeter=0, nearby=0
        const foreground=(x,y)=>mask.data[y*w+x]>=132
        for (let y=3;y<h-3;y++) for (let x=3;x<w-3;x++) {
          const i=y*w+x, expected=known[i*4+3]>=128, actual=foreground(x,y)
          if (padded[i*4+3]<8 && Math.max(cut[i*4],cut[i*4+1],cut[i*4+2])<8) {
            if (y < h*.55) upper++
            else lower++
          }
          if (expected && y < .35*h) {
            if (!actual) rawMisses++
            if (padded[i*4+3] < 128) paddedMisses++
          }
          if (expected||actual) union++
          if (expected&&actual) overlap++
          if (expected && (known[(i+1)*4+3]<128 || known[(i-1)*4+3]<128 || known[(i+w)*4+3]<128 || known[(i-w)*4+3]<128)) {
            perimeter++
            let inside=false, outside=false
            for(let v=-3;v<=3;v++) for(let u=-3;u<=3;u++) {
              if (foreground(x+u,y+v)) inside=true
              else outside=true
            }
            if(inside && outside) nearby++
          }
        }
        outlines.push([overlap/union,nearby/perimeter])
        headMisses.push([rawMisses,paddedMisses])
        lowerJoins.push([upper,lower])
      }
      // Replay a closer camera view of the windblown hair, with the same crop
      // on its reference matte so detail and background can be measured.
      const crop = [photo.width * .51, photo.height * .10, photo.width * .25, photo.width * .25 * h/w]
      scene.drawImage(photo,...crop,0,0,w,h)
      const [sx, sy, sw, sh] = crop
      alpha.drawImage(matte,sx*matte.width/photo.width,sy*matte.height/photo.height,
        sw*matte.width/photo.width,sh*matte.height/photo.height,0,0,w,h)
      time += 500
      let closeMask
      for (let n=0;n<3;n++) {
        const image = await createImageBitmap(scene.canvas)
        const result = await send({type:'frame',image,timestamp:time},[image])
        result.bodyFrame?.close(); closeMask = result.mask; time += 110
      }
      const closeTruth = alpha.getImageData(0,0,w,h).data
      const closeCut = bodyCut.update(closeMask.data).data
      let head = 0, retained = 0
      for (let y=0;y<.80*h;y++) for (let x=0;x<.73*w;x++) {
        const j = (y*w+x)*4
        if (closeTruth[j] < 128) continue
        head++
        if (closeCut[j+3] >= 128) retained++
      }
      const closeHead = retained / head
      photo.close(); matte.close()
      return {out,outlines,headMisses,lowerJoins,closeHead}
    } finally { worker.terminate() }
  })
  console.log('Detail probes', JSON.stringify(details))
  assert.ok(details.out[0].seen >= 2, 'two independent hand tracks')
  for (const [iou, nearContour] of details.outlines) {
    assert.ok(iou>.84 && nearContour>.78, `two-person boundary ${iou}, ${nearContour}`)
  }
  assert.ok(details.closeHead > .94, `close-up retains the head and windblown hair: ${details.closeHead}`)
  for (const [raw,padded] of details.headMisses) assert.ok(padded <= raw*.5, 'paper covers the loose head outline in the paired photograph')
  for (const [upper,lower] of details.lowerJoins) assert.ok(upper === 0 && lower > 300, 'a photographic crowd gets a joined lower edge and detailed upper silhouettes')
  for (const result of details.out) {
    assert.ok(result.inside.every(p=>p>145), 'raised fingers, outstretched arms and bent legs')
    assert.ok(result.outside.every(p=>p<125), 'open gaps between fingers and limbs')
  }
  await checkTimedPhoto(page)
  await checkPunchPlacement(page)
  await page.close()

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true })
  await phone.addInitScript(() => {
    sessionStorage.setItem('paper-punch.stock.v1', '163')
    window.failPreparation = true
    const broken = URL.createObjectURL(new Blob(["onmessage = () => postMessage({type:'error'})"], {type:'text/javascript'}))
    window.Worker = class extends Worker {
      constructor(url, options) {
        super(window.failPreparation && String(url).includes('paper-punch-worker') ? broken : url, options)
      }
    }
    Object.defineProperty(MediaDevices.prototype, 'getUserMedia', {value: () => Promise.reject(new DOMException('Denied', 'NotAllowedError'))})
  })
  await phone.goto(origin + '/#paper-punch')
  const retry = phone.getByRole('button', { name: '인식 재시도' })
  await retry.waitFor()
  assert.ok(await phone.locator('.paper-entry .start-primary').isDisabled())
  await phone.getByRole('button', { name: '카메라 없이 미리보기' }).tap()
  await phone.getByRole('button', { name: '미리보기 닫기' }).tap()
  await phone.evaluate(() => { window.failPreparation = false })
  await retry.tap()
  await phone.locator('.paper-entry .start-primary').tap()
  await phone.waitForFunction(() => document.querySelector('.paper-feedback').textContent.includes('권한'))
  await phone.getByRole('button', { name: '카메라 없이 미리보기' }).tap()
  await phone.waitForFunction(() => performance.getEntriesByName(location.origin + '/paper-punch/seaside-mask.png').length)
  for (const [width,height] of [[390,844],[844,390],[320,568]]) {
    await phone.setViewportSize({width,height})
    await checkSpread(phone, 'stack')
    await checkCameraControls(phone)
    const dock = await phone.locator('.paper-controls').boundingBox()
    assert.ok(dock.x >= 0 && dock.y >= 0 && dock.x + dock.width <= width && dock.y + dock.height <= height)
    if (!safari && width === 390) await phone.screenshot({ path: output + '03-mobile.png' })
  }
  const canvas = phone.locator('.paper-art'), box = await canvas.boundingBox()
  const picture = await canvas.evaluate(c => c.toDataURL())
  if (safari) {
    await canvas.focus(); await phone.keyboard.press('ArrowRight')
  } else {
    const cdp = await phone.context().newCDPSession(phone)
    const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    const x = box.x + box.width / 2, y = box.y + box.height * .25
    await touch('touchStart', [{x,y}]); await touch('touchMove', [{x:x+54,y:y+22}]); await touch('touchEnd', [])
  }
  assert.notEqual(await canvas.evaluate(c => c.toDataURL()), picture)
  await phone.evaluate(() => Object.defineProperties(navigator, {
    canShare: { configurable: true, value: () => false },
    share: { value: async () => { throw new DOMException('Dismissed', 'AbortError') } },
  }))
  const phoneShutter = phone.getByRole('button', { name: '사진 촬영' })
  const photoDialog = phone.getByRole('dialog', { name: '촬영한 사진' })
  await phoneShutter.tap()
  await photoDialog.waitFor()
  const img = photoDialog.locator('img')
  await img.evaluate(el => el.decode())
  const frozen = await img.getAttribute('src')
  const nextDownload = phone.waitForEvent('download')
  await photoDialog.getByRole('link', { name: 'JPG 다운로드' }).tap()
  assert.match((await nextDownload).suggestedFilename(), /\.jpg$/)
  await photoDialog.getByRole('button', { name: '닫기' }).tap()
  await phone.waitForFunction(() => !document.querySelector('.paper-photo img').getAttribute('src'))
  await phone.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: () => true }))
  await phoneShutter.tap()
  await photoDialog.waitFor()
  assert.notEqual(await img.getAttribute('src'), frozen)
  await photoDialog.getByRole('button', { name: '닫기' }).tap()
  await phone.getByRole('button', { name: '종이 리셋' }).tap()
  assert.notEqual(await phone.evaluate(() => sessionStorage.getItem('paper-punch.stock.v1')), '163')
  await phone.getByRole('button', { name: '미리보기 닫기' }).tap()
  await phone.getByRole('button', { name: '카메라로 시작' }).waitFor()
  await checkCustomPunch(phone)
  console.log('PASS real segmentation of entering, moving and leaving people; paired camera/stock; reset; tab cleanup; mobile layout, camera denial and touch.')
} finally { await browser.close() }
