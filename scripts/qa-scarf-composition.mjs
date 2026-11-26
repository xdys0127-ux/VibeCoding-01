import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = join(root, '자료/목도리 뜨기/검증/결과')
const origin = process.env.SCARF_QA_URL || 'https://localhost:5173'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, executablePath: process.env.SCARF_QA_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const results = []
const closeTo = (a, b) => assert.ok(Math.abs(a - b) < .1, `${a} != ${b}`)
try {
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } }), errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.route('**/__portrait.jpg', route => route.fulfill({ path: join(root, '자료/Snow/검증/portrait.jpg') }))
    await page.route('**/src/scarf.ts*', async route => {
      const response = await route.fetch(), body = await response.text(), needle = 'return { setActive(value) {'
      assert.ok(body.includes(needle))
      await route.fulfill({ contentType: 'text/javascript', body: body.replace(needle, `globalThis.__scarfCompositionQA={freeze:()=>{vision?.close();vision=null;neckSeen=Infinity},view:()=>displayedCamera}; ${needle}`) })
    })
    await page.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const photo = new Image(); photo.src = '/__portrait.jpg'; await photo.decode()
        const c = document.createElement('canvas'); c.width = 640; c.height = 480
        const g = c.getContext('2d'), stream = c.captureStream(30)
        function draw() { g.fillStyle = '#bfc4c0'; g.fillRect(0, 0, 640, 480); const w = 480 * photo.width / photo.height; g.drawImage(photo, (640 - w) / 2, 0, w, 480); if (stream.getTracks()[0].readyState === 'live') requestAnimationFrame(draw) }
        draw(); return stream
      }
    })
    await page.goto(origin + '/#scarf'); await page.locator('.scarf-start').click()
    await page.waitForFunction(() => document.querySelector('.scarf-page').dataset.face === 'true', {}, { timeout: 45000 })
    await page.evaluate(() => __scarfCompositionQA.freeze())
    for (const category of ['knit', 'stitch', 'decorate', 'camera']) {
      const tab = page.locator(`#scarf-category-${category}`)
      if (await tab.getAttribute('aria-expanded') !== 'true') await tab.click()
      assert.equal(await page.locator('.scarf-tool-panel:visible').count(), 1)
      assert.equal(await page.locator('.scarf-tool-panel select:visible, .scarf-tool-panel details:visible, .scarf-tool-panel [role=tab]:visible').count(), 0)
    }
    await page.locator('#scarf-category-knit').click()
    await page.locator('[data-scarf-choice=scarf-weight][data-value="0.6"]').click()
    await page.locator('.scarf-manual').evaluate(b => { for (let i = 0; i < 120; i++) b.click() })
    await page.locator('#scarf-category-decorate').click()
    await page.locator('[data-scarf-motif=heart]').click(); await page.locator('[data-scarf-motif=character-4]').click()
    assert.equal(await page.locator('[data-scarf-motif][aria-pressed=true]').count(), 2)
    assert.match(await page.locator('.scarf-motif-detail').innerText(), /섬세한/)
    await page.screenshot({ path: join(output, `choices-${width}.png`) })
    await page.locator('.scarf-finish').click()
    assert.equal(await page.locator('[data-scarf-choice=scarf-style][data-value=hood]').isDisabled(), true)
    await page.locator('[data-scarf-choice=scarf-style][data-value=drape]').click()
    const view = () => page.evaluate(() => __scarfCompositionQA.view())
    await page.waitForTimeout(150); const full = await view()
    await page.locator('.scarf-size').fill('0.6'); await page.waitForTimeout(150); const small = await view()
    closeTo(small.neck.x, full.neck.x); closeTo(small.neck.y, full.neck.y)
    closeTo(small.width / full.width, .6); closeTo(small.neck.width / full.neck.width, .6)
    await page.locator('#scarf-category-camera').click(); await page.locator('.scarf-zoom').fill('0.5')
    await page.waitForTimeout(150); const zoomed = await view()
    closeTo(zoomed.neck.x, full.neck.x); closeTo(zoomed.neck.y, full.neck.y)
    closeTo(zoomed.width / small.width, .5 / .85)
    await page.locator('#scarf-category-camera').click()
    const dx = width < 500 ? 26 : 80, dy = 45
    await page.mouse.move(width / 2, height * .6); await page.mouse.down(); await page.mouse.move(width / 2 + dx, height * .6 + dy, { steps: 8 }); await page.mouse.up()
    await page.waitForTimeout(150); const moved = await view()
    closeTo(moved.x - zoomed.x, dx); closeTo(moved.y - zoomed.y, dy)
    closeTo(moved.neck.x - zoomed.neck.x, dx); closeTo(moved.neck.y - zoomed.neck.y, dy)
    const video = await page.locator('.scarf-video').boundingBox(), stage = await page.locator('.scarf-page').boundingBox()
    closeTo(video.x - stage.x, moved.x); closeTo(video.y - stage.y, moved.y); closeTo(video.width, moved.width)
    await page.screenshot({ path: join(output, `camera-follow-${width}.png`) })
    await page.locator('#scarf-category-fit').click()
    await page.locator('.scarf-offset').fill('0.2'); await page.waitForTimeout(150); const raised = await view()
    closeTo(raised.y - moved.y, moved.neck.width * .2); closeTo(raised.neck.y - moved.neck.y, moved.neck.width * .2)
    const download = page.waitForEvent('download'); await page.locator('.scarf-save').click(); await (await download).saveAs(join(output, `camera-follow-save-${width}.png`))
    await page.locator('.scarf-auto-fit').click(); await page.waitForTimeout(150)
    closeTo((await view()).zoom, .5)
    await page.locator('.scarf-resume').click(); assert.equal(await page.locator('.scarf-page').getAttribute('data-rows'), '120')
    await page.locator('[data-scarf-choice=scarf-direction][data-value=width]').click()
    await page.locator('.scarf-manual').evaluate(b => { for (let i = 0; i < 50; i++) b.click() })
    await page.locator('#scarf-category-decorate').click(); assert.match(await page.locator('.scarf-motif-detail').innerText(), /가는 코|섬세한/)
    assert.equal(await page.locator('.scarf-length').innerText(), '144')
    assert.deepEqual(errors, []); results.push({ width, height, full, zoomed, moved, buttons: true, errors })
    await page.close()
  }
  const page = await browser.newPage(); await page.goto(origin + '/#scarf')
  const images = await page.evaluate(async () => {
    const { decorateScarf } = await import('/src/scarf-decoration.ts')
    return [.6, 1, 1.6, 2.8].map(weight => {
      const c = document.createElement('canvas'); c.width = 384; c.height = 720
      const g = c.getContext('2d'); g.fillStyle = '#e6d7b0'; g.fillRect(0, 0, c.width, c.height)
      decorateScarf(c, { motifs: ['heart', 'character-4'], color: '#a63e43', spacing: 1.3, layout: 'rows', fringe: 0 }, [{ colors: ['#e6d7b0'], pattern: 0, weight }])
      return { weight, image: c.toDataURL() }
    })
  })
  assert.equal(new Set(images.map(i => i.image)).size, 4)
  for (const { weight, image } of images) await writeFile(join(output, `motif-gauge-${weight}.png`), Buffer.from(image.split(',')[1], 'base64'))
  await writeFile(join(output, 'composition-results.json'), JSON.stringify(results, null, 2) + '\n')
  console.log('PASS: visible option buttons, thin/thick motifs, camera shrink/drag/height/auto-fit, saved photographs, desktop and mobile.')
} finally { await browser.close() }
