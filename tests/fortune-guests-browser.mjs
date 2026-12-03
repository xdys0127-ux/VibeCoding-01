import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const visitors = [
  ['03-27', 'aries'], ['05-02', 'taurus'], ['06-03', 'gemini'], ['07-06', 'cancer'],
  ['08-02', 'leo'], ['09-04', 'virgo'], ['10-09', 'libra'], ['11-04', 'scorpio'],
  ['12-03', 'sagittarius'], ['01-06', 'capricorn'], ['02-05', 'aquarius'], ['03-06', 'pisces'],
  ['03-27', 'aries'],
]
const readings = [
  ['listen', 'conversation'], ['rest', 'rest'], ['remember', 'memories'], ['choose', 'tasks'],
  ['fold', 'creativity'], ['cross', 'courage'], ['share', 'stars'],
]
const seoulMonth = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()).slice(0, 7)
const deployed = process.env.WORKSHOP_QA_URL
const server = deployed ? null : await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0 } })
const url = deployed ?? 'http://127.0.0.1:' + server.httpServer.address().port + server.config.base
const browser = await chromium.launch({ channel: process.env.WORKSHOP_QA_BROWSER || 'chrome' })
const titles = new Set()
const sprites = new Set()
try {
  for (const [i, [birthday, sign]] of visitors.entries()) {
    const [action, text] = readings[i % readings.length]
    const page = await browser.newPage({ viewport: { width: i % 2 ? 390 : 1200, height: 840 }, reducedMotion: 'reduce' })
    await page.route('**/get-horoscope/monthly?*', route => {
      assert.equal(new URL(route.request().url()).searchParams.get('sign'), sign)
      return route.fulfill({ json: { data: { sign, period: 'monthly', date: seoulMonth, horoscope: text } } })
    })
    await page.goto(url + '#fortune-storybook')
    await page.getByLabel('생년월일').fill('1998-' + birthday)
    await page.getByRole('button', { name: '이번 달 운세 조회' }).click()
    await page.getByRole('button', { name: '이 운세로 책 열기' }).click()
    const cover = page.locator('.fortune-cover')
    await cover.waitFor()
    titles.add(await cover.locator('.fortune-cover-title').innerText())
    const puppet = await cover.locator('.fortune-puppet').evaluate(async el => {
      await el.decode()
      return el.currentSrc
    })
    assert.ok(puppet.endsWith('/' + sign + '.webp'))
    sprites.add(puppet)
    await cover.click()
    const next = page.getByRole('button', { name: '다음 장' })
    const previous = page.getByRole('button', { name: '이전 장' })
    const stage = page.locator('.fortune-spread')
    const active = stage.locator('.fortune-activity')
    const buttons = active.getByRole('button')
    for (let j = 1; j < 4; j++) await next.click()
    const slider = active.getByRole('slider')
    if (await slider.count()) {
      await slider.focus()
      if (sign === 'libra') { await slider.press('ArrowRight'); await slider.press('ArrowRight') }
      else await slider.press('End')
    } else if (sign === 'virgo') await active.getByText('통통한 씨앗', { exact: true }).click()
    else {
      await buttons.first().click()
      if (!await stage.locator('[data-finished]').count()) await buttons.first().click()
    }
    assert.equal(await page.locator('#fortune-progress').innerText(), '4 / 10장')
    await stage.locator('[data-finished=true]').waitFor()
    assert.ok(await active.getByRole('status').innerText())
    for (let j = 4; j < 8; j++) await next.click()
    assert.equal(await stage.locator('.fortune-frame').getAttribute('data-challenge'), action)
    if (action === 'cross') await slider.press('End')
    else if (action === 'remember') await buttons.nth(1).click()
    else if (action === 'choose') await buttons.nth(2).click()
    else {
      await buttons.first().click()
      if (action === 'listen') await buttons.nth(1).click()
      if (action === 'fold' || action === 'share') await buttons.first().click()
    }
    await stage.locator('[data-finished=true]').waitFor()
    const payoff = await active.getByRole('status').innerText()
    assert.ok(payoff)
    await next.click()
    await previous.click()
    assert.equal(await active.getByRole('status').innerText(), payoff)
    await page.close()
    console.log(sign, action, '통과')
  }
  assert.equal(titles.size, 12)
  assert.equal(sprites.size, 12)
} finally {
  await browser.close()
  await server?.close()
}
