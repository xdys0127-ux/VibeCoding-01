import { openExample } from './qa-example-navigation.mjs'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, resolve, extname } from 'node:path'
import { chromium } from 'playwright'
import { createCloverField, layoutCloverField } from '../src/clover-model.ts'

const root=fileURLToPath(new URL('..',import.meta.url)),out=join(root,'자료/Clover/검증'),origin='https://workshop.test'
await mkdir(out,{recursive:true})
let browser
try{browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})}catch{browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']})}
const reports=[],types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'}
async function setup(width=1440,height=1000,{denied=false,failure=false}={}){
  const context=await browser.newContext({viewport:{width,height},hasTouch:width<700,serviceWorkers:'block'})
  await context.route(origin+'/**',async route=>{
    const pathname=decodeURIComponent(new URL(route.request().url()).pathname),base=join(root,'dist'),path=resolve(base,pathname==='/'?'index.html':pathname.slice(1))
    if(!path.startsWith(base+'/'))return route.fulfill({status:403})
    if(failure&&path.endsWith('hand_landmarker.task'))return route.fulfill({status:503,body:'QA unavailable'})
    try{await route.fulfill({body:await readFile(path),contentType:types[extname(path)]||'application/octet-stream'})}catch{await route.fulfill({status:404})}
  })
  await context.addInitScript(({denied,failure})=>{
    window.__streams=[];window.__workers=[];window.__hands=[];window.__frames=[];window.__denied=denied;window.__fail=failure;window.__delay=0;window.__requests=0
    window.__hand=(u,v,closed)=>{
      const x=1-(.12+u*.76),y=.1+v*.65,p=Array.from({length:21},()=>({x,y:y+.18,z:0}))
      p[0]={x,y:y+.24};p[5]={x:x-.03,y:y+.14};p[9]={x:x+.01,y:y+.13};p[17]={x:x+.1,y:y+.15};p[6]={x,y:y+.09};p[8]={x,y};p[4]={x:x+(closed?.01:.14),y:y+(closed?.01:.02)}
      return p
    }
    navigator.mediaDevices.getUserMedia=async()=>{
      __requests++;if(__denied)throw new DOMException('QA denied','NotAllowedError')
      const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;const ctx=canvas.getContext('2d'),stream=canvas.captureStream(30);__streams.push(stream)
      const paint=()=>{ctx.fillStyle='#213d2b';ctx.fillRect(0,0,640,480);ctx.fillStyle='#b5c997';ctx.font='24px monospace';ctx.fillText('hand tracking',190,260);if(stream.getTracks()[0].readyState==='live')requestAnimationFrame(paint)};paint()
      await new Promise(r=>setTimeout(r,__delay));return stream
    }
    const NativeWorker=window.Worker
    window.Worker=class extends EventTarget{
      constructor(url,options){super();if(!String(url).includes('water-hand-worker'))return new NativeWorker(url,options);this.closed=false;__workers.push(this)}
      postMessage(data){if(this.closed)return;if(data.type==='init')setTimeout(()=>{if(!this.closed)this.onmessage?.({data:{type:__fail?'error':'ready'}})},0);if(data.type==='frame'){data.image.close();__frames.push({t:performance.now(),hands:__hands});setTimeout(()=>{if(!this.closed)this.onmessage?.({data:{type:'result',landmarks:__hands,labels:['Right'],duration:5}})},0)}}
      terminate(){this.closed=true}
    }
  },{denied,failure})
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin+'/#clover');await page.locator('.clover-start-pointer').waitFor();return {page,context,errors}
}
async function plants(page){
  const info=await page.locator('.clover-page').evaluate(e=>({seed:Number(e.dataset.seed),count:Number(e.dataset.count)})),box=await page.locator('.clover-canvas').boundingBox(),field=createCloverField(info.seed,info.count),positions=layoutCloverField(field,box.width,box.height)
  return field.map(p=>({...p,...positions[p.id],screenX:box.x+positions[p.id].x,screenY:box.y+positions[p.id].y,u:positions[p.id].x/box.width,v:positions[p.id].y/box.height}))
}
async function point(page,p,closed=false,wait=350){await page.evaluate(({p,closed})=>{__hands=[__hand(p.u,p.v,closed)]},{p,closed});await page.waitForTimeout(wait)}
const value=(page,key)=>page.locator('.clover-page').getAttribute('data-'+key)
const time=page=>page.locator('.clover-time').innerText()
try{
  for(const [width,height]of (process.argv.includes('--camera-only')?[]:[[1440,1000],[390,844],[320,568],[844,390]])){
    const {page,context,errors}=await setup(width,height)
    assert.equal(await page.locator('.workshop-example').count(),17);assert.equal(await page.locator('.workshop-examples').isVisible(),false)
    await page.screenshot({path:join(out,`ready-${width}.png`)})
    const start=await page.locator('.clover-start-pointer').boundingBox();assert.ok(start.y>=0&&start.y+start.height<=height)
    await page.locator('.clover-start-pointer').click();assert.equal(await value(page,'phase'),'playing')
    const items=await plants(page);assert.equal(items.filter(p=>p.leaves===4).length,4)
    await page.screenshot({path:join(out,`field-${width}.png`)})
    for(const p of items.filter(p=>p.leaves===4)){
      if(width<700)await page.touchscreen.tap(p.screenX,p.screenY);else await page.mouse.click(p.screenX,p.screenY)
    }
    assert.equal(await value(page,'phase'),'won');assert.equal(await value(page,'found'),'4');assert.equal(await value(page,'hearts'),'3')
    assert.ok((await page.locator('#clover-card-title').innerText()).includes('오늘의 행운'))
    const frozen=await time(page);await page.waitForTimeout(1100);assert.equal(await time(page),frozen)
    await page.screenshot({path:join(out,`won-${width}.png`)})
    await page.locator('.clover-again').click();const fresh=await plants(page);assert.notDeepEqual(fresh,items)
    for(const p of fresh.filter(p=>p.leaves===3).slice(0,3))await page.mouse.click(p.screenX,p.screenY)
    assert.equal(await value(page,'phase'),'lost');assert.equal(await value(page,'hearts'),'0')
    await page.screenshot({path:join(out,`lost-${width}.png`)})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1))
    const dock=await page.locator('.clover-controls').boundingBox();assert.ok(dock.x>=0&&dock.x+dock.width<=width&&dock.y+dock.height<=height)
    await openExample(page,'akashic');assert.equal(await page.locator('.workshop-examples').isVisible(),false);assert.equal(await page.locator('.forest-operator').isVisible(),true)
    await openExample(page,'clover');assert.equal(await value(page,'phase'),'lost');assert.deepEqual(errors,[])
    reports.push({test:'four-clover win, three-heart loss, timer freeze, responsive layout and tab navigation',width,height});await context.close()
  }
  {
    const {page,context,errors}=await setup()
    await page.locator('.clover-start-camera').click();await page.waitForFunction(()=>document.querySelector('.clover-page').dataset.phase==='playing')
    assert.equal(await value(page,'camera'),'live');const preview=await page.locator('.clover-preview').boundingBox();assert.ok(preview.width<=100&&preview.height<=80)
    const items=await plants(page),lucky=items.find(p=>p.leaves===4)
    await point(page,lucky);assert.equal(await value(page,'found'),'0');await point(page,lucky,true);assert.equal(await value(page,'found'),'1')
    await page.waitForTimeout(800);assert.equal(await value(page,'found'),'1');assert.equal(await value(page,'hearts'),'3')
    await page.evaluate(()=>{__hands=[]});await page.waitForTimeout(180);await point(page,items.find(p=>p.leaves===3),true);assert.equal(await value(page,'hearts'),'3')
    await page.locator('.clover-pause').click();const paused=await time(page);await page.waitForTimeout(1200);assert.equal(await time(page),paused)
    await page.locator('.clover-resume').click();await page.locator('.tutorial-launch').click();await page.waitForTimeout(150);const help=await time(page);await page.waitForTimeout(1200);assert.equal(await time(page),help);await page.locator('.tutorial-close').click()
    await page.screenshot({path:join(out,'camera.png')})
    for(const [i,p]of items.filter(p=>p.leaves===3).slice(0,3).entries()){
      await point(page,p);await point(page,p,true)
      if(await value(page,'hearts')!==String(2-i))await writeFile(join(out,'gesture-debug.json'),JSON.stringify(await page.evaluate(()=>({frames:__frames,videoTime:document.querySelector('.clover-video').currentTime}))))
      assert.equal(await value(page,'hearts'),String(2-i),`pinch ${i+1} at plant ${p.id}: ${await page.locator('.clover-feedback').innerText()}`)
    }
    assert.equal(await value(page,'phase'),'lost');assert.equal(await value(page,'hearts'),'0')
    await openExample(page,'snow');assert.equal(await page.evaluate(()=>__streams[0].getTracks()[0].readyState),'ended');assert.ok(await page.evaluate(()=>__workers.every(w=>w.closed)))
    await openExample(page,'clover');await page.evaluate(()=>{__delay=500});await page.locator('.clover-camera').click();await openExample(page,'scarf');await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>__streams.at(-1).getTracks()[0].readyState),'ended')
    assert.deepEqual(errors,[]);reports.push({test:'index aiming, single pinch, loss of tracking, pause/help timer, small preview, stream/worker cleanup and pending permission'});await context.close()
  }
  {
    const {page,context,errors}=await setup(390,844,{denied:true})
    await page.locator('.clover-start-camera').click();await page.waitForFunction(()=>document.querySelector('.clover-feedback').textContent.includes('권한'))
    assert.equal(await value(page,'phase'),'ready');assert.equal(await value(page,'camera'),'off')
    await page.locator('.clover-start-pointer').click();await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter')
    assert.ok(await value(page,'hearts')==='2'||await value(page,'found')==='1')
    await page.locator('.clover-pause').click();await openExample(page,'clover');assert.equal(await value(page,'phase'),'paused')
    assert.deepEqual(errors,[]);reports.push({test:'camera denied, keyboard fallback and paused navigation'});await context.close()
  }
  {
    const {page,context,errors}=await setup(320,568,{failure:true})
    await page.locator('.clover-start-camera').click();await page.waitForFunction(()=>document.querySelector('.clover-page').dataset.camera==='untracked',{}, {timeout:45000})
    assert.equal(await page.evaluate(()=>__streams[0].getTracks()[0].readyState),'live');assert.equal(await value(page,'phase'),'ready')
    await page.evaluate(()=>{__fail=false});await page.locator('.clover-start-camera').click();await page.waitForFunction(()=>document.querySelector('.clover-page').dataset.phase==='playing');assert.equal(await page.evaluate(()=>__requests),1)
    await page.locator('.clover-canvas').focus();await page.keyboard.press('ArrowRight');await page.waitForTimeout(500);await page.keyboard.press('Enter');assert.ok(await value(page,'hearts')==='2'||await value(page,'found')==='1','camera with missing hands must preserve keyboard selection')
    await page.locator('.clover-camera').click();assert.equal(await page.evaluate(()=>__streams[0].getTracks()[0].readyState),'ended')
    assert.deepEqual(errors,[]);reports.push({test:'recognition failure preserves camera, same-stream retry and camera off'});await context.close()
  }
  await writeFile(join(out,'browser-results.json'),JSON.stringify(reports,null,2));console.log(JSON.stringify(reports,null,2))
}finally{await browser.close()}
