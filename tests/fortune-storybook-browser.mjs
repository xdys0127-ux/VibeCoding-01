import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const deployedUrl = process.env.WORKSHOP_QA_URL
const server = deployedUrl ? null : await preview({ mode: 'pages', preview: { host: '127.0.0.1', port: 0, open: false } })
const url = deployedUrl ?? `http://127.0.0.1:${server.httpServer.address().port}${server.config.base}`
let browser
try {
  browser = await chromium.launch({ channel: process.env.WORKSHOP_QA_BROWSER || 'chrome' })
  for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true], [320, 568, true], [844, 390, true]]) {
    const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(url)
    const icon = page.getByRole('link', { name: '운세 동화책', exact: true })
    const bounds = await icon.boundingBox()
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width)
    if (mobile) await icon.tap()
    else await icon.dblclick()
    const panel = page.locator('#panel-fortune-storybook')
    await panel.waitFor()
    assert.equal(new URL(page.url()).hash, '#fortune-storybook')
    await panel.locator('.art img').evaluate(img => img.decode())

    await panel.getByRole('button', { name: '겨울 동화 읽기' }).click()
    const pages = []
    for (let number = 1; number <= 10; number++) {
      assert.equal(await panel.locator('#fortune-progress').textContent(), `${number} / 10쪽`)
      pages.push(await panel.locator('#fortune-chapter-image').evaluate(async img => {
        await img.decode()
        return img.currentSrc
      }))
      if (number < 10) await panel.getByRole('button', { name: '다음 쪽' }).click()
    }
    assert.equal(new Set(pages).size, 10)
    assert.equal(await panel.getByRole('button', { name: '다음 쪽' }).isDisabled(), true)

    await panel.getByRole('button', { name: '표지로 돌아가기' }).click()
    await panel.getByText('오늘의 운세로 이야기 열기', { exact: true }).click()
    const leo = panel.locator('label').filter({ hasText: '사자자리' })
    if (mobile) await leo.tap()
    else await leo.click()
    assert.ok(await panel.getByRole('radio', { name: '사자자리' }).isChecked())
    const request = page.waitForResponse(response => response.url().includes('freehoroscopeapi.com/api/v1/get-horoscope/daily'))
    await panel.getByRole('button', { name: '운세와 동화 열기', exact: true }).click()
    assert.equal((await request).status(), 200)
    await panel.getByText('오늘의 운세 보기', { exact: true }).click()
    assert.ok(await panel.locator('#fortune-original').isVisible())
    assert.equal(await panel.locator('#fortune-progress').textContent(), '1 / 10쪽')

    await page.getByRole('link', { name: '예제 홈으로' }).click()
    await icon.waitFor()
    await page.getByRole('button', { name: '시작', exact: true }).click()
    await page.getByRole('searchbox', { name: '예제 이름 검색' }).fill('운세 동화책')
    await page.locator('.workshop-program-list').getByRole('link', { name: '운세 동화책', exact: true }).click()
    await panel.waitFor()
    assert.deepEqual(errors, [])
    await page.close()
    console.log(`${width} × ${height} 운세 동화책 통과`)
  }
} finally {
  await browser?.close()
  await server?.close()
}
