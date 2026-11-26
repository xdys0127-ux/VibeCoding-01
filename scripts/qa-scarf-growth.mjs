import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const output = '자료/목도리 뜨기/검증/결과/'
const origin = process.env.SCARF_QA_URL || 'https://localhost:5173'
await mkdir(output, { recursive: true })
const browser = await chromium.launch({ headless: true, executablePath: process.env.SCARF_QA_BROWSER || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
try {
  const page = await browser.newPage(), errors = []
  page.on('pageerror', e => errors.push(e.message)); await page.goto(origin + '/#scarf')
  const result = await page.evaluate(async () => {
    const { createScarfRenderer } = await import('/src/scarf-renderer.ts')
    const { paintScarfTexture } = await import('/src/scarf-knit-texture.ts')
    const { createScarfProject } = await import('/src/scarf-model.ts')
    const c = document.createElement('canvas'), preview = document.createElement('canvas')
    preview.width = 400
    const renderer = createScarfRenderer(c, preview), g = c.getContext('2d')
    renderer.resize(900, 1000)
    let loops = 0; const ellipse = g.ellipse.bind(g); g.ellipse = (...args) => { loops++; ellipse(...args) }
    const rows = (weight, n = 8) => Array.from({ length: n }, () => ({ colors: ['#a65b47'], pattern: 0, weight, kind: 'length' }))
    const scene = { colors: ['#a65b47'], pattern: 0, wood: '#b98461', hands: [], activity: 0, stitchTime: -Infinity, time: 1000, live: true, finished: false, neck: null, size: 1, offset: 0 }
    const images = [], gauges = []
    for (const weight of [.6, 1, 1.6]) {
      renderer.invalidate(); loops = 0; renderer.render({ ...scene, rows: rows(weight), weight })
      gauges.push({ weight, loops }); images.push({ name: `growth-yarn-${weight}`, image: c.toDataURL() })
    }
    function span(context = g, y = 670) {
      const data = context.getImageData(0, y, context.canvas.width, 1).data, xs = []
      for (let x = 0; x < context.canvas.width; x++) if (data[x * 4 + 3] > 250) xs.push(x)
      return xs.at(-1) - xs[0]
    }
    const base = rows(1), wider = [...base, ...Array.from({ length: 12 }, () => ({ colors: ['#809483'], pattern: 2, weight: 1, kind: 'width' }))]
    renderer.invalidate(); renderer.render({ ...scene, rows: base, weight: 1 }); const beforeWidth = span()
    renderer.invalidate(); renderer.render({ ...scene, rows: wider, weight: 1, direction: 'width' }); const afterWidth = span()
    images.push({ name: 'growth-width', image: c.toDataURL() })
    const oneWider = [...base, wider.at(-1)]
    renderer.invalidate(); renderer.render({ ...scene, rows: oneWider, stitchTime: 1000, time: 1000 })
    const animatingWidthStart = span()
    renderer.render({ ...scene, rows: oneWider, stitchTime: 1000, time: 1280 })
    const animatingWidthEnd = span()
    const texture = document.createElement('canvas')
    paintScarfTexture(texture, base); const beforeTextureWidth = texture.width, beforeHeight = texture.height
    const beforePixels = texture.getContext('2d').getImageData(0, 0, texture.width, texture.height).data
    paintScarfTexture(texture, wider); const afterTextureWidth = texture.width, afterHeight = texture.height
    const centerPixels = texture.getContext('2d').getImageData((texture.width - beforeTextureWidth) / 2, 0, beforeTextureWidth, texture.height).data
    // Translating Canvas paths can alter edge antialiasing by a few RGB levels.
    // The original stitch geometry and colour bands must otherwise be identical.
    let centerPixelDelta = 0
    for (let i = 0; i < beforePixels.length; i++) centerPixelDelta = Math.max(centerPixelDelta, Math.abs(beforePixels[i] - centerPixels[i]))
    // Widened preview and worn tails retain the same length scale.
    const longBase = rows(1, 65), longWider = [...longBase, ...wider.slice(base.length)]
    const wear = { ...scene, finished: true, style: 'drape', neck: { x: 450, y: 250, width: 220, angle: 0 } }
    renderer.invalidate(); renderer.render({ ...wear, rows: longBase })
    const wearBefore = span(g, 400), previewBefore = span(preview.getContext('2d'), 100)
    renderer.invalidate(); renderer.render({ ...wear, rows: longWider })
    const wearAfter = span(g, 400), previewAfter = span(preview.getContext('2d'), 100)
    images.push({ name: 'growth-width-worn', image: c.toDataURL() }, { name: 'growth-width-preview', image: preview.toDataURL() })
    // Sample the fabric itself, away from text/needles, after it exceeds the viewport.
    const longRows = rows(1, 80)
    renderer.invalidate(); renderer.render({ ...scene, rows: longRows, stitchTime: 1000, time: 1000 })
    const initial = g.getImageData(380, 600, 140, 150).data
    renderer.render({ ...scene, rows: longRows, stitchTime: 1000, time: 1250 })
    const grown = g.getImageData(380, 600, 140, 150).data
    let changed = 0; for (let i = 0; i < initial.length; i += 4) if (Math.abs(initial[i] - grown[i]) > 8) changed++
    images.push({ name: 'growth-overflow-feed', image: c.toDataURL() })
    const p = createScarfProject(); for (let i = 0; i < 8; i++) p.stitch(['#a65b47'], 0, 1)
    const lengthBefore = p.length; p.stitch(['#809483'], 2, .6, 'width')
    const edgeSamples = []
    for (let pattern = 0; pattern < 6; pattern++) {
      paintScarfTexture(texture, [...base, ...Array.from({ length: 8 }, () => ({ colors: ['#809483', '#a65b47', '#668fa9', '#e6d7b0'], pattern, weight: 1, kind: 'width' }))])
      const edge = document.createElement('canvas'); edge.width = 192; edge.height = texture.height
      edge.getContext('2d').drawImage(texture, 0, 0)
      edgeSamples.push(edge.toDataURL()); images.push({ name: `growth-edge-pattern-${pattern}`, image: edge.toDataURL() })
    }
    const distinctEdgePatterns = new Set(edgeSamples).size
    return { gauges, beforeWidth, afterWidth, animatingWidthStart, animatingWidthEnd, distinctEdgePatterns, centerPixelDelta, beforeTextureWidth, afterTextureWidth, beforeHeight, afterHeight, wearBefore, wearAfter, previewBefore, previewAfter, changed, lengthBefore, lengthAfter: p.length, images }
  })
  for (const { name, image } of result.images) await writeFile(`${output}${name}.png`, Buffer.from(image.split(',')[1], 'base64'))
  delete result.images
  assert.deepEqual(result.gauges.map(g => g.loops), [24, 16, 10])
  assert.ok(result.afterWidth > result.beforeWidth * 2, JSON.stringify(result))
  assert.ok(result.animatingWidthEnd > result.animatingWidthStart + 10)
  assert.equal(result.distinctEdgePatterns, 6)
  assert.ok(result.centerPixelDelta <= 5, `existing central stitches: ${result.centerPixelDelta}`); assert.equal(result.beforeHeight, result.afterHeight)
  assert.equal(result.afterTextureWidth / result.beforeTextureWidth, 30 / 12)
  assert.ok(result.wearAfter > result.wearBefore + 50)
  assert.ok(result.previewAfter > result.previewBefore * 2)
  assert.equal(result.lengthBefore, result.lengthAfter)
  assert.ok(result.changed > 1000, `clipped fabric still visibly feeds down: ${result.changed}`)
  for (const [width, height] of [[1440, 1000], [390, 844]]) {
    await page.setViewportSize({ width, height }); await page.reload()
    await page.locator('.scarf-start-manual').click()
    for (const weight of [.6, 1.6]) {
      await page.locator(`[data-scarf-choice=scarf-weight][data-value="${weight}"]`).click()
      assert.match(await page.locator('.scarf-work-summary').innerText(), weight === .6 ? /1\.2cm/ : /3\.2cm/)
      const before = Number(await page.locator('.scarf-length').innerText())
      await page.locator('.scarf-manual').click(); await page.waitForTimeout(350)
      assert.ok(Math.abs(Number(await page.locator('.scarf-length').innerText()) - before - weight * 2) < .01)
    }
    await page.locator('.scarf-manual').evaluate(button => { for (let i = 0; i < 25; i++) button.click() })
    const length = await page.locator('.scarf-length').innerText()
    await page.locator('[data-scarf-choice=scarf-direction][data-value=width]').click()
    assert.match(await page.locator('.scarf-work-summary').innerText(), /폭이 2\.4cm/)
    await page.locator('.scarf-manual').evaluate(button => { for (let i = 0; i < 12; i++) button.click() })
    await page.waitForTimeout(350)
    assert.equal(await page.locator('.scarf-length').innerText(), length)
    assert.match(await page.locator('.scarf-feedback').textContent(), /폭 \+2\.4cm/)
    assert.match(await page.locator('.scarf-rows').textContent(), /폭 40\.8cm/)
    await page.screenshot({ path: `${output}growth-controls-${width}.png` })
    await page.locator('#scarf-category-knit').click()
    assert.match(await page.locator('.scarf-feedback').innerText(), /폭 \+2\.4cm/)
    await page.screenshot({ path: `${output}growth-stage-${width}.png` })
  }
  assert.deepEqual(errors, [])
  await writeFile(output + 'growth-results.json', JSON.stringify({ ...result, errors }, null, 2) + '\n')
  console.log(JSON.stringify({ ...result, errors }, null, 2))
} finally { await browser.close() }
