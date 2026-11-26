import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const output = join(root, '자료/공통 메뉴/검증')
const dist = join(root, 'dist')
const origin = 'https://workshop.test'
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
}
const ids = [
  'fireworks', 'bubble-wrap', 'character-orb', 'tarot', 'typing-dog', 'claw-machine', 'tarot-room', 'snow',
  'water-touch', 'scarf', 'akashic', 'clover', 'rubber-face', 'minecraft', 'paper-punch', 'voyage', 'pixel-studio',
]
const options = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options))
await mkdir(output, { recursive: true })
const results = []
try {
  for (const [width, height, columns] of [[1440, 1000, 4], [390, 844, 3], [320, 568, 3], [844, 390, 4]]) {
    const hasTouch = width < 700
    const context = await browser.newContext({ viewport: { width, height }, hasTouch, serviceWorkers: 'block' })
    await context.route(origin + '/**', async route => {
      const url = decodeURIComponent(new URL(route.request().url()).pathname)
      const path = resolve(dist, url === '/' ? 'index.html' : url.slice(1))
      if (!path.startsWith(dist + '/')) return route.fulfill({ status: 403 })
      try { await route.fulfill({ body: await readFile(path), contentType: types[extname(path)] || 'application/octet-stream' }) }
      catch { await route.fulfill({ status: 404 }) }
    })
    const page = await context.newPage(), errors = []
    page.on('pageerror', error => errors.push(error.message))
    const home = page.locator('.workshop-home')
    const cards = page.locator('.workshop-example')
    const homeLink = page.getByRole('link', { name: '예제 홈으로' })
    const activePanels = page.locator('.example-panel:not([hidden])')
    const card = id => page.locator(`.workshop-example[data-example="${id}"]`)
    const select = async locator => { if (hasTouch) await locator.tap(); else await locator.click() }

    await page.goto(origin + '/')
    await home.waitFor()
    assert.deepEqual(await cards.evaluateAll(nodes => nodes.map(node => node.getAttribute('href'))), ids.map(id => '#' + id))
    assert.equal(await cards.locator('svg').count(), ids.length)
    assert.equal(await page.locator('.workshop-examples').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length), columns)
    assert.equal(await activePanels.count(), 0)
    assert.equal(await homeLink.isVisible(), false)
    assert.equal(await page.title(), '바이브코딩 워크숍')
    await page.screenshot({ path: join(output, `home-${width}.png`) })

    for (const id of ids) {
      await select(card(id))
      await page.locator('#panel-' + id).waitFor()
      assert.equal(new URL(page.url()).hash, '#' + id)
      assert.equal(await activePanels.count(), 1)
      assert.equal(await home.isVisible(), false)
      const button = await homeLink.boundingBox()
      assert.ok(button.x >= 0 && button.width >= 44 && button.height >= 44 && button.x + button.width <= width)
      assert.ok(button.y >= 0 && button.y + button.height < height)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      if (width === 1440 && ['fireworks', 'bubble-wrap'].includes(id)) {
        const counter = await page.locator(id === 'fireworks' ? '.spark-count' : '.bubble-dock').boundingBox()
        assert.ok(counter.x + counter.width <= button.x - 5)
      }
      await select(homeLink)
      await home.waitFor()
      assert.equal(await activePanels.count(), 0)
    }

    await cards.first().focus()
    await page.keyboard.press('ArrowDown')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), ids[columns])
    await page.keyboard.press('Home')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), 'fireworks')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), 'bubble-wrap')
    await page.keyboard.press('End')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), 'pixel-studio')
    await page.keyboard.press('Enter')
    await page.locator('#panel-pixel-studio').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-pixel-studio')
    await page.goBack()
    await home.waitFor()
    await page.goForward()
    await page.locator('#panel-pixel-studio').waitFor()
    await select(homeLink)
    await home.waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'workshop-home-title')

    await page.goto(origin + '/#snow')
    await page.locator('#panel-snow').waitFor()
    assert.equal(await home.isVisible(), false)
    await page.locator('#panel-snow .tutorial-launch').click()
    await page.locator('#experience-tutorial[open]').waitFor()
    await page.evaluate(() => { location.hash = 'home' })
    await home.waitFor()
    assert.equal(await page.locator('#experience-tutorial').isVisible(), false)
    assert.deepEqual(errors, [])
    results.push({ width, height, columns, examples: ids.length, nativeHistory: true, directLinks: true })
    await context.close()
  }
  await writeFile(join(output, 'home-results.json'), JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
