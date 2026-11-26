import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' })
const output = '자료/목도리 뜨기/검증/결과/', results = []
const origin = process.env.SCARF_QA_URL || 'https://localhost:5173'
async function category(page, id) { const b = page.locator(`.scarf-categories [data-category="${id}"]`); if (await b.getAttribute('aria-expanded') !== 'true') await b.click() }
try {
 for (const [width, height] of [[1440,900],[390,844],[320,568],[844,390]]) {
  const page = await browser.newPage({ viewport: {width,height} }), errors=[]; page.on('pageerror',e=>errors.push(e.message))
  await page.goto(origin+'/#scarf')
  assert.equal(await page.locator('.scarf-intro').isVisible(),true)
  for(const s of ['.scarf-canvas','.scarf-progress','.scarf-overview','.scarf-categories','.scarf-manual']) assert.equal(await page.locator(s).isVisible(),false,s)
  await page.screenshot({path:output+`layout-intro-${width}.png`})
  await page.locator('.scarf-start-manual').click()
  assert.equal(await page.locator('.scarf-intro').isVisible(),false)
  assert.equal(await page.locator('.scarf-canvas').isVisible(),true)
  for (const id of ['yarn','stitch','decorate','camera','knit']) {
   await category(page,id)
   assert.equal(await page.locator('.scarf-tool-panel:visible').count(),1)
   assert.equal(await page.locator('.scarf-categories [aria-expanded=true]').count(),1)
   const box=await page.locator('.scarf-tool-panel:visible').boundingBox()
   assert.ok(box.x>=0&&box.y>=75&&box.x+box.width<=width&&box.y+box.height<height,JSON.stringify({id,box,width,height}))
  }
  await category(page,'stitch'); await page.locator('[data-knit-pattern="2"]').click()
  await category(page,'yarn'); await page.locator('.scarf-custom').fill('#e6d7b0');await page.locator('.scarf-add-color').click()
  await category(page,'decorate'); await page.locator('[data-scarf-motif="heart"]').click(); await page.locator('[data-scarf-motif="character-4"]').click();await page.locator('[data-scarf-choice="scarf-fringe"][data-value="7"]').click()
  await category(page,'knit'); await page.locator('[data-scarf-choice="scarf-weight"][data-value="1.6"]').click()
  await page.locator('.scarf-manual').evaluate(b=>{for(let i=0;i<65;i++)b.click()})
  await page.waitForTimeout(250)
  await page.locator('.scarf-categories [data-category="knit"]').click()
  const initial=await page.locator('.scarf-overview').boundingBox()
  await page.locator('.scarf-preview-larger').click();const larger=await page.locator('.scarf-overview').boundingBox();assert.ok(larger.width>initial.width)
  await page.locator('.scarf-preview-smaller').click();const smaller=await page.locator('.scarf-overview').boundingBox();assert.ok(smaller.width<larger.width)
  await page.locator('.scarf-preview-smaller').click();const compact=await page.locator('.scarf-overview').boundingBox();assert.ok(compact.width<initial.width)
  await page.locator('.scarf-preview-larger').click()
  await page.locator('.scarf-preview-collapse').click();assert.equal(await page.locator('.scarf-overview-scroll').isVisible(),false)
  await page.locator('.scarf-preview-collapse').click();assert.equal(await page.locator('.scarf-overview-scroll').isVisible(),true)
  await page.locator('.scarf-preview-detail').click();await page.waitForTimeout(200);assert.ok(await page.locator('.scarf-overview-canvas').evaluate(e=>e.height>280))
  await page.locator('.scarf-preview-detail').click()
  await page.screenshot({path:output+`layout-knitting-${width}.png`})
  // Wheel/keyboard on the stage must never scroll the page or panel container.
  await page.mouse.move(width/2,height*.6);await page.mouse.wheel(0,1500);await page.waitForTimeout(150)
  const scroll=await page.evaluate(()=>({h:document.documentElement.scrollHeight,v:innerHeight,y:scrollY,panel:document.querySelector('#panel-scarf').scrollTop,page:document.querySelector('.scarf-page').getBoundingClientRect().height}))
  assert.ok(scroll.h<=height+1&&scroll.y===0&&scroll.panel===0&&scroll.page<=height,JSON.stringify(scroll))
  await page.locator('.scarf-finish').click();assert.equal(await page.locator('.scarf-fitting').isVisible(),true)
  for(const style of ['drape','loop','hood']){await page.locator(`[data-scarf-choice="scarf-style"][data-value="${style}"]`).click();await page.waitForFunction(style=>document.querySelector('.scarf-page').dataset.wearStyle===style,style)}
  await page.locator('.scarf-categories [data-category="fit"]').click();await page.screenshot({path:output+`layout-wear-${width}.png`})
  await category(page,'fit');const download=page.waitForEvent('download');await page.locator('.scarf-save').click();await(await download).saveAs(output+`layout-save-${width}.png`)
  await page.locator('.scarf-resume').click();assert.equal(await page.locator('.scarf-length').innerText(),'208')
  assert.equal(await page.locator('.scarf-categories [data-category="knit"]').getAttribute('aria-expanded'),'true')
  assert.deepEqual(errors,[]);results.push({width,height,initial,larger,scroll,errors});await page.close()
 }
 // Canvas transforms must preserve textile aspect ratio in every wear style;
 // texture cm ratio must stay unchanged even beyond the former 125 cm cap.
 if(origin.includes('5173')) {
 const page=await browser.newPage();await page.goto(origin+'/#scarf')
 const rendering=await page.evaluate(async()=>{
  const {paintScarfTexture}=await import('/src/scarf-knit-texture.ts'),{createScarfRenderer}=await import('/src/scarf-renderer.ts')
  const c=document.createElement('canvas'),p=document.createElement('canvas'),r=createScarfRenderer(c,p),f=document.createElement('canvas');p.width=400;r.resize(900,1000)
  const rows=n=>Array.from({length:n},()=>({colors:['#e6d7b0'],pattern:2,weight:1.6,kind:'length'}))
  const transforms=[],ratios=[],styles=[];const original=CanvasPattern.prototype.setTransform
  CanvasPattern.prototype.setTransform=function(m){transforms.push({x:Math.hypot(m.a,m.b),y:Math.hypot(m.c,m.d)});return original.call(this,m)}
  for(const n of [10,55,100,200]){paintScarfTexture(f,rows(n));ratios.push({cm:n*3.2,ratio:f.height/f.width,target:n*3.2/12})}
  for(const [n,style] of [[25,'neck'],[55,'drape'],[55,'loop'],[65,'hood']]){r.render({rows:rows(n),colors:['#e6d7b0'],pattern:2,wood:'#765432',hands:[],activity:0,stitchTime:-Infinity,time:0,live:false,finished:true,style,neck:{x:450,y:400,width:220,headHeight:260,angle:0},size:1,offset:0,decoration:{motifs:['heart','character-4'],color:'#a63e43',layout:'rows',spacing:1.3,fringe:7}});styles.push({style,image:c.toDataURL()})}
  CanvasPattern.prototype.setTransform=original;return{ratios,transforms,styles}
 })
 assert.ok(rendering.transforms.length>8);for(const t of rendering.transforms)assert.ok(Math.abs(t.x-t.y)<1e-8)
 for(const r of rendering.ratios)assert.ok(Math.abs(r.ratio-r.target)<.15,JSON.stringify(r))
 for(const s of rendering.styles)await writeFile(output+`undistorted-${s.style}.png`,Buffer.from(s.image.split(',')[1],'base64'))
 results.push({ratios:rendering.ratios,uniformTransforms:rendering.transforms.length});await page.close()
 }
 await writeFile(output+'layout-results.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2))
}finally{await browser.close()}
