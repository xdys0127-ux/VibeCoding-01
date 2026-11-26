import { openExample } from './qa-example-navigation.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root = fileURLToPath(new URL('..', import.meta.url)), output = join(root, '자료/목도리 뜨기/검증/결과')
const origin = process.env.SCARF_QA_URL || 'http://localhost:4180'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, executablePath: process.env.SCARF_QA_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const results = []
try {
  for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844], ['small', 320, 568], ['landscape', 844, 390]]) {
    if (process.env.SCARF_QA_VIEWPORT && process.env.SCARF_QA_VIEWPORT !== name) continue
    const context = await browser.newContext({ viewport: { width, height }, isMobile: width < 900, hasTouch: width < 900 })
    const page = await context.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message))
    await page.route('**/__scarf_portrait.jpg', r => r.fulfill({ path: join(root, '자료/Snow/검증/portrait.jpg') }))
    await page.addInitScript(() => {
      window.__stream = null
      navigator.mediaDevices.getUserMedia = async () => {
        const image = new Image(); image.src = '/__scarf_portrait.jpg'; await image.decode()
        const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 480
        const ctx = canvas.getContext('2d'), stream = canvas.captureStream(30); window.__stream = stream
        const draw = () => { ctx.fillStyle = '#bfc4c0'; ctx.fillRect(0, 0, 640, 480); const w = 480 * image.width / image.height; ctx.drawImage(image, (640 - w) / 2, 0, w, 480); if (stream.getVideoTracks()[0].readyState === 'live') requestAnimationFrame(draw) }; draw(); return stream
      }
    })
    await page.goto(origin + '/#scarf')
    assert.equal(await page.locator('.workshop-example').count(), 17)
    const worker = await page.request.get(origin + '/vision/scarf-vision-worker.js')
    assert.equal(await worker.text(), await readFile(join(root, 'public/vision/scarf-vision-worker.js'), 'utf8'))
    await page.locator('.scarf-start').click()
    await page.waitForFunction(() => document.querySelector('.scarf-page').dataset.camera === 'live' && document.querySelector('.scarf-page').dataset.face === 'true', {}, { timeout: 45000 })
    await page.locator('#scarf-category-yarn').click()
    await page.locator('[data-color="#bb6170"]').click()
    await page.locator('#scarf-category-knit').click()
    for (let i = 0; i < 30; i++) await page.locator('.scarf-manual').click()
    await page.locator('.scarf-finish').click()
    assert.equal(await page.locator('.scarf-page').getAttribute('data-mode'), 'wear')
    await page.locator('.scarf-fitting').scrollIntoViewIfNeeded()
    await page.screenshot({ path: join(output, `production-${name}.png`) })
    await page.locator('.scarf-resume').click(); assert.equal(await page.locator('.scarf-page').getAttribute('data-rows'), '30')
    await openExample(page, 'fireworks')
    assert.equal(await page.evaluate(() => __stream.getVideoTracks()[0].readyState), 'ended')
    assert.deepEqual(errors, [])
    results.push({ name, viewport: { width, height }, worker: 'unchanged classic script', camera: 'real local face inference', rows: 30, finished: true, resumed: true, cameraReleased: true, errors })
    console.log(`${name}: passed`); await context.close()
  }
  await writeFile(join(output, 'production.json'), JSON.stringify({ origin, results }, null, 2) + '\n')
} finally { await browser.close() }
