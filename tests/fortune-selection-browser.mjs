import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const deployed = process.env.WORKSHOP_QA_URL
const server = deployed ? null : await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0 } })
const url = deployed ?? 'http://127.0.0.1:' + server.httpServer.address().port + server.config.base
const month = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()).slice(0, 7)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 844 } })
  const calls = []
  const endpoint = 'https://freehoroscopeapi.com/api/v1/get-horoscope/monthly'
  const positive = 'An opportunity for growth. A rewarding month for friends.'
  const negative = 'Stress and conflict. A challenging conversation.'
  let reading = positive
  await page.route(endpoint + '?*', route => {
    const sign = new URL(route.request().url()).searchParams.get('sign')
    calls.push(sign)
    return route.fulfill({ json: { data: { sign, date: month, period: 'monthly', horoscope: reading } } })
  })
  await page.goto(url + '#fortune-storybook')
  await page.getByLabel('생년월일').fill('1994-08-03')
  const submit = page.getByRole('button', { name: '이번 달 운세 조회' })
  const confirm = page.getByRole('button', { name: '이 운세로 책 열기' })
  const picker = page.locator('.fortune-picker')
  const select = page.getByLabel('운세를 볼 별자리')
  await submit.click()
  await picker.locator('.fortune-preview').waitFor()
  assert.equal(await select.inputValue(), 'leo')
  await select.selectOption('libra')
  await picker.getByRole('heading', { name: /천칭자리 운세/ }).waitFor()
  for (const [i, expected] of [[0, 75], [1, 25]]) {
    await picker.getByText('제공 사이트에서 직접 고르기').click()
    assert.equal(await picker.locator('a').getAttribute('href'), 'https://freehoroscopeapi.com/explorer?endpoint=monthly')
    const field = picker.getByLabel('원문 JSON 또는 요청 주소')
    await field.fill(i ? endpoint + '?sign=scorpio' : JSON.stringify({ data: {
      period: 'monthly', date: month, sign: 'Scorpio', horoscope: 'External copy is never trusted as source.',
    } }))
    await picker.getByRole('button', { name: '선택한 운세 가져오기' }).click()
    await picker.getByRole('heading', { name: /전갈자리 운세/ }).waitFor()
    assert.equal(await picker.locator('blockquote').textContent(), reading)
    const count = calls.length
    await confirm.click()
    await page.getByRole('button', { name: '동화책 펼치기' }).click()
    assert.ok((await page.locator('.fortune-spread .fortune-puppet').getAttribute('src')).includes('scorpio'))
    for (let n = 1; n < 10; n++) await page.getByRole('button', { name: '다음 장' }).click()
    await page.getByRole('button', { name: '이번 달 총평 보기' }).click()
    const verdict = page.locator('.fortune-verdict')
    assert.match(await verdict.locator('h2').innerText(), /전갈자리 총평/)
    assert.equal(await verdict.locator('.fortune-score').innerText(), '별빛 점수 ' + expected + ' / 100점')
    assert.equal(await page.locator('.fortune-original').textContent(), reading)
    assert.equal(calls.length, count)
    if (i === 0) {
      reading = negative
      await page.getByRole('button', { name: '입력 수정' }).click()
      await submit.click()
      await picker.getByRole('heading', { name: /사자자리 운세/ }).waitFor()
      assert.equal(await picker.locator('blockquote').textContent(), negative)
    }
  }
  assert.deepEqual(calls, ['leo', 'libra', 'scorpio', 'leo', 'scorpio'])
  console.log('별자리 변경, 공식 주소·JSON 가져오기, 재조회, 동일 원문 총평 75점·25점 통과')
} finally { await browser.close(); await server?.close() }
