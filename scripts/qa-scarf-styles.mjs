import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'})
const dir='자료/목도리 뜨기/검증/결과/', results=[]
try{
const page=await browser.newPage({viewport:{width:1280,height:960}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
await page.route('**/src/scarf.ts*',async route=>{const response=await route.fetch();let body=await response.text();const key='return { setActive(value) {';assert.ok(body.includes(key));body=body.replace(key,`window.__dress=(length,widthSteps,pattern)=>{project.reset();renderer.invalidate();for(let i=0;i<length/2;i++)project.stitch(['#718166'],pattern,1,'length');for(let i=0;i<widthSteps;i++)project.stitch(['#718166'],pattern,1,'width');finish();}; ${key}`);await route.fulfill({contentType:'text/javascript',body})})
await page.route('**/__portrait.jpg',r=>r.fulfill({path:'자료/Snow/검증/portrait.jpg'}))
await page.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{const img=new Image();img.src='/__portrait.jpg';await img.decode();const c=document.createElement('canvas');c.width=640;c.height=480;const ctx=c.getContext('2d'),s=c.captureStream(30);const draw=()=>{ctx.fillStyle='#bfc4bf';ctx.fillRect(0,0,640,480);const w=480*img.width/img.height;ctx.drawImage(img,(640-w)/2,0,w,480);if(s.getTracks()[0].readyState==='live')requestAnimationFrame(draw)};draw();return s}})
await page.goto('https://localhost:5173/#scarf');await page.locator('.scarf-start').click();await page.waitForFunction(()=>document.querySelector('.scarf-page').dataset.face==='true',{},{timeout:45000})
for(const [length,widthSteps,pattern,expected]of [[100,0,0,'neck'],[130,0,2,'drape'],[150,15,4,'loop'],[170,12,3,'hood'],[200,22,1,'hood']]){
await page.evaluate(a=>__dress(...a),[length,widthSteps,pattern]);await page.locator('[data-scarf-choice="scarf-style"][data-value="auto"]').click();await page.waitForTimeout(350)
assert.equal(await page.locator('.scarf-page').getAttribute('data-wear-style'),expected)
assert.equal(await page.locator('.scarf-style option[value=hood]').evaluate(e=>e.disabled),!(length>=170&&widthSteps>=8))
await page.screenshot({path:dir+`style-${length}-${expected}.png`});results.push({length,widthSteps,pattern,expected})
}
await page.locator('[data-scarf-choice="scarf-style"][data-value="drape"]').click();await page.waitForTimeout(200);assert.equal(await page.locator('.scarf-page').getAttribute('data-wear-style'),'drape')
await page.setViewportSize({width:390,height:844});await page.locator('[data-scarf-choice="scarf-style"][data-value="hood"]').click();await page.waitForTimeout(500);await page.screenshot({path:dir+'style-mobile-hood.png'})
assert.deepEqual(errors,[])
// Render the six actual procedural textures at inspection scale.
await page.setViewportSize({width:1200,height:460})
await page.evaluate(async()=>{const {paintScarfTexture}=await import('/src/scarf-knit-texture.ts');const names=['메리야스','씨드','고무뜨기','꽈배기','가터','모스'];document.body.innerHTML='';document.body.style.cssText='display:flex;background:#e8dfd2;padding:16px;gap:12px;color:#40352a';names.forEach((name,pattern)=>{const d=document.createElement('div');d.style.cssText='width:180px;overflow:hidden';d.innerHTML='<p>'+name+'</p>';const c=document.createElement('canvas');paintScarfTexture(c,Array.from({length:40},()=>({colors:['#718166'],pattern,weight:1})));c.style.cssText='width:180px;height:auto';d.append(c);document.body.append(d)})})
await page.screenshot({path:dir+'knit-six-structures.png'})
await writeFile(dir+'styles-results.json',JSON.stringify({results,errors},null,2));console.log(results)
}finally{await browser.close()}
