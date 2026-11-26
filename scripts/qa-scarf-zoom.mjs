import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const results=[]
try{for(const width of [1440,390,320]){
const page=await browser.newPage({viewport:{width,height:width===1440?1000:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
await page.route('**/__portrait.jpg',r=>r.fulfill({path:'자료/Snow/검증/portrait.jpg'}))
await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const image=new Image();image.src='/__portrait.jpg';await image.decode();const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d'),s=c.captureStream(30);const draw=()=>{ctx.fillStyle='#bbc4be';ctx.fillRect(0,0,640,480);const w=480*image.width/image.height;ctx.drawImage(image,(640-w)/2,0,w,480);if(s.getTracks()[0].readyState==='live')requestAnimationFrame(draw)};draw();return s}})
await page.goto('https://localhost:5173/#scarf');await page.locator('.scarf-start').click()
await page.waitForFunction(()=>document.querySelector('.scarf-page').dataset.camera==='live'&&document.querySelector('.scarf-page').dataset.face==='true',{},{timeout:45000})
await page.locator('#scarf-category-yarn').click()
const tray=await page.locator('.scarf-tray').boundingBox();assert.ok(tray.x>=0&&tray.x+tray.width<=width);assert.ok(tray.width<=290)
assert.equal(await page.locator('.scarf-tray').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)')
await page.locator('#scarf-category-camera').click()
await page.locator('.scarf-zoom').fill('0.5');assert.equal(await page.locator('.scarf-zoom-value').textContent(),'50%')
await page.locator('#scarf-category-knit').click()
for(let i=0;i<30;i++)await page.locator('.scarf-manual').click()
await page.screenshot({path:`자료/목도리 뜨기/검증/결과/sidebar-${width}.png`})
await page.locator('.scarf-finish').click();await page.waitForTimeout(700)
await page.screenshot({path:`자료/목도리 뜨기/검증/결과/zoom50-${width}.png`})
await page.locator('#scarf-category-camera').click()
await page.locator('.scarf-zoom').fill('1.3');await page.waitForTimeout(700)
await page.screenshot({path:`자료/목도리 뜨기/검증/결과/zoom130-${width}.png`})
await page.locator('#scarf-category-fit').click()
const download=page.waitForEvent('download');await page.locator('.scarf-save').click();await(await download).saveAs(`자료/목도리 뜨기/검증/결과/zoom-saved-${width}.png`)
assert.deepEqual(errors,[]);results.push({width,tray,errors});await page.close()
}await writeFile('자료/목도리 뜨기/검증/결과/zoom-results.json',JSON.stringify(results,null,2));console.log(results)}finally{await browser.close()}
