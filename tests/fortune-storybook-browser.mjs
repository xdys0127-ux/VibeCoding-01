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
    const picker = panel.locator('.fortune-picker')
    const cover = panel.getByRole('button', { name: '동화책 펼치기' })
    const stage = panel.locator('.fortune-book-stage')
    const next = panel.getByRole('button', { name: '다음 장' })
    const previous = panel.getByRole('button', { name: '이전 장' })
    const progress = panel.locator('#fortune-progress')
    await form.waitFor()
    assert.equal(await cover.isVisible(), false)
    const reading = /freehoroscopeapi\.com\/api\/v1\/get-horoscope\/monthly/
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
    await form.getByRole('button', { name: '이번 달 운세 조회' }).click()
    await picker.getByRole('progressbar').waitFor()
    assert.match(await picker.locator('#fortune-status').textContent(), new RegExp(label))
    releaseResponse()
    const response = await result
    assert.equal(response.status(), 200)
    assert.deepEqual([...new URL(response.url()).searchParams.entries()], [['sign', sign]])
    const { data } = await response.json()
    assert.equal(data.sign.toLowerCase(), sign)
    assert.equal(data.period, 'monthly')
    assert.match(data.date, /^\d{4}-\d{2}$/)
    await picker.locator('.fortune-preview').waitFor()
    assert.equal(await picker.locator('blockquote').textContent(), data.horoscope)
    await picker.getByRole('button', { name: '이 운세로 책 열기' }).click()
    await cover.waitFor()
    const coverArt = await cover.locator('.fortune-plate').evaluate(checkPortrait)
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
      const drag = bounds.width * .37
      if (mobile) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - drag, y }] })
        assert.equal(await stage.getAttribute('data-turning'), 'page')
        assert.equal(await progress.textContent(), '1 / 10장')
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x - 26, y, { steps: 3 })
        const fold = panel.locator('.fortune-leaf')
        const firstPose = await fold.evaluate(el => el.style.transform)
        await page.mouse.move(x - 10, y)
        assert.notEqual(await fold.evaluate(el => el.style.transform), firstPose)
        await page.mouse.up()
        await fold.waitFor({ state: 'detached' })
        assert.equal(await progress.textContent(), '1 / 10장')
        await page.mouse.move(x, y)
        await page.mouse.down()
        await page.mouse.move(x - drag, y, { steps: 5 })
        assert.equal(await stage.getAttribute('data-turning'), 'page')
        await page.mouse.up()
      }
      await panel.locator('.fortune-leaf').waitFor()
      await panel.locator('.fortune-leaf').waitFor({ state: 'detached' })
      assert.equal(await stage.getAttribute('data-turning'), null)
      assert.match(await panel.locator('.fortune-page-copy').textContent(), /풀빛 끈/)
      if (mobile) await previous.click()
      else {
        await page.mouse.move(box.x + box.width * .2, y)
        await page.mouse.down()
        await page.mouse.move(box.x + box.width * .65, y + 15, { steps: 6 })
        assert.equal(await progress.textContent(), '2 / 10장')
        await page.mouse.up()
      }
      await page.waitForFunction(() => document.querySelector('#fortune-progress')?.textContent === '1 / 10장' &&
        !document.querySelector('.fortune-book-stage[data-turning]'))
    }
    const images = []
    for (let number = 1; number <= 10; number++) {
      assert.equal(await progress.textContent(), `${number} / 10장`)
      const art = await panel.locator('.fortune-spread .fortune-plate').evaluate(checkPortrait)
      assert.equal(art.ratio, .8)
      assert.equal(art.fit, 'contain')
      images.push(art.url)
      const puppet = await panel.locator('.fortune-spread .fortune-puppet').evaluate(checkPortrait)
      assert.ok(puppet.url.endsWith('/guests/' + sign + '.webp'))
      if (number === 4 || number === 8) assert.ok(await panel.locator('.fortune-activity').isVisible())
      if (number < 10) {
        await next.click()
        await page.waitForFunction(expected => document.querySelector('#fortune-progress')?.textContent === expected &&
          !document.querySelector('.fortune-book-stage[data-turning]'), `${number + 1} / 10장`)
      }
    }
    assert.equal(new Set(images).size, 10)
    await panel.getByRole('button', { name: '이번 달 총평 보기' }).click()
    await page.waitForFunction(() => document.querySelector('#fortune-progress')?.textContent === '이달의 총평')
    const verdict = panel.locator('.fortune-verdict')
    assert.match(await verdict.locator('h2').innerText(), new RegExp(label))
    const points = Number((await verdict.locator('.fortune-score').innerText()).match(/(\d+) \/ 100점/)[1])
    assert.ok(points >= 0 && points <= 100)
    assert.ok(await verdict.locator('.fortune-verdict-text').innerText())
    assert.equal(await panel.locator('.fortune-original').textContent(), data.horoscope)
    await verdict.getByText('별빛 점수 계산법').click()
    assert.match(await verdict.locator('details p').innerText(), /자체 해석/)
    await previous.click()
    await page.waitForFunction(() => document.querySelector('#fortune-progress')?.textContent === '10 / 10장')

    await panel.getByText('이번 달 운세 원문', { exact: true }).click()
    assert.ok(await panel.locator('.fortune-original').isVisible())
    await panel.getByRole('button', { name: '입력 수정' }).click()
    assert.equal(await form.getByLabel('생년월일').inputValue(), birthday)
    if (reduced) {
      await page.unroute(reading)
      await page.route(reading, route => route.fulfill({ json: { data: {
        ...data, sign: 'aries', date: '2000-01',
      } } }))
      await form.getByLabel('생년월일').fill('1995-03-30')
      await form.getByRole('button', { name: '이번 달 운세 조회' }).click()
      await picker.getByText(/이번 달 운세를 불러오지 못했어요/).waitFor()
      assert.equal(await cover.isVisible(), false)
    }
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
