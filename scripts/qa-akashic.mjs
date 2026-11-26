import { openExample } from './qa-example-navigation.mjs'
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve, join, extname } from 'node:path'
import { chromium } from 'playwright'
import { stripTypeScriptTypes } from 'node:module'

const root = fileURLToPath(new URL('..', import.meta.url)), output = join(root, '자료/아카식 트리/검증')
await mkdir(output, { recursive: true })
// Serve the build through Playwright request fixtures. No HTTP listener or Vite
// server is started. Real workers/WASM use these same local build assets.
const origin = 'https://workshop.test'
const browserOptions = { headless: true, args: ['--enable-unsafe-swiftshader'] }
async function launchBrowser() {
  if (process.env.AKASHIC_QA_BROWSER) return chromium.launch({ ...browserOptions, executablePath: process.env.AKASHIC_QA_BROWSER })
  try { return await chromium.launch({ ...browserOptions, channel: 'chrome' }) }
  catch { return chromium.launch(browserOptions) }
}
const browser = await launchBrowser(), results = []
const visualOnly = process.argv.includes('--visual-only')
const types = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.wasm':'application/wasm', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.woff2':'font/woff2' }
async function setup({ width = 1440, height = 1000, fake = true, failure = false, denied = false, faceFailure = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 650, serviceWorkers: 'block' })
  await context.route(origin + '/**', async route => {
    const pathname=decodeURIComponent(new URL(route.request().url()).pathname)
    if(failure&&pathname.endsWith('hand_landmarker.task'))return route.fulfill({status:503,body:'QA unavailable'})
    let base=join(root,'dist'),target=pathname==='/'?'index.html':pathname.slice(1)
    if(pathname.startsWith('/__qa/')){
      base=join(root,'src');target=pathname.slice(6).replace(/\.js$/,'')+'.ts';const path=resolve(base,target)
      if(!path.startsWith(base+'/'))return route.fulfill({status:403})
      try{return route.fulfill({contentType:'text/javascript',body:stripTypeScriptTypes(await readFile(path,'utf8'))})}catch{return route.fulfill({status:404})}
    }
    if(pathname==='/__hands.jpg'){base=join(root,'자료/WaterTouch/검증');target='right_hands.jpg'}
    if(pathname==='/__portrait.jpg'){base=join(root,'자료/Snow/검증');target='portrait.jpg'}
    const path=resolve(base,target);if(!path.startsWith(base+'/'))return route.fulfill({status:403})
    try{await route.fulfill({body:await readFile(path),contentType:types[extname(path)]||'application/octet-stream'})}catch{await route.fulfill({status:404})}
  })
  if(fake)await context.addInitScript(({failure,denied,faceFailure})=>{
    window.__streams=[];window.__requests=0;window.__delay=0;window.__failed=failure;window.__denied=denied;window.__mode='still';window.__freeze=0
    window.__face={chin:{x:.49,y:.36},left:{x:.4,y:.21},right:{x:.59,y:.21},forehead:{x:.49,y:.055}}
    window.__setMode=mode=>{window.__freeze=performance.now();window.__mode=mode}
    window.__piano=(now,side=0)=>{
      const x=side?.68:.32,p=Array.from({length:21},()=>({x,y:.7,z:0}));p[0]={x,y:.78,z:0};p[4]={x:x-.08,y:.61,z:0}
      for(const [finger,base]of [5,9,13,17].entries()){
        const px=x+(finger-1.5)*.035,curl=.5+.4*Math.sin(now/130+finger*.9+side*.6)
        p[base]={x:px,y:.62,z:0};p[base+1]={x:px,y:.55+curl*.02,z:0};p[base+2]={x:px,y:.5+curl*.05,z:0};p[base+3]={x:px,y:.44+curl*.12,z:0}
      }
      return p
    }
    navigator.mediaDevices.getUserMedia=async()=>{
      __requests++;if(__denied)throw new DOMException('QA denied','NotAllowedError')
      const image=new Image();image.src='/__portrait.jpg';await image.decode()
      const c=document.createElement('canvas');c.width=640;c.height=480;const g=c.getContext('2d'),stream=c.captureStream(30);__streams.push(stream)
      const paint=()=>{g.fillStyle='#18211e';g.fillRect(0,0,640,480);const w=480*image.width/image.height;g.drawImage(image,(640-w)/2,0,w,480);if(stream.getVideoTracks()[0].readyState==='live')requestAnimationFrame(paint)};paint()
      await new Promise(r=>setTimeout(r,__delay));return stream
    }
    const NativeWorker=window.Worker
    window.Worker=class extends EventTarget{
      constructor(url,options){super();this.face=String(url).includes('forest-face-worker');if(!this.face&&!String(url).includes('water-hand-worker'))return new NativeWorker(url,options);this.closed=false;window.__workers??=[];__workers.push(this)}
      postMessage(data){
        if(this.closed)return
        if(data.type==='init')setTimeout(()=>{if(!this.closed)this.onmessage?.({data:{type:(this.face?faceFailure:__failed)?'error':'ready'}})},0)
        if(data.type==='frame'){
          data.image.close();const now=performance.now(),t=__mode==='typing'||__mode==='one'?now:__freeze
          let landmarks=__mode==='lost'?[]:[__piano(t),__piano(t,1)]
          if(__mode==='one')landmarks=landmarks.slice(0,1)
          if(__mode==='wave')landmarks=landmarks.map(p=>p.map(v=>({...v,x:v.x+Math.sin(now/300)*.05,y:v.y+Math.cos(now/300)*.05})))
          if(Math.floor(now/100)%2)landmarks.reverse()
          setTimeout(()=>{if(!this.closed)this.onmessage?.({data:this.face?{type:'result',face:__face}:{type:'result',landmarks,labels:['Left','Right'],duration:5}})},0)
        }
      }
      terminate(){this.closed=true}
    }
  },{failure,denied,faceFailure})
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message))
  await page.goto(origin+'/#akashic');await page.locator('.akashic-canvas').waitFor()
  return{page,context,errors}
}
const elapsed=page=>page.locator('.akashic-page').evaluate(e=>Number(e.dataset.typingMs))
const code=page=>page.locator('.akashic-code-scroll code').innerText()
const mode=(page,value)=>page.evaluate(v=>__setMode(v),value)
async function keyboard(page,ms){
  await page.locator('.akashic-canvas').focus()
  const end=Date.now()+ms;let key=0
  while(Date.now()<end){await page.keyboard.press(['a','s','d','f','j','k','l',';'][key++%8]);await page.waitForTimeout(95)}
}
try{
  if(!visualOnly){
    for(const [width,height]of [[1440,1000],[390,844],[320,568],[844,390]]){
      const {page,context,errors}=await setup({width,height})
      assert.equal(await page.locator('.workshop-example').count(),17);assert.ok((await page.locator('.workshop-example[href="#akashic"]').innerText()).includes('코드 포레스트'))
      assert.equal(await page.locator('.workshop-examples').isVisible(),false)
      await page.locator('.examples-home-link').click();await page.locator('.workshop-examples').waitFor();await page.goBack();await page.locator('.forest-operator').waitFor()
      const terminal=await page.locator('.akashic-code-panel').boundingBox();assert.ok(Math.abs(terminal.width-width*.1)<1)
      assert.equal(await page.locator('.akashic-demo,.akashic-viewfinder').count(),0)
      assert.equal(await page.locator('.forest-greeting').isVisible(),false)
      await page.evaluate(()=>{
        window.__greetingSteps=[]
        const greeting=document.querySelector('.forest-greeting')
        new MutationObserver(()=>{
          if(greeting.hidden)return
          const text=Array.from(greeting.querySelectorAll('.forest-greeting-letter:not([hidden])')).map(e=>e.textContent).join('')
          if(text&&__greetingSteps.at(-1)!==text)__greetingSteps.push(text)
        }).observe(greeting,{attributes:true,subtree:true,attributeFilter:['hidden']})
      })
      assert.equal((await code(page)).trim(),'$');await page.waitForTimeout(250);assert.equal(await elapsed(page),0)
      await page.locator('.akashic-camera').click();await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.camera==='live')
      await page.waitForTimeout(400);assert.equal(await elapsed(page),0,'stationary two hands do not type')
      await mode(page,'typing')
      await page.waitForFunction(()=>Number(document.querySelector('.akashic-page').dataset.typingMs)>3200)
      assert.equal(await page.locator('.akashic-page').getAttribute('data-build'),'foliage')
      assert.equal(await page.locator('.forest-greeting').isVisible(),false,'greeting only follows the finished tree')
      assert.ok((await code(page)).includes('input.typing'));assert.ok(!(await code(page)).includes('tree.gift'))
      await page.screenshot({path:join(output,`forest-growing-${width}.png`)})
      await mode(page,'still');await page.waitForTimeout(400)
      const stopped=await elapsed(page),pausedCode=await code(page)
      await page.waitForTimeout(700);assert.equal(await elapsed(page),stopped);assert.equal(await code(page),pausedCode,'code must stop with the fingers')
      await mode(page,'lost');await page.waitForTimeout(350);assert.equal(await elapsed(page),stopped)
      await mode(page,'typing');await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.phase==='complete',{}, {timeout:20000})
      await mode(page,'still');await page.waitForTimeout(400)
      assert.ok(await elapsed(page)>=10000);assert.equal(await page.locator('.akashic-code-state output').innerText(),'10.0s');assert.ok((await code(page)).includes('scene.orbit'))
      const message='Merry Christmas',greetingLetters=page.locator('.forest-greeting-letter:not([hidden])')
      assert.ok(await greetingLetters.count()>0&&await greetingLetters.count()<message.length)
      await page.screenshot({path:join(output,`christmas-reveal-${width}.png`)})
      await page.waitForFunction(()=>document.querySelectorAll('.forest-greeting-letter:not([hidden])').length===15)
      const steps=await page.evaluate(()=>__greetingSteps);assert.equal(steps[0],'M');assert.equal(steps.at(-1),message);assert.ok(steps.every(s=>message.startsWith(s)))
      assert.equal(await page.locator('.forest-greeting').getAttribute('aria-label'),message)
      assert.ok(await page.evaluate(()=>document.fonts.check('32px "Mona12"','Merry Christmas')))
      assert.ok((await page.locator('.forest-greeting').evaluate(e=>getComputedStyle(e).fontFamily)).includes('Mona12'))
      const motion=()=>greetingLetters.evaluateAll(nodes=>nodes.map(e=>({transform:getComputedStyle(e).transform,color:getComputedStyle(e.firstElementChild).color})))
      const first=await motion();await page.waitForTimeout(500);const next=await motion()
      assert.notDeepEqual(first.map(e=>e.transform),next.map(e=>e.transform));assert.notDeepEqual(first.map(e=>e.color),next.map(e=>e.color));assert.ok(new Set(next.map(e=>e.color)).size>3)
      const worldBox=await page.locator('.forest-world').boundingBox(),textBox=await page.locator('.forest-greeting').boundingBox()
      assert.ok(Math.abs(textBox.x+textBox.width/2-(worldBox.x+worldBox.width/2))<2)
      assert.ok(textBox.x>=worldBox.x&&textBox.x+textBox.width<=worldBox.x+worldBox.width)
      if(width===1440){
        await page.locator('.tutorial-launch').click();await page.waitForFunction(()=>document.querySelector('.forest-greeting').dataset.paused==='true')
        const frozen=await motion();await page.waitForTimeout(400);assert.deepEqual(await motion(),frozen);await page.locator('.tutorial-close').click()
      }
      await page.screenshot({path:join(output,`forest-complete-${width}.png`)})
      await page.screenshot({path:join(output,`christmas-complete-${width}.png`)})
      const controls=await page.locator('.akashic-controls').boundingBox();assert.ok(controls.x>=0&&controls.x+controls.width<=width+1&&controls.y+controls.height<=height)
      assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1))
      await page.locator('.akashic-reset').click();assert.equal(await elapsed(page),0);assert.equal((await code(page)).trim(),'$')
      assert.equal(await page.locator('.forest-greeting').isVisible(),false);assert.equal(await greetingLetters.count(),0)
      await page.locator('.tutorial-launch').click();assert.equal(await page.locator('#experience-tutorial').evaluate(e=>e.open),true);await page.locator('.tutorial-close').click()
      await openExample(page, 'scarf');assert.equal(await page.evaluate(()=>__streams.at(-1).getVideoTracks()[0].readyState),'ended')
      await page.locator('.scarf-start-manual').click();await page.locator('.scarf-manual').click();assert.equal(await page.locator('.scarf-length').innerText(),'2')
      await openExample(page, 'akashic');assert.equal(await page.locator('.workshop-examples').isVisible(),false)
      assert.deepEqual(errors,[]);results.push({test:'two-hand typing, 3s/10s growth, sequential Mona12 greeting, continuing colors/waves, centered layout, reset, navigation and scarf',width,height});await context.close()
    }
    {
      const {page,context,errors}=await setup({width:390,height:844,denied:true})
      await page.locator('.akashic-camera').click();await page.waitForFunction(()=>document.querySelector('.akashic-feedback').textContent.includes('권한이 꺼져'))
      await page.locator('.akashic-canvas').focus();await page.keyboard.down('a');await page.waitForTimeout(1000);await page.keyboard.up('a');assert.ok(await elapsed(page)<250,'held keys must not auto-build')
      await page.locator('.akashic-reset').click();await page.emulateMedia({reducedMotion:'reduce'})
      await keyboard(page,3500);assert.ok(await elapsed(page)>=3000&&await elapsed(page)<4000)
      const partial=await elapsed(page);await page.waitForTimeout(400);const settled=await elapsed(page);await page.waitForTimeout(500);assert.equal(await elapsed(page),settled);assert.ok(settled-partial<200)
      await keyboard(page,7200);await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.phase==='complete')
      const complete=await page.locator('.akashic-canvas').evaluate(c=>c.toDataURL());await page.waitForTimeout(400);assert.equal(await page.locator('.akashic-canvas').evaluate(c=>c.toDataURL()),complete)
      await page.waitForFunction(()=>document.querySelectorAll('.forest-greeting-letter:not([hidden])').length===15)
      const greetingStyles=()=>page.locator('.forest-greeting-letter').evaluateAll(nodes=>nodes.map(e=>({transform:getComputedStyle(e).transform,color:getComputedStyle(e.firstElementChild).color})))
      const staticGreeting=await greetingStyles();await page.waitForTimeout(400);assert.deepEqual(await greetingStyles(),staticGreeting);assert.ok(staticGreeting.every(e=>e.transform==='none'));assert.ok(new Set(staticGreeting.map(e=>e.color)).size>3)
      await page.locator('.akashic-reset').click();await page.locator('.forest-keyboard-toggle').click();await page.locator('.forest-manual button').first().tap();await page.waitForTimeout(200);assert.ok(await elapsed(page)>0)
      assert.deepEqual(errors,[]);results.push({test:'camera-denied keyboard fallback, held-key rejection, 10s timing under reduced motion, touch keys'});await context.close()
    }
    {
      const {page,context,errors}=await setup({failure:true,width:320,height:568})
      await page.locator('.akashic-camera').click();await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.camera==='untracked',{}, {timeout:45000})
      assert.equal(await page.evaluate(()=>__streams.at(-1).getVideoTracks()[0].readyState),'live')
      await page.evaluate(()=>{__failed=false});await page.locator('.akashic-retry').click();await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.camera==='live');assert.equal(await page.evaluate(()=>__requests),1)
      await mode(page,'one');await page.waitForTimeout(700);assert.equal(await elapsed(page),0)
      await mode(page,'wave');await page.waitForTimeout(700);assert.equal(await elapsed(page),0)
      await openExample(page, 'snow');await openExample(page, 'akashic');await page.evaluate(()=>{__delay=600});await page.locator('.akashic-camera').click();await openExample(page, 'scarf');await page.waitForTimeout(800)
      assert.ok(await page.evaluate(()=>__streams.every(s=>s.getTracks().every(t=>t.readyState==='ended'))));assert.ok(await page.evaluate(()=>__workers.every(w=>w.closed)))
      assert.deepEqual(errors,[]);results.push({test:'hand recovery keeps camera, one hand/waving ignored, pending camera and both workers cleaned up'});await context.close()
    }
    {
      const {page,context,errors}=await setup({faceFailure:true})
      await page.locator('.akashic-camera').click();await page.waitForFunction(()=>document.querySelector('.akashic-page').dataset.camera==='live')
      await mode(page,'typing');await page.waitForFunction(()=>Number(document.querySelector('.akashic-page').dataset.typingMs)>3200)
      assert.equal(await page.evaluate(()=>__streams.at(-1).getVideoTracks()[0].readyState),'live');assert.deepEqual(errors,[])
      results.push({test:'optional face failure does not interrupt hand typing or camera'});await context.close()
    }
    {
      const {page,context,errors}=await setup({fake:false})
      const detections=await page.evaluate(async()=>{
        const run=(path,source)=>new Promise(async resolve=>{
          const worker=new Worker(path),image=new Image();image.src=source;await image.decode()
          const timer=setTimeout(()=>{worker.terminate();resolve({timeout:true})},45000)
          worker.onmessage=async event=>{const d=event.data;if(d.type==='ready'){const bitmap=await createImageBitmap(image,{resizeWidth:640,resizeHeight:Math.round(image.height*640/image.width)});worker.postMessage({type:'frame',image:bitmap,timestamp:1000},[bitmap])}else if(['result','error','frame-error'].includes(d.type)){clearTimeout(timer);worker.terminate();resolve({type:d.type,hands:d.landmarks?.length,face:!!d.face,message:d.message})}}
          worker.onerror=e=>{e.preventDefault();clearTimeout(timer);worker.terminate();resolve({error:e.message})};worker.postMessage({type:'init'})
        })
        return [await run('/vision/water-hand-worker.js','/__hands.jpg'),await run('/vision/forest-face-worker.js','/__portrait.jpg')]
      })
      assert.equal(detections[0].type,'result',JSON.stringify(detections));assert.ok(detections[0].hands>=1);assert.equal(detections[1].type,'result');assert.equal(detections[1].face,true)
      assert.deepEqual(errors,[]);results.push({test:'real unchanged hand worker and new optional face worker with local matching models',detections});await context.close()
    }
  }
  {
    const {page,context,errors}=await setup()
    const rendering=await page.evaluate(async()=>{
      const {createAkashicRenderer}=await import('/__qa/akashic-renderer.js')
      const canvas=document.createElement('canvas'),renderer=createAkashicRenderer(canvas);renderer.resize(600,700)
      const scene={time:2000,tree:true,trace:[],pointer:null,reduced:true},shots=[]
      for(const progress of [.12,.4,.6,.79,.86,.89,.94,1]){
        renderer.render({...scene,progress});const data=canvas.getContext('2d').getImageData(0,0,600,700).data;let upper=0,lower=0,red=0,gold=0
        for(let y=60;y<630;y++)for(let x=100;x<500;x++){const i=(y*600+x)*4,r=data[i],g=data[i+1],b=data[i+2];if(data[i+3]>100){if(g>60&&g>r*1.15&&g>b*1.1){if(y<280)upper++;if(y>420)lower++}if(y<520&&y>140){if(r>80&&r>g*1.35&&r>b*1.15)red++;if(r>95&&g>75&&r/g<1.8&&g>b*1.35&&r>g*1.05)gold++}}}
        const flattened=document.createElement('canvas');flattened.width=600;flattened.height=700
        const paint=flattened.getContext('2d');paint.fillStyle='#030709';paint.fillRect(0,0,600,700);paint.drawImage(canvas,0,0)
        shots.push({progress,upper,lower,red,gold,image:flattened.toDataURL()})
      }
      return shots
    })
    for(const shot of rendering){await writeFile(join(output,`growth-${shot.progress}.png`),Buffer.from(shot.image.split(',')[1],'base64'));delete shot.image}
    assert.equal(rendering[0].upper,0);assert.ok(rendering[0].lower>300);assert.ok(rendering[1].upper>300)
    assert.equal(rendering[1].red,0);assert.equal(rendering[1].gold,0)
    assert.ok(rendering[2].gold>100);assert.equal(rendering[2].red,0);assert.ok(rendering[3].red>40)
    assert.deepEqual(errors,[]);results.push({test:'bottom-up foliage appears alone, followed by gold ribbon, then red ornaments; stage screenshots captured',rendering});await context.close()
  }
  {
    const {page,context,errors}=await setup()
    const rotation=await page.evaluate(async()=>{
      const {createAkashicRenderer}=await import('/__qa/akashic-renderer.js')
      const canvas=document.createElement('canvas'),renderer=createAkashicRenderer(canvas);renderer.resize(600,700)
      const ctx=canvas.getContext('2d'),native=ctx.fillText.bind(ctx);let calls=[]
      ctx.fillText=(text,x,y,...rest)=>{calls.push([text,Math.round(x*100)/100,Math.round(y*100)/100,ctx.fillStyle]);native(text,x,y,...rest)}
      const scene={time:0,progress:1,tree:true,trace:[],pointer:null,reduced:false},frames=[]
      const pixels=()=>{
        const data=ctx.getImageData(0,0,600,700).data,star=[],blue=[]
        for(let y=0;y<700;y++)for(let x=0;x<600;x++){
          const i=(y*600+x)*4,r=data[i],g=data[i+1],b=data[i+2],a=data[i+3]
          if(a<150)continue
          if(y<110&&r>100&&g>75&&r>g*.85&&g>b*1.4)star.push([x,y,r,g,b])
          if(y>470&&b>65&&b>r*1.5&&b>g*1.05)blue.push([x,y,r,g,b])
        }
        const stats=points=>({count:points.length,x:points.reduce((s,p)=>s+p[0],0)/Math.max(1,points.length),width:points.length?Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])):0,green:points.reduce((s,p)=>s+p[3],0)/Math.max(1,points.length)})
        return{star:stats(star),blue:stats(blue)}
      }
      for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2]){
        calls=[];renderer.render({...scene,elapsed:(angle-.35)/.2*1000})
        const flat=document.createElement('canvas');flat.width=600;flat.height=700
        const paint=flat.getContext('2d');paint.fillStyle='#030709';paint.fillRect(0,0,600,700);paint.drawImage(canvas,0,0)
        frames.push({angle,...pixels(),calls:calls.map(c=>JSON.stringify(c)),image:flat.toDataURL()})
      }
      const cycleStart=new Set(frames[0].calls),cycleMatch=frames[4].calls.filter(c=>cycleStart.has(c)).length/frames[4].calls.length
      calls=[];renderer.render({...scene,time:0,elapsed:0,reduced:true});const reducedStart=JSON.stringify(calls)
      calls=[];renderer.render({...scene,time:17000,elapsed:17000,reduced:true});const reducedStable=reducedStart===JSON.stringify(calls)
      const {AKASHIC_CODE_GRID}=await import('/__qa/akashic-code-snow.js')
      const snowCalls=()=>calls.filter(c=>['0','1','{}','[]','<>',';','::','/','*','+='].includes(c[0]))
      calls=[];renderer.render({...scene,tree:false,time:0});const snowStart=snowCalls()
      calls=[];renderer.render({...scene,tree:false,time:2000});const snowEnd=snowCalls()
      const aligned=snowStart.concat(snowEnd).every(c=>Number.isInteger(c[1]/AKASHIC_CODE_GRID.width-.5)&&Number.isInteger(c[2]/AKASHIC_CODE_GRID.height-.5))
      for(const frame of frames)delete frame.calls
      return{frames,cycleMatch,reducedStable,snow:{codes:[...new Set(snowStart.map(c=>c[0]))],aligned,falls:JSON.stringify(snowStart)!==JSON.stringify(snowEnd)}}
    })
    for(const [i,frame]of rotation.frames.entries()){
      await writeFile(join(output,`rotation-${i*90}.png`),Buffer.from(frame.image.split(',')[1],'base64'));delete frame.image
    }
    // Visible pixels, not implementation details: the same blue present moves
    // left to right, disappears behind foliage, and the star exposes its edge.
    const [front,side,back,otherSide]=rotation.frames
    assert.ok(otherSide.blue.x-front.blue.x>200,JSON.stringify(rotation))
    assert.ok(back.blue.count<front.blue.count*.6,JSON.stringify(rotation))
    assert.ok(side.star.width<front.star.width*.75,JSON.stringify(rotation))
    assert.ok(Math.abs(front.star.green-side.star.green)>5,JSON.stringify(rotation))
    assert.ok(rotation.cycleMatch>.98,JSON.stringify(rotation))
    assert.ok(rotation.reducedStable&&rotation.snow.falls&&rotation.snow.aligned,JSON.stringify(rotation))
    for(const code of ['0','1','{}','[]','<>'])assert.ok(rotation.snow.codes.includes(code))
    assert.deepEqual(errors,[])
    results.push({test:'shared full revolution, gift orbit and depth occlusion, star side face and lighting, code snowfall, reduced motion',...rotation});await context.close()
  }

  if(process.argv.includes('--record')||process.argv.includes('--orbit-record')) {
    const orbit=process.argv.includes('--orbit-record')
    const {page,context,errors}=await setup()
    const recording=await page.evaluate(async({orbit})=>{
      const {createAkashicRenderer}=await import('/__qa/akashic-renderer.js'),{AKASHIC_BUILD_DURATION}=await import('/__qa/akashic-model.js')
      const source=document.createElement('canvas'),renderer=createAkashicRenderer(source);renderer.resize(600,700)
      const output=document.createElement('canvas');output.width=600;output.height=700;const paint=output.getContext('2d'),stream=output.captureStream(24)
      const mimeType=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm'
      const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:2000000}),chunks=[]
      const finished=new Promise(resolve=>{recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob(chunks,{type:mimeType}))}})
      recorder.start();const start=performance.now(),duration=orbit?8000:AKASHIC_BUILD_DURATION+1000;let frames=0,renderMs=0
      await new Promise(resolve=>{
        const frame=now=>{const elapsed=now-start,before=performance.now();renderer.render({time:elapsed,elapsed:orbit?elapsed/duration*Math.PI*2/.2*1000:elapsed,progress:orbit?1:Math.min(1,elapsed/AKASHIC_BUILD_DURATION),tree:true,trace:[],pointer:null,reduced:false});paint.fillStyle='#030709';paint.fillRect(0,0,600,700);paint.drawImage(source,0,0);frames++;renderMs+=performance.now()-before;if(elapsed<duration)requestAnimationFrame(frame);else resolve()};requestAnimationFrame(frame)
      })
      recorder.stop();const video=await finished;stream.getTracks().forEach(t=>t.stop())
      return {video,frames,meanRenderMs:Math.round(renderMs/frames*10)/10}
    },{orbit})
    await writeFile(join(output,orbit?'tree-orbit.webm':'tree-assembly.webm'),Buffer.from(recording.video.split(',')[1],'base64'));delete recording.video
    assert.deepEqual(errors,[]);results.push({test:orbit?'full 360 degree orbit recorded at 600 × 700 (accelerated preview)':'complete staged animation recorded at 600 × 700',...recording});await context.close()
  }
  await writeFile(join(output,visualOnly?'visual-results.json':'results.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results,null,2))
} finally { await browser.close() }
