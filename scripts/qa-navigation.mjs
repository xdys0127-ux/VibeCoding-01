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
  'water-touch', 'scarf', 'akashic', 'clover', 'rubber-face', 'minecraft', 'paper-punch', 'voyage', 'pixel-studio', 'forest-planet', 'fortune-storybook',
]
const options = { headless: true, args: ['--enable-unsafe-swiftshader'] }
const browser = await chromium.launch({ ...options, channel: 'chrome' }).catch(() => chromium.launch(options))
await mkdir(output, { recursive: true })
const results = []
try {
  for (const [width, height, columns, rows] of [[1440, 1000, 3, 9], [390, 844, 3, 9], [320, 568, 4, 6], [844, 390, 4, 5]]) {
    const hasTouch = width < 1000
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
    assert.equal(await page.locator('.workshop-examples').evaluate(grid => getComputedStyle(grid).gridTemplateRows.split(' ').length), rows)
    const first = await cards.first().boundingBox(), second = await cards.nth(1).boundingBox(), nextColumn = await cards.nth(rows).boundingBox()
    assert.ok(first.x === second.x && first.y < second.y && first.y === nextColumn.y && first.x < nextColumn.x)
    assert.ok(await cards.locator('.workshop-example-name').evaluateAll(names =>
      names.every(name => name.scrollWidth <= name.clientWidth && name.offsetHeight < 22)))
    assert.equal(await activePanels.count(), 0)
    assert.equal(await homeLink.isVisible(), false)
    assert.equal(await page.title(), '바이브코딩 워크숍')
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(entry => entry.name.endsWith('/workshop/blue-sky-pasture.jpg')))
    assert.match(await page.locator('.workshop-clock').innerText(), /^\d{2}:\d{2}$/)
    await page.screenshot({ path: join(output, `home-${width}.png`) })

    for (const id of ids) {
      if (hasTouch) await card(id).tap()
      else await card(id).dblclick()
      await page.locator('#panel-' + id).waitFor()
      assert.equal(new URL(page.url()).hash, '#' + id)
      assert.equal(await activePanels.count(), 1)
      assert.equal(await home.isVisible(), false)
      const button = await homeLink.boundingBox()
      const titlebar = page.locator('.workshop-window-titlebar')
      assert.equal(await titlebar.isVisible(), id !== 'pixel-studio')
      if (id !== 'pixel-studio') {
        const title = await titlebar.boundingBox()
        const body = await page.locator('#panel-' + id).boundingBox()
        assert.ok(title.y + title.height <= body.y + 1)
        assert.ok(body.y + body.height <= height)
        assert.equal(await titlebar.innerText(), (await card(id).textContent()).trim())
      }
      assert.ok(button.x >= 0 && button.width >= 44 && button.height >= 44 && button.x + button.width <= width)
      assert.ok(button.y >= 0 && button.y + button.height < height)
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      if (width === 1440 && ['fireworks', 'bubble-wrap'].includes(id)) {
        const counter = await page.locator(id === 'fireworks' ? '.spark-count' : '.bubble-dock').boundingBox()
        assert.ok(counter.x + counter.width <= button.x || counter.y >= button.y + button.height)
      }
      if (width === 1440 && ['snow', 'voyage'].includes(id)) {
        await page.screenshot({ path: join(output, `window-${id}.png`) })
      }
      await select(homeLink)
      await home.waitFor()
      assert.equal(await activePanels.count(), 0)
    }

    const menu = page.locator('.workshop-program-menu')
    const start = page.getByRole('button', { name: '시작', exact: true })
    await select(start)
    assert.equal(await start.getAttribute('aria-expanded'), 'true')
    const query = menu.getByRole('searchbox')
    await query.fill('없음 abc')
    assert.equal(await menu.getByRole('link').count(), 0)
    assert.equal(await menu.getByRole('status').innerText(), '일치하는 예제가 없어요.')
    await query.fill('코드포레스트')
    assert.deepEqual(await menu.getByRole('link').allTextContents(), ['코드 포레스트'])
    if (width === 1440) await page.screenshot({ path: join(output, 'home-program-menu.png') })
    await query.press('Enter')
    await page.locator('#panel-akashic').waitFor()
    assert.equal(await menu.isVisible(), false)
    await select(homeLink)
    await home.waitFor()
    assert.equal(await start.getAttribute('aria-expanded'), 'false')

    await cards.first().focus()
    await page.keyboard.press('ArrowDown')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), ids[1])
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), ids[rows + 1])
    await page.keyboard.press('Home')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), 'fireworks')
    await page.keyboard.press('ArrowRight')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), ids[rows])
    await page.keyboard.press('End')
    const last = ids.at(-1)
    assert.equal(await page.evaluate(() => document.activeElement.dataset.example), last)
    await page.keyboard.press('Enter')
    await page.locator('#panel-' + last).waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-' + last)
    await page.goBack()
    await home.waitFor()
    await page.goForward()
    await page.locator('#panel-' + last).waitFor()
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
    const board = page.locator('.workshop-desktop')
    const studio = card('pixel-studio')
    if (hasTouch) {
      const original = await studio.boundingBox()
      await page.evaluate(() => localStorage.setItem('workshop.shortcuts.v1', '{"pixel-studio":{"x":1,"y":1}}'))
      await page.reload()
      await home.waitFor()
      assert.deepEqual(await studio.boundingBox(), original)
      await studio.tap()
      await page.locator('#panel-pixel-studio').waitFor()
    } else {
      await studio.click()
      assert.equal(await home.isVisible(), true)
      assert.equal(await studio.getAttribute('data-shortcut-selected'), '')
      const before = await studio.boundingBox(), area = await board.boundingBox()
      const target = { x: area.x + area.width * .70, y: area.y + area.height * .55 }
      await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2)
      await page.mouse.down()
      await page.mouse.move(target.x, target.y, { steps: 10 })
      await page.mouse.up()
      const placed = await studio.boundingBox()
      assert.ok(Math.abs(placed.x + placed.width / 2 - target.x) < 2 && Math.abs(placed.y + placed.height / 2 - target.y) < 2)
      assert.equal(await home.isVisible(), true)
      await page.reload()
      await home.waitFor()
      await page.waitForFunction(() => !!document.querySelector('[data-example="pixel-studio"].workshop-example').style.translate)
      assert.deepEqual(await studio.boundingBox(), placed)
      await page.setViewportSize({ width: 1000, height: 640 })
      await page.waitForFunction(() => {
        const item = document.querySelector('[data-example="pixel-studio"].workshop-example').getBoundingClientRect()
        const bounds = document.querySelector('.workshop-desktop').getBoundingClientRect()
        return item.right < bounds.right && item.bottom < bounds.bottom
      })
      await studio.dblclick()
      await page.locator('#panel-pixel-studio').waitFor()
      await select(homeLink)
      await home.waitFor()
      assert.equal(new URL(page.url()).hash, '#home')
    }
    assert.deepEqual(errors, [])
    results.push({ width, height, columns, examples: ids.length, nativeHistory: true, directLinks: true })
    await context.close()
  }
  await writeFile(join(output, 'home-results.json'), JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
