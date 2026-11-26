import { createWaterHandDetector } from './water-hand-detector'
import { akashicBuild } from './akashic-model'
import { createAkashicRenderer } from './akashic-renderer'
import { createAkashicTerminal } from './akashic-terminal'
import { createAkashicGreeting } from './akashic-greeting'
import { createForestTyping, forestProgress, FOREST_REVEAL_MS, FOREST_COMPLETE_MS, type ForestPoint } from './code-forest-typing'
import { createForestFace } from './code-forest-face'
import { createForestOperator } from './code-forest-operator'
import type { ScarfFace } from './scarf-model'

const cameraIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" stroke-width="1.4"/><path d="m16 10 5-3v10l-5-3" stroke="currentColor" stroke-width="1.4"/></svg>'
const resetIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const keyboardIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor"/><path d="M6 9h1m3 0h1m3 0h1m3 0h1M6 12h1m3 0h1m3 0h1m3 0h1M7 16h10" stroke="currentColor" stroke-linecap="round"/></svg>'
export function createAkashicExample(root: HTMLElement) {
  root.innerHTML = `<main class="akashic-page" data-phase="ready" data-camera="off" data-typing="false" aria-label="코드 포레스트">
    <aside class="akashic-code-panel" aria-label="손동작에 맞춰 입력되는 코드"></aside>
    <section class="akashic-stage" aria-label="코드 포레스트 작업 공간">
      <div class="forest-operator"><canvas class="forest-operator-canvas" aria-label="검정 후드와 손 아래 가상 키보드"></canvas><video class="akashic-video" autoplay muted playsinline aria-hidden="true"></video>
        <div class="forest-input-status"><span class="forest-input-hint">카메라를 켜고 양손으로 타이핑해 보세요</span><output class="forest-time" aria-label="누적 타이핑 시간">0.0 / 10.0 s</output><div class="forest-time-track" aria-hidden="true"><i></i></div></div>
      </div>
      <div class="forest-world"><canvas class="akashic-canvas" tabindex="0" aria-label="양손 타이핑 3초부터 트리가 자라고 10초에 완성됩니다. 실제 키보드나 화면 키보드로도 입력할 수 있습니다."></canvas><div class="forest-greeting" hidden></div></div>
      <div class="forest-manual" aria-label="카메라 없이 입력하는 화면 키보드" hidden>${['A','S','D','F','J','K','L',';'].map(key=>`<button type="button" data-key="${key}" aria-label="${key} 키 입력">${key}</button>`).join('')}</div>
    </section>
    <div class="akashic-status"><p id="akashic-feedback" class="akashic-feedback" role="status">양손 손가락을 피아노 치듯 움직여주세요. 움직인 시간만 누적됩니다.</p><div class="akashic-meter" role="progressbar" aria-label="트리 완성도" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"></div></div>
    <div class="akashic-controls"><button type="button" class="akashic-camera" aria-pressed="false" aria-label="카메라 켜기" title="카메라 켜기">${cameraIcon}</button><button type="button" class="akashic-retry" aria-label="인식 재연결" title="인식 재연결" hidden>${resetIcon}</button><button type="button" class="forest-keyboard-toggle" aria-pressed="false" aria-label="화면 키보드 펼치기" title="화면 키보드로 입력">${keyboardIcon}</button><button type="button" class="akashic-reset" aria-label="처음부터 만들기" title="처음부터 만들기">${resetIcon}</button></div>
  </main>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const page=$('.akashic-page'),world=$('.forest-world'),canvas=$<HTMLCanvasElement>('.akashic-canvas'),video=$<HTMLVideoElement>('.akashic-video')
  const renderer=createAkashicRenderer(canvas),operator=createForestOperator($<HTMLCanvasElement>('.forest-operator-canvas')),terminal=createAkashicTerminal($('.akashic-code-panel')),typing=createForestTyping(),reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const greeting=createAkashicGreeting($('.forest-greeting'))
  let active=false,animation=0,lastPaint=-Infinity,lastTick=0,rotationStart=0
  let stream:MediaStream|null=null,detector:ReturnType<typeof createWaterHandDetector>|null=null,faceDetector:ReturnType<typeof createForestFace>|null=null,generation=0,cameraState='off'
  let hands:ForestPoint[][]=[],face:ScarfFace|null=null,handsSeen=-Infinity,faceSeen=-Infinity,gestureActive=false
  let manualUntil=-Infinity,manualFlashes=Array(8).fill(-Infinity) as number[]
  const blocked=()=>!active||document.hidden||!!document.querySelector('#experience-tutorial[open]')
  const feedback=(message:string)=>{if($('.akashic-feedback').textContent!==message)$('.akashic-feedback').textContent=message}
  function pauseInput(){typing.pause();gestureActive=false;manualUntil=-Infinity;lastTick=0}
  function cameraStatus(state:string){
    cameraState=state;page.dataset.camera=state
    const on=!!stream||state==='requesting',label=state==='requesting'?'연결 취소':on?'카메라 끄기':'카메라 켜기'
    $('.akashic-camera').setAttribute('aria-pressed',String(on));$('.akashic-camera').setAttribute('aria-label',label);$('.akashic-camera').title=label
    $('.akashic-retry').hidden=state!=='untracked'
  }
  function reset(){
    typing.reset();pauseInput();greeting.reset();rotationStart=0;manualFlashes.fill(-Infinity);delete page.dataset.build
    terminal.update(null,false,reduced.matches,0);page.dataset.phase='ready';page.dataset.typing='false';page.dataset.typingMs='0'
    feedback('새 트리를 시작합니다. 양손 손가락을 피아노 치듯 움직여주세요.')
  }
  function stopCamera(message?:string){
    generation++;detector?.close();detector=null;faceDetector?.close();faceDetector=null
    stream?.getTracks().forEach(track=>track.stop());stream=null;video.pause();video.srcObject=null
    hands=[];face=null;handsSeen=faceSeen=-Infinity;pauseInput();cameraStatus('off');if(message)feedback(message)
  }
  function connectHands(token:number){
    detector?.close();faceDetector?.close();pauseInput();hands=[];face=null;cameraStatus('loading')
    faceDetector=createForestFace(next=>{if(token===generation&&stream){face=next;faceSeen=performance.now()}})
    detector=createWaterHandDetector({
      ready(){if(token===generation&&stream)cameraStatus('live')},
      result(data){
        if(token!==generation||!stream||blocked())return
        const now=performance.now();hands=data.landmarks;handsSeen=now
        if(now<manualUntil)return
        const state=typing.update(hands,now,video.videoWidth/Math.max(1,video.videoHeight));gestureActive=state.typing
      },
      recovering(){if(token===generation&&stream){pauseInput();hands=[];cameraStatus('loading');feedback('영상을 유지하면서 손 인식을 다시 준비하고 있어요.')}},
      unavailable(){if(token===generation&&stream){pauseInput();hands=[];cameraStatus('untracked');feedback('영상과 트리는 유지됩니다. 인식 재연결 또는 화면 키보드로 이어가세요.')}},
    })
  }
  async function startCamera(){
    if(!active)return
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){feedback('카메라는 localhost 또는 HTTPS에서 사용할 수 있어요. 화면 키보드로도 만들 수 있습니다.');return}
    const token=++generation;cameraStatus('requesting');let local:MediaStream|null=null
    try{
      local=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}})
      if(token!==generation||!active||document.hidden){local.getTracks().forEach(track=>track.stop());return}
      stream=local;video.srcObject=local;await video.play()
      if(token!==generation||!active)return
      connectHands(token)
      local.getVideoTracks()[0]?.addEventListener('ended',()=>{if(token===generation)stopCamera('카메라 연결이 종료됐어요. 다시 켜면 이어서 만들 수 있습니다.')})
    }catch(error){
      local?.getTracks().forEach(track=>track.stop());if(token!==generation)return
      stopCamera(error instanceof DOMException&&error.name==='NotAllowedError'?'카메라 권한이 꺼져 있어요. 권한을 허용하거나 화면 키보드로 입력하세요.':'카메라를 연결하지 못했어요. 화면 키보드로도 이어갈 수 있습니다.')
    }
  }
  function manualKey(key:string){
    if(blocked())return
    const now=performance.now();typing.pause();gestureActive=false;manualUntil=now+180
    const index=Math.max(0,'ASDFJKL;'.indexOf(key.toUpperCase()));manualFlashes[index]=now
    page.dataset.lastKey=key.toUpperCase()
  }
  $('.akashic-camera').addEventListener('click',()=>{if(stream||cameraState==='requesting')stopCamera();else void startCamera()})
  $('.akashic-retry').addEventListener('click',()=>{if(stream)connectHands(generation)})
  $('.akashic-reset').addEventListener('click',reset)
  $('.forest-keyboard-toggle').addEventListener('click',()=>{
    const keyboard=$('.forest-manual');keyboard.hidden=!keyboard.hidden
    $('.forest-keyboard-toggle').setAttribute('aria-pressed',String(!keyboard.hidden));$('.forest-keyboard-toggle').setAttribute('aria-label',keyboard.hidden?'화면 키보드 펼치기':'화면 키보드 접기')
  })
  for(const button of root.querySelectorAll<HTMLButtonElement>('.forest-manual button'))button.addEventListener('click',()=>manualKey(button.dataset.key!))
  document.addEventListener('keydown',event=>{
    if(blocked()||event.repeat||event.ctrlKey||event.metaKey||event.altKey||event.isComposing||event.key.length!==1)return
    const target=event.target as HTMLElement
    if(target.closest('input,textarea,select,button,[contenteditable=true]'))return
    event.preventDefault();manualKey(event.key)
  })
  canvas.addEventListener('pointerdown',()=>canvas.focus({preventScroll:true}))
  canvas.addEventListener('keydown',event=>{if(event.key==='Escape')reset()})
  function resize(){const box=world.getBoundingClientRect(),input=$('.forest-operator').getBoundingClientRect();if(box.width&&box.height)renderer.resize(box.width,box.height);if(input.width&&input.height)operator.resize(input.width,input.height)}
  const observer=new ResizeObserver(resize);observer.observe(world);observer.observe($('.forest-operator'))
  function render(now:number){
    if(!active)return
    animation=requestAnimationFrame(render)
    if(blocked()){pauseInput();greeting.pause();return}
    const dt=lastTick?Math.min(100,now-lastTick):0;lastTick=now
    const manual=now<manualUntil
    if(manual)typing.manual(dt)
    detector?.detect(video,now);faceDetector?.detect(video,now)
    if(now-lastPaint<32)return;lastPaint=now
    const moving=manual||(gestureActive&&now-handsSeen<250&&now-typing.lastMotion<180),elapsed=typing.elapsed,progress=forestProgress(elapsed),tree=elapsed>=FOREST_REVEAL_MS,complete=elapsed>=FOREST_COMPLETE_MS
    greeting.update(complete,now)
    if(tree&&!rotationStart)rotationStart=now
    const phase=complete?'complete':tree?moving?'growing':'paused':moving?'typing':elapsed>0?'paused':'ready'
    page.dataset.phase=phase;page.dataset.typing=String(moving);page.dataset.typingMs=String(Math.floor(elapsed));page.dataset.hands=String(now-handsSeen<350?hands.length:0)
    if(tree)page.dataset.build=akashicBuild(progress).phase
    terminal.update(tree?progress:null,moving,reduced.matches,elapsed)
    const timeLabel=`${(Math.min(10,elapsed/1000)).toFixed(1)} / 10.0 s`
    if($('.forest-time').textContent!==timeLabel)$('.forest-time').textContent=timeLabel
    $('.forest-time-track i').style.width=`${Math.min(100,elapsed/100)}%`
    $('.akashic-meter').setAttribute('aria-valuenow',String(Math.round(progress*100)))
    const hint=complete?'':cameraState==='requesting'?'카메라 권한을 확인해 주세요':cameraState==='loading'?'손 인식을 준비하고 있어요':cameraState==='untracked'?'인식 재연결 또는 화면 키보드로 이어가세요':moving?tree?'손을 움직이는 만큼 트리가 자라요':'양손 타이핑 감지 · 3초부터 트리가 자라요':stream?hands.length<2?'양손이 함께 보이도록 들어주세요':'손가락을 피아노 치듯 움직여주세요':'카메라를 켜거나 키보드로 타이핑해 보세요'
    if($('.forest-input-hint').textContent!==hint)$('.forest-input-hint').textContent=hint
    operator.render({video,live:!!stream,hands:now-handsSeen<350?hands:[],face:now-faceSeen<800?face:null,flashes:manual?manualFlashes:typing.flashes,time:now,typing:moving})
    renderer.render({time:now,elapsed:tree?now-rotationStart:0,progress,tree,reduced:reduced.matches})
  }
  terminal.update(null,false,reduced.matches,0)
  document.addEventListener('visibilitychange',()=>{if(document.hidden){stopCamera();greeting.pause();cancelAnimationFrame(animation);animation=0}else if(active&&!animation){lastTick=0;animation=requestAnimationFrame(render)}})
  return{setActive(value:boolean){active=value;if(!value){stopCamera();greeting.pause();cancelAnimationFrame(animation);animation=0}else if(!animation){resize();lastTick=0;animation=requestAnimationFrame(render)}}}
}
