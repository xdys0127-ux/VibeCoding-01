import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const output='자료/목도리 뜨기/검증/결과/',results=[]
try{for(const width of [1440,390]){
const page=await browser.newPage({viewport:{width,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
await page.goto('https://localhost:5173/#scarf')
assert.equal(await page.locator('[data-knit-pattern]').count(),6)
assert.equal(await page.locator('[data-scarf-motif]').count(),12)
assert.equal(await page.locator('details.scarf-settings').count(),0)
await page.locator('.scarf-start-manual').click()
await page.locator('#scarf-category-stitch').click()
await page.locator('[data-knit-pattern="2"]').click()
await page.locator('#scarf-category-yarn').click()
await page.locator('.scarf-custom').fill('#e6d7b0');await page.locator('.scarf-add-color').click()
await page.locator('#scarf-category-decorate').click()
await page.locator('[data-scarf-motif="heart"]').click();await page.locator('[data-scarf-motif="character-4"]').click()
await page.locator('[data-scarf-choice="scarf-fringe"][data-value="7"]').click()
await page.locator('#scarf-category-knit').click()
for(let i=0;i<90;i++)await page.locator('.scarf-manual').click()
await page.screenshot({path:output+`decorated-studio-${width}.png`,fullPage:true})
await page.locator('.scarf-preview-detail').click();await page.waitForTimeout(150);assert.ok(await page.locator('.scarf-overview-canvas').evaluate(e=>e.height>280));
const preview=await page.locator('.scarf-overview-canvas').evaluate(e=>e.toDataURL())
await page.locator('#scarf-category-decorate').click()
await page.locator('.scarf-motif-color').fill('#263d80');await page.waitForTimeout(200)
assert.notEqual(await page.locator('.scarf-overview-canvas').evaluate(e=>e.toDataURL()),preview)
await page.locator('.scarf-finish').click();await page.waitForTimeout(200)
await page.screenshot({path:output+`decorated-wearing-${width}.png`,fullPage:true})
const download=page.waitForEvent('download');await page.locator('.scarf-save').click();await(await download).saveAs(output+`decorated-save-${width}.png`)
assert.deepEqual(errors,[]);results.push({width,rows:90,patterns:6,motifs:12,errors});await page.close()
}
// Direct renderer test: increasing length must not reduce the width of the central fabric.
const page=await browser.newPage({viewport:{width:800,height:900}});await page.goto('https://localhost:5173/#scarf')
const sizes=await page.evaluate(async()=>{const {createScarfRenderer}=await import('/src/scarf-renderer.ts');const c=document.createElement('canvas'),r=createScarfRenderer(c);r.resize(800,900);const rows=n=>Array.from({length:n},()=>({colors:['#ae3131'],pattern:0,weight:1,kind:'length'}));const bounds=n=>{r.render({rows:rows(n),colors:['#ae3131'],pattern:0,wood:'#765432',hands:[],activity:0,stitchTime:-Infinity,time:1000,live:true,finished:false,neck:null,size:1,offset:0});const g=c.getContext('2d'),scale=c.width/800,y=Math.floor(510*scale),p=g.getImageData(0,y,c.width,1).data;let xs=[];for(let x=200*scale;x<600*scale;x++)if(p[x*4+3]>200&&p[x*4]>p[x*4+1]*1.5)xs.push(x);return xs.length?xs.at(-1)-xs[0]:0};return[ bounds(30),bounds(100),bounds(200)]})
assert.ok(sizes[0]>100);assert.ok(Math.max(...sizes)-Math.min(...sizes)<3,JSON.stringify(sizes));results.push({fixedWidth:sizes})
await writeFile(output+'decoration-results.json',JSON.stringify(results,null,2));console.log(results)
}finally{await browser.close()}
