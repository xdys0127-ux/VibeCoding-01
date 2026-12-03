import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0, open: false } })
let browser
try {
  browser = await chromium.launch({ channel: process.env.GUESTBOOK_BROWSER || 'chrome' })
  const url = `http://127.0.0.1:${server.httpServer.address().port}${server.config.base}`
  for (const width of [1280, 390, 320]) {
    const page = await browser.newPage({ viewport: { width, height: width === 1280 ? 800 : 740 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const records = Array.from({ length: 11 }, (_, i) => ({
      id: crypto.randomUUID(), name: `방문자 ${i + 1}`, message: '꽃이 예뻐서 잠시 쉬어 갑니다. '.repeat(10),
      x: (i * .39) % 1, y: (i * .71) % 1, flower: i % 10,
      created_at: new Date(Date.UTC(2026, 0, 20 - i)).toISOString(),
    }))
    let writes = 0, failRead = true, loseResponse = true
    await page.route('**/rest/v1/flower_guestbook?**', async route => {
      const req = route.request(), params = new URL(req.url()).searchParams
      if (req.method() === 'POST') {
        const entry = req.postDataJSON()
        if (records.some(row => row.id === entry.id)) return route.fulfill({ status: 409, json: {} })
        const row = { ...entry, x: .42, y: .8, flower: 7, created_at: new Date().toISOString() }
        records.unshift(row)
        writes++
        if (loseResponse) { loseResponse = false; return route.abort('failed') }
        return route.fulfill({ status: 201, json: [row] })
      }
      if (failRead) { failRead = false; return route.fulfill({ status: 503, json: {} }) }
      if (params.has('id')) return route.fulfill({ json: records.filter(r => 'eq.' + r.id === params.get('id')) })
      const cursor = params.get('or')
      const index = cursor ? records.findIndex(r => cursor.includes(r.id)) : -1
      const start = cursor?.includes('id.lte.') ? index : index + 1
      return route.fulfill({ json: records.slice(start, start + Number(params.get('limit'))) })
    })
    await page.goto(url)
    await page.getByRole('link', { name: '방명록', exact: true }).click()
    const tab = page.getByRole('button', { name: '방명록 쓰기', exact: true })
    assert.equal(await page.locator('#panel-guestbook h1').count(), 0)
    assert.equal(await page.getByLabel('이름', { exact: true }).isVisible(), false)
    const tabBox = await tab.boundingBox()
    assert.ok(tabBox && tabBox.x < 2 && Math.abs(tabBox.y + tabBox.height / 2 - page.viewportSize().height / 2) < 3)
    await page.getByRole('button', { name: '다시 불러오기' }).click()
    const flowers = page.locator('.garden-flower'), cards = page.locator('.garden-story')
    await flowers.first().waitFor()
    assert.equal(await flowers.count(), 6)
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.evaluate(() => document.fonts.check('20px Hippie')), true)
    for (let i = 0; i < 4; i++) await flowers.nth(i).click()
    assert.equal(await cards.count(), 3)
    assert.equal(await flowers.first().getAttribute('aria-expanded'), 'false')
    const boxes = await cards.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().toJSON()))
    for (const [i, a] of boxes.entries()) {
      assert.ok(a.left >= 0 && a.right <= width)
      for (const b of boxes.slice(i + 1)) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
    }
    for (const img of await page.locator('.garden-sway img').all()) assert.ok(await img.evaluate(i => i.complete && i.naturalWidth > 0))
    if (process.env.GUESTBOOK_QA_DIR) await page.screenshot({ path: `${process.env.GUESTBOOK_QA_DIR}/garden-${width}.png` })
    await page.locator('.garden-scene').click({ position: { x: 8, y: 8 } })
    assert.equal(await cards.count(), 0)
    await page.getByRole('button', { name: '다음 언덕' }).click()
    await page.getByText('2번째 언덕').waitFor()
    assert.equal(await flowers.count(), 5)
    await tab.click()
    await page.getByLabel('이름', { exact: true }).fill('수업 친구')
    await page.keyboard.press('Escape')
    assert.equal(await tab.getAttribute('aria-expanded'), 'false')
    await tab.click()
    assert.equal(await page.getByLabel('이름', { exact: true }).inputValue(), '수업 친구')
    const message = '다음 봄에도 만나요 <3'
    await page.getByLabel('하고 싶은 말').fill(message)
    const submit = page.getByRole('button', { name: '작성하기' })
    await submit.click()
    await page.getByText(/저장을 확인하지/).waitFor()
    assert.equal(await page.getByLabel('하고 싶은 말').inputValue(), message)
    await submit.click()
    await page.getByText('꽃을 심었어요.', { exact: true }).waitFor()
    assert.equal(await tab.getAttribute('aria-expanded'), 'false')
    assert.equal(await cards.count(), 0)
    const planted = page.getByRole('button', { name: /수업 친구의/ })
    assert.equal(await planted.getAttribute('aria-expanded'), 'false')
    assert.equal(await planted.locator('.garden-flower-image').evaluate(img => getComputedStyle(img).opacity), '1')
    assert.equal(await planted.locator('.garden-bud-image').evaluate(img => getComputedStyle(img).opacity), '0')
    await planted.click()
    assert.equal(await cards.locator('p').textContent(), message)
    assert.equal(writes, 1)
    assert.equal(await page.locator('.garden-form textarea').inputValue(), '')
    await page.reload()
    await planted.focus()
    await page.keyboard.press('Enter')
    assert.equal(await cards.locator('p').textContent(), message)
    await page.keyboard.press('Escape')
    assert.equal(await cards.count(), 0)
    await page.getByRole('link', { name: '예제 홈으로' }).click()
    await page.goBack()
    await planted.waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`꽃 방명록 ${width}px 통과`)
  }
} finally {
  await browser?.close()
  await server.close()
}
