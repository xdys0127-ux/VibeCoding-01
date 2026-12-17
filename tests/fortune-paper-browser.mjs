import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { preview } from 'vite'

const deployed = process.env.WORKSHOP_QA_URL
const server = deployed ? null : await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0 } })
const url = deployed ?? 'http://127.0.0.1:' + server.httpServer.address().port + server.config.base
const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()).slice(0, 7)
const browser = process.env.WORKSHOP_QA_BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' })

// Sample the middle of a turning face after painting the underlying page a
// contrasting color. A transparent face or a cut through its middle shows it.
async function sampleRGB(page, x, y) {
  const shot = await page.screenshot({ clip: { x: Math.floor(x), y: Math.floor(y), width: 1, height: 1 } })
  return page.evaluate(async base64 => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + base64
    await image.decode()
    const context = document.createElement('canvas').getContext('2d')
    context.drawImage(image, 0, 0)
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
  }, shot.toString('base64'))
}
try {
  for (const width of [1024, 320]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 }, reducedMotion: 'reduce' })
    await page.route('**/get-horoscope/monthly?*', r => r.fulfill({ json: { data: {
      date: month, sign: 'leo', period: 'monthly', horoscope: 'A rewarding month for friends.',
    } } }))
    await page.goto(url + '#fortune-storybook')
    await page.getByLabel('생년월일').fill('1998-08-05')
    await page.getByRole('button', { name: '이번 달 운세 조회' }).click()
    await page.getByRole('button', { name: '이 운세로 책 열기' }).click()
    const cover = page.locator('.fortune-cover')
    await cover.waitFor()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const bookStage = page.locator('.fortune-book-stage')
    const closed = await cover.boundingBox()
    const startX = closed.x + closed.width - 2, startY = closed.y + 60
    const detailsTop = (await page.locator('.fortune-details').boundingBox()).y
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX - 8, startY)
    assert.ok(Math.abs((await bookStage.boundingBox()).height - closed.height) < 10, 'Book jumped at lift')
    await page.mouse.up()
    await page.waitForFunction(() => !document.querySelector('.fortune-book-stage[data-turning]'))
    assert.deepEqual(await cover.boundingBox(), closed)
    assert.ok(Math.abs((await page.locator('.fortune-details').boundingBox()).y - detailsTop) <= 1)

    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX - closed.width, startY, { steps: 12 })
    const finalPose = await bookStage.boundingBox()
    const detailsAtLanding = (await page.locator('.fortune-details').boundingBox()).y
    const leftPlate = page.locator('.fortune-spread .fortune-plate')
    if (width > 600) {
      const innerCover = page.locator('.fortune-cover-lining .fortune-plate')
      assert.equal(await innerCover.getAttribute('src'), await leftPlate.getAttribute('src'))
      const back = await innerCover.boundingBox(), first = await leftPlate.boundingBox()
      for (const key of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(back[key] - first[key]) < 2, 'Mismatched inside cover ' + key)
    }
    await page.mouse.up()
    await page.locator('.fortune-next').waitFor()
    assert.ok(Math.abs((await bookStage.boundingBox()).height - finalPose.height) < 1)
    assert.ok(Math.abs((await page.locator('.fortune-details').boundingBox()).y - detailsAtLanding) <= 1)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (let i = 1; i < 10; i++) await page.getByRole('button', { name: '다음 장' }).click()
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const stage = page.locator('.fortune-book-stage')
    await stage.scrollIntoViewIfNeeded()
    const box = await stage.boundingBox()
    const y = Math.max(40, box.y + box.height * .35)
    const start = box.x + box.width * .88
    await page.mouse.move(start, y)
    await page.mouse.down()
    for (const progress of [.25, .72]) {
      await page.mouse.move(start - box.width * progress, y, { steps: 5 })
      const front = page.locator('.fortune-front'), reverse = page.locator('.fortune-reverse')
      const surface = width > 600 && progress > .5 ? reverse : front
      assert.ok(await surface.isVisible())
      assert.equal(await (surface === front ? reverse : front).isVisible(), false)
      assert.equal(await stage.locator(':scope > .fortune-spread').isVisible(), false)
      const layer = page.locator('.fortune-turn-layer')
      assert.equal(await layer.evaluate(e => getComputedStyle(e).overflow), 'visible')
      const face = await surface.boundingBox()
      const sx = face.x + face.width * .68, sy = face.y + face.height * .52
      const style = await page.addStyleTag({ content: '.fortune-underneath *, .fortune-stationary * { visibility:hidden } .fortune-underneath,.fortune-stationary { background:#ff00ff !important }' })
      const before = await sampleRGB(page, sx, sy)
      await style.evaluate(e => { e.textContent = e.textContent.replace('#ff00ff', '#00ffff') })
      assert.deepEqual(await sampleRGB(page, sx, sy), before, 'Underprinting leaked through the moving paper')
      await style.evaluate(e => e.remove())
      assert.ok(await layer.evaluate(e => e.offsetHeight + 1 >= e.querySelector('.fortune-underneath').scrollHeight))
    }
    // Retract instead of committing; the outgoing page must be the only live spread.
    await page.mouse.move(start - 3, y, { steps: 5 })
    await page.mouse.up()
    await page.locator('.fortune-turn-layer').waitFor({ state: 'detached' })
    assert.equal(await page.locator('#fortune-progress').innerText(), '10 / 10장')
    await page.getByRole('button', { name: '이번 달 총평 보기' }).click()
    await page.waitForFunction(() => document.querySelector('#fortune-progress').textContent === '이달의 총평')
    await page.locator('.fortune-calculation summary').click()
    const tall = (await stage.boundingBox()).height
    await page.getByRole('button', { name: '이전 장' }).click()
    const overlay = page.locator('.fortune-turn-layer')
    await overlay.waitFor()
    assert.ok((await overlay.boundingBox()).height >= tall - 1)
    await overlay.waitFor({ state: 'detached' })
    assert.equal(await page.locator('#fortune-progress').innerText(), '10 / 10장')
    await page.close()
    console.log(width + 'px · 앞뒷면 차폐, 긴 장 높이, 되돌리기 통과')
  }
} finally { await browser.close(); await server?.close() }
