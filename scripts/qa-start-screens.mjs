import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = join(root, '자료/공통 시작 화면/검증')
const origin = process.env.START_QA_URL || 'https://localhost:5173'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader'] })
const results = []
try {
  for (const [width, height] of [[1440, 1000], [390, 844], [320, 568], [844, 390]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 700 })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => {
      window.__cameraRequests = 0
      navigator.mediaDevices.getUserMedia = async () => {
        window.__cameraRequests++
        throw new DOMException('QA denied', 'NotAllowedError')
      }
    })
    for (const [id, prefix] of [['snow', 'snow'], ['water-touch', 'water'], ['scarf', 'scarf'], ['clover', 'clover'], ['rubber-face', 'rubber'], ['minecraft', 'mine'], ['tarot-room', 'salon']]) {
      // A fresh entry state for each demo, including previously started demos.
      await page.goto(`${origin}/?start-qa=${id}-${width}#${id}`)
      const panel = page.locator('.example-panel:not([hidden])')
      await panel.locator('.start-primary').waitFor()
      const card = panel.locator('.start-content')
      const buttons = await card.locator('button').evaluateAll(nodes => nodes.map(element => {
        const box = element.getBoundingClientRect()
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
        return { text: element.textContent.trim(), x: box.x, y: box.y, width: box.width, height: box.height, reachable: element === hit || element.contains(hit) }
      }))
      for (const button of buttons) {
        assert.ok(button.x >= 0 && button.y >= 0 && button.x + button.width <= width + 1 && button.y + button.height <= height + 1 && button.height >= 44 && button.reachable, JSON.stringify({ id, width, button }))
      }
      assert.equal(await page.locator('.workshop-wordmark').count(), 0)
      await page.screenshot({ path: join(output, `${id}-${width}-start.png`) })
      if (id === 'tarot-room') {
        await panel.locator('.salon-enter:enabled').waitFor()
        await panel.locator('#salon-nickname').fill('레이아웃확인')
      } else {
        if (width === 390) {
          await panel.locator('.start-primary').click()
          await page.waitForFunction(selector => /권한|허용/.test(document.querySelector(selector).textContent), `.${prefix}-feedback`)
          assert.equal(await page.evaluate(() => window.__cameraRequests), 1)
          if (id === 'scarf') { await page.reload(); await panel.locator('.scarf-start-manual').waitFor() }
        }
        const requests = await page.evaluate(() => window.__cameraRequests)
        await panel.locator('.start-secondary').click()
        assert.equal(await card.isVisible(), false)
        assert.equal(await page.evaluate(() => window.__cameraRequests), requests, 'manual entry never requests camera access')
        if (id === 'snow') {
          // Moving cloud targets are keyboard operable; no stability wait needed.
          await panel.locator('[data-cloud]').first().focus(); await page.keyboard.press('Enter')
          await page.waitForFunction(() => Number(document.querySelector('.snow-page').dataset.flakes) > 0)
        }
        if (id === 'water-touch') {
          await page.mouse.move(width * .3, height * .4)
          await page.mouse.move(width * .5, height * .5, { steps: 10 })
          assert.equal(await panel.locator('.water-camera').isVisible(), true)
        }
        if (id === 'scarf') {
          await panel.locator('.scarf-manual').click()
          await page.waitForFunction(() => Number(document.querySelector('.scarf-page').dataset.rows) > 0)
        }
        if (id === 'clover') {
          assert.equal(await panel.locator('.clover-page').getAttribute('data-phase'), 'playing')
          await panel.locator('.clover-pause').click()
          assert.equal(await panel.locator('.clover-page').getAttribute('data-phase'), 'paused')
        }
        await page.screenshot({ path: join(output, `${id}-${width}-manual.png`) })
      }
      results.push({ id, width, height, buttons })
      console.log('PASS', id, width)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
  await writeFile(join(output, 'results.json'), JSON.stringify(results, null, 2))
} finally { await browser.close() }
