import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const deployedUrl = process.env.WORKSHOP_QA_URL
const server = deployedUrl ? null : await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0, open: false } })
const url = deployedUrl ?? `http://127.0.0.1:${server.httpServer.address().port}${server.config.base}`
async function checkPortrait(img) {
  await img.decode()
  return {
    url: img.currentSrc,
    ratio: img.naturalWidth / img.naturalHeight,
    fit: getComputedStyle(img).objectFit,
  }
}
let browser
try {
  browser = await chromium.launch({ channel: process.env.WORKSHOP_QA_BROWSER || 'chrome' })
  const visitors = [
    { width: 1440, height: 900, birthday: '1991-08-11', sign: 'leo', label: '사자자리' },
    { width: 390, height: 844, birthday: '1996-02-29', sign: 'pisces', label: '물고기자리', mobile: true },
    { width: 320, height: 568, birthday: '1993-11-05', sign: 'scorpio', label: '전갈자리', mobile: true },
    { width: 844, height: 390, birthday: '1992-01-06', sign: 'capricorn', label: '염소자리', mobile: true, reduced: true },
  ]
  for (const { width, height, birthday, sign, label, mobile = false, reduced = false } of visitors) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: reduced ? 'reduce' : 'no-preference' })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(url)
    const shortcut = page.getByRole('link', { name: '운세 동화책', exact: true })
    await shortcut.waitFor()
    if (mobile) await shortcut.tap()
    else await shortcut.dblclick()
    const panel = page.locator('#panel-fortune-storybook')
    const form = panel.locator('form')
    const cover = panel.getByRole('button', { name: '동화책 펼치기' })
    const stage = panel.locator('.fortune-book-stage')
    const next = panel.getByRole('button', { name: '다음 장' })
    const previous = panel.getByRole('button', { name: '이전 장' })
    const progress = panel.locator('#fortune-progress')
    await form.waitFor()
    assert.equal(await cover.isVisible(), false)
    const reading = /freehoroscopeapi\.com\/api\/v1\/get-horoscope\/daily/
    let releaseResponse
    const allowResponse = new Promise(resolve => { releaseResponse = resolve })
    await page.route(reading, async route => {
      const response = await route.fetch()
      await allowResponse
      await route.fulfill({ response })
    })
    await form.getByLabel('생년월일').fill(birthday)
    await form.getByLabel('태어난 시간').fill('08:42')
    await form.getByLabel('성별').selectOption({ label: '여성' })
    const result = page.waitForResponse(response => reading.test(response.url()))
    await form.getByRole('button', { name: '내 동화책 만들기' }).click()
    await form.getByRole('progressbar').waitFor()
    assert.match(await form.getByRole('status').textContent(), new RegExp(label))
    releaseResponse()
    const response = await result
    assert.equal(response.status(), 200)
    assert.deepEqual([...new URL(response.url()).searchParams.entries()], [['sign', sign]])
    assert.equal((await response.json()).data.sign.toLowerCase(), sign)
    await cover.waitFor()
    const coverArt = await cover.locator('img').evaluate(checkPortrait)
    assert.equal(coverArt.ratio, .8)
    assert.equal(coverArt.fit, 'contain')
    assert.equal(await form.isVisible(), false)
    assert.match(await panel.locator('#fortune-reading-date').textContent(), new RegExp(label))
    await cover.click()
    await next.waitFor()
    assert.equal(await progress.textContent(), '1 / 10장')
    if (!reduced) {
      const bounds = await panel.locator('.fortune-spread').boundingBox()
      await panel.locator('.fortune-spread').scrollIntoViewIfNeeded()
      const box = await panel.locator('.fortune-spread').boundingBox()
      const x = box.x + bounds.width * .78
      const y = Math.max(5, box.y + Math.min(80, box.height / 2))
      if (mobile) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 76, y }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x - 76, y, { steps: 5 })
        await page.mouse.up()
      }
      await panel.locator('.fortune-leaf').waitFor()
      await panel.locator('.fortune-leaf').waitFor({ state: 'detached' })
      assert.equal(await stage.getAttribute('data-turning'), null)
      assert.match(await panel.locator('.fortune-page-copy').textContent(), /풀빛 끈/)
      await previous.click()
      await page.waitForFunction(() => document.querySelector('#fortune-progress')?.textContent === '1 / 10장' &&
        !document.querySelector('.fortune-book-stage[data-turning]'))
    }
    const images = []
    for (let number = 1; number <= 10; number++) {
      assert.equal(await progress.textContent(), `${number} / 10장`)
      const art = await panel.locator('.fortune-spread > img').evaluate(checkPortrait)
      assert.equal(art.ratio, .8)
      assert.equal(art.fit, 'contain')
      images.push(art.url)
      if (number < 10) {
        await next.click()
        await page.waitForFunction(expected => document.querySelector('#fortune-progress')?.textContent === expected &&
          !document.querySelector('.fortune-book-stage[data-turning]'), `${number + 1} / 10장`)
      }
    }
    assert.equal(new Set(images).size, 10)
    assert.ok(await next.isDisabled())
    await panel.getByText('오늘의 운세 원문', { exact: true }).click()
    assert.ok(await panel.locator('.fortune-original').isVisible())
    await panel.getByRole('button', { name: '입력 수정' }).click()
    assert.equal(await form.getByLabel('생년월일').inputValue(), birthday)
    await page.getByRole('link', { name: '예제 홈으로' }).click()
    await shortcut.waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`${width} × ${height} ${label} · 공개 API, 표지, 그림책 10장 통과`)
  }
} finally {
  await browser?.close()
  await server?.close()
}
