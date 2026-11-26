import { openExample } from './qa-example-navigation.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root=fileURLToPath(new URL('..',import.meta.url))
const output=join(root,'자료/WaterTouch/검증/결과')
await mkdir(output,{recursive:true})
const origin=process.env.WATER_QA_URL||'https://localhost:5173'
const browser=await chromium.launch({headless:true,executablePath:process.env.WATER_QA_BROWSER||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']})
const results=[]
async function setup({workerFailure=false,modelFailure=false,mobile=false,packed=false}={}) {
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},hasTouch:mobile,isMobile:mobile})
 const page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__water_fixture.jpg',route=>route.fulfill({path:join(root,'자료/WaterTouch/검증/right_hands.jpg'),contentType:'image/jpeg'}))
 if(workerFailure)await page.route('**/vision/water-hand-worker.js',route=>route.fulfill({contentType:'application/javascript',body:'throw new Error("QA worker failure")'}))
 if(modelFailure)await page.route('**/vision/models/hand_landmarker.task',route=>route.fulfill({status:503,body:'QA model unavailable'}))
 await page.addInitScript(({packed})=>{
  if(packed){const original=WebGL2RenderingContext.prototype.getExtension;WebGL2RenderingContext.prototype.getExtension=function(name){return name==='EXT_color_buffer_float'?null:original.call(this,name)}}
  window.__cameraRequests=0;window.__cameraStreams=[];window.__cameraMotion=false;window.__cameraDelay=0
  navigator.mediaDevices.getUserMedia=async()=>{
   window.__cameraRequests++
   const image=new Image();image.src='/__water_fixture.jpg';await image.decode()
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d')
   const stream=canvas.captureStream(30);window.__cameraStreams.push(stream)
   const draw=now=>{ctx.fillStyle='#e8eff1';ctx.fillRect(0,0,640,480);const dx=window.__cameraMotion?Math.sin(now*.002)*23:0;ctx.drawImage(image,20+dx,70,600,600*image.height/image.width);if(stream.getVideoTracks()[0].readyState==='live')requestAnimationFrame(draw)}
   draw(performance.now());await new Promise(resolve=>setTimeout(resolve,window.__cameraDelay));return stream
  }
 },{packed})
 await page.goto(origin+'/#water-touch');await page.waitForSelector('.water-start:enabled')
 return {page,context,errors}
}
const live=page=>page.evaluate(()=>({state:document.querySelector('.water-page').dataset.camera,tips:Number(document.querySelector('.water-page').dataset.tips),hands:Number(document.querySelector('.water-page').dataset.hands),track:window.__cameraStreams.at(-1)?.getVideoTracks()[0]?.readyState,time:document.querySelector('.water-video').currentTime,requests:window.__cameraRequests,note:document.querySelector('.water-feedback').textContent}))
const waitHands=page=>page.waitForFunction(()=>document.querySelector('.water-page')?.dataset.camera==='live'&&document.querySelector('.water-page')?.dataset.tips==='10',{},{timeout:30000})
try {
 console.log('Checking real worker and two hands')
 {
  const {page,context,errors}=await setup()
  await page.screenshot({path:join(output,'desktop-preview.png')})
  await page.locator('.water-start').click();await waitHands(page)
  let state=await live(page);assert.equal(state.hands,2);assert.equal(state.track,'live')
  const first=await page.locator('.water-contact').first().evaluate(el=>el.style.transform)
  await page.evaluate(()=>window.__cameraMotion=true);await page.waitForTimeout(1600)
  const moved=await page.locator('.water-contact').first().evaluate(el=>el.style.transform);assert.notEqual(first,moved)
  await page.screenshot({path:join(output,'desktop-ten-fingers.png')})
  const before=await live(page);await page.waitForTimeout(3500);const after=await live(page)
  assert.equal(after.state,'live');assert.equal(after.track,'live');assert.ok(after.time>before.time+2)
  results.push({test:'real MediaPipe worker detects both hands and ten tips, follows motion, and camera stays live',before,after})
  await page.locator('.water-camera').click();assert.equal((await live(page)).track,'ended')
  await page.evaluate(()=>window.__cameraDelay=1000)
  await page.locator('.water-camera').click();await page.waitForTimeout(100)
  await openExample(page, 'fireworks');await page.waitForTimeout(1300)
  assert.equal((await live(page)).state,'off');assert.equal((await live(page)).track,'ended')
  assert.deepEqual(errors,[]);results.push({test:'manual stop and switching tabs during camera startup release camera tracks'})
  await context.close()
 }
 console.log('Checking worker failure fallback')
 {
  const {page,context,errors}=await setup({workerFailure:true})
  await page.locator('.water-start').click();await waitHands(page)
  const before=await live(page);await page.waitForTimeout(2200);const after=await live(page)
  assert.equal(after.track,'live');assert.equal(after.requests,1);assert.ok(after.time>before.time+1)
  assert.deepEqual(errors,[]);results.push({test:'a failed worker falls back to real MediaPipe on the main thread without closing/reopening camera',before,after})
  await context.close()
 }
 console.log('Checking unavailable model and retry')
 {
  const {page,context,errors}=await setup({workerFailure:true,modelFailure:true})
  await page.locator('.water-start').click()
  await page.waitForFunction(()=>document.querySelector('.water-page').dataset.camera==='untracked',{},{timeout:30000})
  const unavailable=await live(page);assert.equal(unavailable.track,'live');assert.equal(unavailable.requests,1)
  await page.unroute('**/vision/models/hand_landmarker.task');await page.unroute('**/vision/water-hand-worker.js')
  await page.locator('.water-retry').click();await waitHands(page)
  const recovered=await live(page);assert.equal(recovered.requests,1);assert.equal(recovered.track,'live')
  assert.deepEqual(errors,[]);results.push({test:'even a model load failure preserves video and retry recovers ten tips without a new camera permission',unavailable,recovered})
  await context.close()
 }
 console.log('Checking mobile and GPU water')
 for(const packed of [false,true]){
  const {page,context,errors}=await setup({mobile:true,packed})
  await page.locator('.water-start-manual').tap()
  const gpu=await page.evaluate(async()=>{
   const {createWaterRenderer}=await import('/src/water-touch-renderer.ts')
   const canvas=document.createElement('canvas'),renderer=createWaterRenderer(canvas);renderer.resize(320,240)
   const gl=canvas.getContext('webgl2'),pixels=()=>{const p=new Uint8Array(canvas.width*canvas.height*4);gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,p);return p}
   renderer.render(null,[],0,1/60,1);const calm=pixels()
   renderer.render(null,[{id:0,x:.5,y:.5,px:.5,py:.5,force:.2,opacity:1}],0,1/60,1);const touched=pixels()
   for(let i=0;i<45;i++)renderer.render(null,[],0,1/60,1)
   const spread=pixels()
   function difference(frame,ring=false){let sum=0,count=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const distance=Math.hypot(x/canvas.width-.5,y/canvas.height-.5);if(ring&&(distance<.07||distance>.3))continue;const i=(y*canvas.width+x)*4;const value=Math.abs(frame[i]-calm[i])+Math.abs(frame[i+1]-calm[i+1])+Math.abs(frame[i+2]-calm[i+2]);sum+=value;if(value>3)count++}return{sum,count}}
   const result={touch:difference(touched),spread:difference(spread,true),error:gl.getError()};renderer.dispose();return result
  })
  assert.equal(gpu.error,0);assert.ok(gpu.touch.count>10,JSON.stringify(gpu));assert.ok(gpu.spread.count>5&&gpu.spread.sum>1000,JSON.stringify(gpu))
  await page.touchscreen.tap(180,400);await page.waitForTimeout(100)
  const layout=await page.locator('.water-controls').boundingBox();assert.ok(layout.x>=0&&layout.x+layout.width<=391)
  assert.equal(await page.locator('.workshop-example[href="#water-touch"]').isVisible(),false);assert.equal(await page.locator('.examples-home-link').isVisible(),true)
  await page.screenshot({path:join(output,packed?'mobile-packed.png':'mobile-preview.png')})
  assert.deepEqual(errors,[]);results.push({test:packed?'RGBA8 compatibility simulation propagates real waves':'half-float GPU simulation propagates real waves',gpu,layout})
  await context.close()
 }
 await writeFile(join(output,'results.json'),JSON.stringify({origin,results},null,2)+'\n')
 console.log(JSON.stringify({origin,results},null,2))
}finally{await browser.close()}
