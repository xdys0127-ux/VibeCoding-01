import { openExample } from './qa-example-navigation.mjs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
const root=fileURLToPath(new URL('..',import.meta.url)),output=join(root,'자료/Snow/검증/결과')
await mkdir(output,{recursive:true})
const origin=process.env.SNOW_QA_URL||'https://localhost:5173',results=[]
const browser=await chromium.launch({headless:true,executablePath:process.env.SNOW_QA_BROWSER||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader']})
async function setup({mobile=false,missingBody=false}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},hasTouch:mobile,isMobile:mobile}),page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/__snow_portrait.jpg',r=>r.fulfill({path:join(root,'자료/Snow/검증/portrait.jpg')}))
 await page.route('**/__snow_hands.jpg',r=>r.fulfill({path:join(root,'자료/WaterTouch/검증/right_hands.jpg')}))
 await page.route('**/src/snow.ts*',async route=>{
  const response=await route.fetch();let body=await response.text();const needle='return { setActive(value) {';assert.ok(body.includes(needle))
  body=body.replace(needle,`globalThis.__snowQA={peek:()=>({time:world.time,mass:world.mass,settled:world.settled,groundSnow:world.groundSnow,collisions:world.collisions,body:world.maskCoverage,flakes:world.flakes.length,balls:world.balls.map(b=>({...b})),men:world.snowmen.map(s=>({...s})),fog:fog.amount,mouth,features,handCount,camera:cameraState,width,height,clouds:world.clouds.map(c=>({...c})),above:Array.from(world.snow).reduce((sum,v,i)=>sum+(i<world.cols*(world.floorRow-15)?v:0),0)}),advance:(seconds)=>{const mask=Uint8Array.from(world.body,v=>v*255);for(let t=0;t<seconds;t+=1/60){if(world.maskCoverage)world.setBodyMask(mask,world.cols,world.rows,{width,height,videoWidth:width,videoHeight:height,mirror:false});world.step(1/60);fog.step(1/60)}renderer.render(stream?video:null,world,fog,[])},seed:()=>{world.groundSnow+=(world.cols-16)*7},density:(x,y)=>fog.density[Math.floor(y/height*fog.rows)*fog.cols+Math.floor(x/width*fog.cols)]}; ${needle}`)
  await route.fulfill({contentType:'text/javascript',body})
 })
 await page.route('**/vision/snow-vision-worker.js',async route=>{
  const source=await readFile(join(root,'public/vision/snow-vision-worker.js'),'utf8')
  const harness=`\nconst __originalMessage=self.onmessage,__originalPost=self.postMessage.bind(self);let __override=null;self.onmessage=event=>{if(event.data.type==='qa-input'){__override=event.data.value;return}return __originalMessage(event)};self.postMessage=(data,transfers)=>{if(data.type==='result'&&__override)data={...data,...__override};__originalPost(data,transfers||[])};`
  await route.fulfill({contentType:'application/javascript',body:source+harness})
 })
 if(missingBody)await page.route('**/vision/models/selfie_segmenter.tflite',r=>r.fulfill({status:503,body:'QA unavailable'}))
 await page.addInitScript(()=>{
  const NativeWorker=window.Worker;window.__poseSequence=0
  window.Worker=class extends NativeWorker{constructor(url,options){super(url,options);if(String(url).includes('snow-vision-worker')){window.__snowWorker=this;this.addEventListener('message',event=>{const seq=event.data.qaSequence;if(!seq)return;const now=performance.now();if(window.__poseSeen?.seq!==seq)window.__poseSeen={seq,first:now,last:now};else window.__poseSeen.last=now})}}}
  window.__streams=[];window.__requests=0;window.__cameraDelay=0
  navigator.mediaDevices.getUserMedia=async()=>{
   window.__requests++;const image=new Image();image.src='/__snow_portrait.jpg';await image.decode()
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d'),stream=canvas.captureStream(30);window.__streams.push(stream)
   const draw=()=>{ctx.fillStyle='#8f9aa9';ctx.fillRect(0,0,640,480);const w=480*image.width/image.height;ctx.drawImage(image,(640-w)/2,0,w,480);if(stream.getVideoTracks()[0].readyState==='live')requestAnimationFrame(draw)};draw();await new Promise(r=>setTimeout(r,window.__cameraDelay));return stream
  }
  window.__handPose=(x,y,pointing)=>{
   const points=Array.from({length:21},()=>({x,y:y+.12}));points[0]={x,y:y+.16}
   for(const [base,dx]of[[5,-.05],[9,0],[13,.04],[17,.08]]){points[base]={x:x+dx,y:y+.06};points[base+1]={x:x+dx,y};points[base+2]={x:x+dx,y:y+.04};points[base+3]={x:x+dx,y:y+.12}}
   points[4]={x:x-.07,y:y+.11};if(pointing===true)points[8]={x:x-.05,y:y-.08};if(pointing==='open'){for(const tip of [8,12,16,20])points[tip]={x:points[tip].x,y:y-.1};points[4]={x:x-.18,y:y+.02}}return points
  }
  window.__override=value=>{const seq=++window.__poseSequence;window.__snowWorker.postMessage({type:'qa-input',value:{...value,qaSequence:seq}});return seq}
  window.__pointAt=(x,y)=>{
   const video=document.querySelector('.snow-video'),{width:w,height:h}=window.__snowQA.peek(),aspect=w/h,source=video.videoWidth/video.videoHeight
   const tx=1-((x/w-.5)*Math.min(1,aspect/source)+.5),ty=(y/h-.5)*Math.min(1,source/aspect)+.5
   const p=window.__handPose(.5,.35,true),dx=tx-p[8].x,dy=ty-p[8].y
   const hand=p.map(a=>({x:a.x+dx,y:ty>.65?ty-(a.y-p[8].y):a.y+dy}))
   window.__override({landmarks:[hand],labels:['Left'],mouth:null})
  }
 })
 await page.goto(origin+'/#snow');await page.waitForFunction(()=>!!window.__snowQA)
 return{page,context,errors}
}
const peek=page=>page.evaluate(()=>__snowQA.peek())
const waitLive=page=>page.waitForFunction(()=>document.querySelector('.snow-page')?.dataset.camera==='live'&&document.querySelector('.snow-page')?.dataset.body==='true',{},{timeout:45000})
try{
 console.log('Checking real HumanSeg, face and hand models')
 {
  const{page,context,errors}=await setup()
  const real=await page.evaluate(()=>new Promise(async resolve=>{
   const images=[];for(const path of ['/__snow_portrait.jpg','/__snow_hands.jpg','/__snow_hands.jpg','/__snow_hands.jpg']){const image=new Image();image.src=path;await image.decode();images.push(image)}
   const worker=new Worker('/vision/snow-vision-worker.js'),messages=[],frames=[];let index=0
   const timer=setTimeout(()=>{worker.terminate();resolve({timeout:true,messages})},45000)
   const send=async()=>{const image=images[index],scale=Math.min(1,512/Math.max(image.width,image.height)),bitmap=await createImageBitmap(image,{resizeWidth:Math.round(image.width*scale),resizeHeight:Math.round(image.height*scale)});worker.postMessage({type:'frame',image:bitmap,timestamp:1000+index*500},[bitmap])}
   worker.onerror=e=>{e.preventDefault();clearTimeout(timer);worker.terminate();resolve({error:e.message,messages})}
   worker.onmessage=e=>{const d=e.data;if(d.type==='result'){frames.push({hands:d.landmarks.length,mouth:!!d.mouth,mask:d.mask?{mean:d.mask.data.reduce((s,v)=>s+v,0)/d.mask.data.length/255,width:d.mask.width,height:d.mask.height}:null,duration:d.duration});if(++index<images.length)void send();else{clearTimeout(timer);worker.terminate();resolve({messages,frames})}}else{messages.push(d);if(d.type==='ready')void send()}};worker.postMessage({type:'init'})
  }))
  assert.ok(!real.timeout&&!real.error,JSON.stringify(real));assert.ok(real.messages.some(m=>m.type==='ready'&&m.available.body&&m.available.face&&m.available.hands))
  assert.ok(real.frames[0].mouth);assert.ok(real.frames[0].mask.mean>.1&&real.frames[0].mask.mean<.95);assert.ok(real.frames.slice(1).some(frame=>frame.hands===2),JSON.stringify(real))
  results.push({test:'real MediaPipe HumanSeg, mouth landmarks and both hands',...real});assert.deepEqual(errors,[]);await context.close()
 }
 console.log('Checking camera, cloud poke and accumulation')
 {
  const{page,context,errors}=await setup()
  assert.equal(await page.locator('.workshop-example').nth(7).getAttribute('data-example'),'snow')
  assert.equal(await page.locator('.workshop-example[href="#water-touch"]').count(),1)
  await page.screenshot({path:join(output,'desktop-preview.png')})
  await page.locator('.snow-start').click();await waitLive(page)
  const initial=await peek(page);assert.equal(initial.features.body,true);assert.equal(initial.features.face,true)
  const cloud=initial.clouds[1];await page.evaluate(c=>__pointAt(c.x,c.y),cloud)
  await page.waitForFunction(()=>__snowQA.peek().flakes>0,{},{timeout:10000})
  await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:null}))
  await page.locator('[data-cloud="2"]').click({force:true})
  await page.evaluate(()=>__snowQA.advance(7));await page.waitForTimeout(120)
  const pile=await peek(page);assert.ok(pile.above>20,JSON.stringify(pile));assert.ok(pile.settled>50);assert.ok(pile.collisions>100)
  await page.screenshot({path:join(output,'body-and-ground-snow.png')})
  results.push({test:'recognized index pokes cloud, real HumanSeg supports snow and floor accumulates snow',mass:pile.mass,settled:pile.settled,bodySnow:pile.above,collisions:pile.collisions})
  await page.evaluate(()=>__snowQA.advance(26))
  const drained=await peek(page);assert.equal(drained.above,0);assert.equal(drained.flakes,0);assert.equal(drained.mass,pile.mass);assert.equal(drained.groundSnow,drained.mass)
  await page.screenshot({path:join(output,'level-ground-snow.png')})
  results.push({test:'snow leaves a stationary real human mask and becomes a level ground layer without losing mass',groundSnow:drained.groundSnow,bodySnow:drained.above,flakes:drained.flakes,mass:drained.mass})
  console.log('Checking mouth fog and recognized index erasure')
  await page.locator('[data-cloud="1"]').click({force:true})
  await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:{upper:{x:.5,y:.41},lower:{x:.5,y:.49},left:{x:.43,y:.45},right:{x:.57,y:.45}}}))
  await page.waitForFunction(()=>document.querySelector('.snow-page').dataset.breath==='true')
  await page.waitForTimeout(1400)
  const fogged=await peek(page);assert.ok(fogged.fog>10)
  await page.screenshot({path:join(output,'mouth-fog.png')})
  const mouth=fogged.mouth
  await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:null}));await page.waitForTimeout(250)
  const before=await page.evaluate(p=>__snowQA.density(p.x,p.y),mouth)
  for(let i=0;i<21;i++){await page.evaluate(p=>__pointAt(p.x,p.y),{x:mouth.x-65+i*6.5,y:mouth.y});await page.waitForTimeout(45)}
  const after=await page.evaluate(p=>__snowQA.density(p.x,p.y),mouth);assert.ok(after<before*.45,{before,after})
  await page.screenshot({path:join(output,'finger-drawing.png')})
  await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:null}));const amount=(await peek(page)).fog
  await page.evaluate(()=>__snowQA.advance(22));assert.ok((await peek(page)).fog<amount*.2)
  results.push({test:'open mouth creates fog only during snow, index wipes a continuous line, fog fades',before,after})
  console.log('Checking fist rolling, spread-palm reset and snowman pokes')
  await page.evaluate(()=>__snowQA.seed())
  async function pose(x,shape){
   const seq=await page.evaluate(({x,shape})=>__override({landmarks:[__handPose(x,.42,shape)],labels:['Left'],mouth:null}),{x,shape})
   await page.waitForFunction(seq=>window.__poseSeen?.seq===seq&&__poseSeen.last-__poseSeen.first>=160,seq)
  }
  async function rollAt(x,direction){
   await pose(x,'open');await pose(x,false);await pose(x+direction*.1,false)
  }
  const massBefore=(await peek(page)).mass
  await rollAt(.25,1);let first=(await peek(page)).balls[0];assert.ok(first)
  await pose(.25,false)
  let continued=await peek(page);assert.equal(continued.balls.length,1);assert.equal(continued.balls[0].id,first.id);assert.ok(continued.balls[0].mass>first.mass)
  await pose(.35,false)
  await rollAt(.75,-1)
  await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:null}))
  await page.evaluate(()=>__snowQA.advance(10));await page.waitForTimeout(100)
  let scene=await peek(page);assert.equal(scene.men.length,1,JSON.stringify(scene));assert.equal(scene.balls.length,0)
  await page.screenshot({path:join(output,'snowman.png')})
  let pokes=0
  for(;pokes<3&&scene.men.length;pokes++){
   const man=scene.men[0]
   await page.evaluate(p=>__pointAt(p.x,p.y),{x:man.x,y:man.baseY-man.radius*2.02});await page.waitForTimeout(260)
   await page.evaluate(()=>__override({landmarks:[],labels:[],mouth:null}));await page.waitForTimeout(300);scene=await peek(page)
  }
  assert.equal(scene.men.length,0);assert.ok(scene.flakes>0);assert.ok(scene.mass>=massBefore)
  results.push({test:'horizontal fist strokes grow the same ball, spread palm starts a second, balls merge, at most three index pokes break the snowman',pokes,mass:scene.mass})
  await openExample(page, 'water-touch');assert.equal(await page.evaluate(()=>__streams.at(-1).getVideoTracks()[0].readyState),'ended')
  assert.deepEqual(errors,[]);await context.close()
 }
 console.log('Checking degraded model load and in-place retry')
 {
  const{page,context,errors}=await setup({missingBody:true});await page.locator('.snow-start').click()
  await page.waitForFunction(()=>document.querySelector('.snow-page').dataset.camera==='partial',{},{timeout:45000})
  assert.equal(await page.evaluate(()=>__streams.at(-1).getVideoTracks()[0].readyState),'live')
  await page.unroute('**/vision/models/selfie_segmenter.tflite');await page.locator('.snow-retry').click();await waitLive(page)
  assert.equal(await page.evaluate(()=>__requests),1);assert.deepEqual(errors,[])
  results.push({test:'a missing segmentation model preserves camera, retry restores all tasks without requesting camera again'});await context.close()
 }
 console.log('Checking touch preview and mobile layout')
 {
  const{page,context,errors}=await setup({mobile:true});await page.screenshot({path:join(output,'mobile-preview.png')})
  await page.locator('.snow-start-manual').tap()
  await page.locator('[data-cloud="1"]').tap({force:true});await page.waitForTimeout(250);assert.ok((await peek(page)).flakes>0)
  await page.locator('.snow-breath').tap();await page.waitForTimeout(900);assert.ok((await peek(page)).fog>10)
  await page.touchscreen.tap(195,430)
  const layout=await page.locator('.snow-controls').boundingBox();assert.ok(layout.x>=0&&layout.x+layout.width<=390)
  assert.equal(await page.locator('.workshop-example[href="#snow"]').isVisible(),false);assert.equal(await page.locator('.examples-home-link').isVisible(),true);assert.deepEqual(errors,[])
  await page.screenshot({path:join(output,'mobile-snow-fog.png')});results.push({test:'mobile touch cloud, fog and dock layout',layout});await context.close()
 }
 await writeFile(join(output,'results.json'),JSON.stringify({origin,results},null,2)+'\n');console.log(JSON.stringify({origin,results},null,2))
}finally{await browser.close()}
