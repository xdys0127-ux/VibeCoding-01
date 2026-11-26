import { getEnglishKeys, getTypingEdit, getTypingPrompts, getTypingUnits, type TypingMode } from './typing-words'
import { createDogSprites, type DogPose } from './typing-dog-sprites'

const INK = '#102a25'
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
type Letter = { glyph: string; x: number; y: number; vx: number; vy: number; angle: number; spin: number; size: number; width: number; height: number }

/** Rotated letter rectangle against the dog's body, using all four SAT axes. */
export function letterHitsDog(letter: Pick<Letter, 'x'|'y'|'angle'|'size'> & Partial<Pick<Letter, 'width'|'height'>>, dogX: number, dogY: number, halfWidth: number, halfHeight: number) {
  const c = Math.cos(letter.angle), s = Math.sin(letter.angle)
  const a = letter.width === undefined ? letter.size * .34 : letter.width / 2
  const b = letter.height === undefined ? letter.size * .43 : letter.height / 2
  const dx = letter.x - dogX, dy = letter.y - dogY
  return Math.abs(dx) <= halfWidth + Math.abs(c)*a + Math.abs(s)*b &&
    Math.abs(dy) <= halfHeight + Math.abs(s)*a + Math.abs(c)*b &&
    Math.abs(dx*c + dy*s) <= a + halfWidth*Math.abs(c) + halfHeight*Math.abs(s) &&
    Math.abs(-dx*s + dy*c) <= b + halfWidth*Math.abs(s) + halfHeight*Math.abs(c)
}

export function createTypingDogExample(root: HTMLElement) {
  root.innerHTML = `<main class="typing-page" data-state="ready" aria-label="단어를 완성하면 떨어지는 강아지 피하기 게임">
    <canvas class="typing-canvas" aria-label="중앙의 단어를 입력하면 떨어지고, 강아지가 자동으로 피합니다."></canvas>
    <div class="typing-score"><span><span class="typing-dodged-title">피한 단어</span> <strong class="typing-dodged">000</strong></span><span><span class="typing-total-title">완성</span> <strong class="typing-total">000</strong></span></div>
    <div class="typing-prompt"><span class="typing-language"></span><h2 class="typing-word" aria-label="입력할 단어"></h2><div class="typing-jamo" aria-hidden="true"></div><label for="typing-word-input">보이는 단어를 입력하세요</label><span class="typing-announcement" aria-live="polite" aria-atomic="true"></span></div>
    <section class="typing-result" hidden aria-labelledby="typing-result-title"><span class="typing-result-icon" aria-hidden="true">!</span><h2 id="typing-result-title">앗, 잡혔어요!</h2><p class="typing-result-text" role="status"></p><button class="typing-restart" type="button">다시 시작 ↗</button></section>
    <div class="typing-toolbar"><select class="typing-mode" aria-label="타이핑 모드"><option value="mixed">혼합 단어</option><option value="english">영문 단어</option><option value="korean">한글 단어</option><option value="sentence">한글 문장</option><option value="free">자유 모드</option></select><button class="typing-keyboard" type="button" aria-label="입력 키보드 열기">⌨ <span>키보드 열기</span></button><input id="typing-word-input" class="typing-input" type="text" inputmode="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" aria-label="중앙에 표시된 단어 입력" placeholder="단어 입력" maxlength="24"></div>
  </main>`
  const page = root.querySelector<HTMLElement>('.typing-page')!
  const canvas = root.querySelector<HTMLCanvasElement>('.typing-canvas')!
  const ctx = canvas.getContext('2d', { alpha: false })!
  const input = root.querySelector<HTMLInputElement>('.typing-input')!
  const modeSelect = root.querySelector<HTMLSelectElement>('.typing-mode')!
  const result = root.querySelector<HTMLElement>('.typing-result')!
  const restart = root.querySelector<HTMLButtonElement>('.typing-restart')!
  const totalLabel = root.querySelector<HTMLElement>('.typing-total')!
  const dodgedLabel = root.querySelector<HTMLElement>('.typing-dodged')!
  const wordLabel = root.querySelector<HTMLElement>('.typing-word')!
  const jamoLabel = root.querySelector<HTMLElement>('.typing-jamo')!
  const sprites = createDogSprites()
  const glyphs = new Map<string, HTMLCanvasElement>()
  const letters: Letter[] = []
  let width=1, height=1, ground=1, dogX=0, target=0, dogScale=3
  let pixelRatio=1, dogVX=0, walkDistance=0, brakeUntil=0, reactionTarget=0, reactionUntil=0, lastIdleDraw=-1
  let state: 'ready'|'running'|'over' = 'ready'
  let active=true, animation=0, last=0, clock=0, plan=0, typed=0, dodged=0, facing=1, moving=false
  let lastInput = -10, pressure=0
  let currentWord = '', expectedUnits: string[] = []
  let mode: TypingMode = 'mixed', freeValue = ''
  let freeComposition: { before: string; after: string; letters: (Letter | null)[] } | null = null
  let composing=false, completing=false, ignoreCompositionEnd=false, ignoreCommit=false
  let englishDraft='', englishPhysical=false, physicalKeyDown=false, physicalValue='', suppressIME=false
  const speed = () => width < 600 ? 190 : 250
  const gravity = () => 380 + Math.min(12, pressure)*22
  const dogBody = () => ({ x: dogX, y: ground - 19*dogScale, hw: 12*dogScale, hh: 14*dogScale })
  const blocked = () => !active || document.hidden || !!document.querySelector('#experience-tutorial[open]')
  const englishWord = () => mode !== 'free' && /^[a-z]+$/i.test(currentWord)
  const enteredText = () => englishWord() ? englishPhysical ? englishDraft : getEnglishKeys(input.value) : input.value
  function glyph(text: string) {
    let cached = glyphs.get(text)
    if (!cached) {
      cached=document.createElement('canvas')
      const g=cached.getContext('2d')!
      g.font='48px "Mona12", monospace'
      cached.width=Math.ceil(g.measureText(text).width)+8; cached.height=64
      g.font='48px "Mona12", monospace'; g.textBaseline='alphabetic'
      g.fillStyle=INK; g.fillText(text,4,48)
      // Quantize the font to opaque pixels once, not on every animation frame.
      const pixels=g.getImageData(0,0,cached.width,cached.height)
      for(let i=3;i<pixels.data.length;i+=4) pixels.data[i]=pixels.data[i]!>96?255:0
      g.putImageData(pixels,0,0)
      if(glyphs.size>=256)glyphs.delete(glyphs.keys().next().value!)
      glyphs.set(text,cached)
    }
    return cached
  }
  function measureWord(letter: Letter) {
    const image=glyph(letter.glyph)
    letter.size=Math.min(letter.size, width*.6*48/image.width)
    letter.width=image.width*letter.size/48
    letter.height=image.height*letter.size/48
  }
  function updatePrompt() {
    if(mode==='free'){input.setAttribute('aria-invalid','false');page.dataset.invalid='false';return false}
    const entered=getTypingUnits(enteredText())
    let matched=0
    while(matched<entered.length && entered[matched]===expectedUnits[matched])matched++
    const valid=matched===entered.length
    input.setAttribute('aria-invalid',String(!valid))
    page.dataset.invalid=String(!valid)
    let offset=0
    wordLabel.replaceChildren(...[...currentWord].map(char=>{
      const span=document.createElement('span'),length=getTypingUnits(char).length
      span.textContent=char
      span.className=matched>=offset+length?'is-typed':matched>offset?'is-composing':''
      offset+=length
      return span
    }))
    jamoLabel.replaceChildren(...expectedUnits.map((unit,index)=>{
      const span=document.createElement('span');span.textContent=unit
      if(index<matched)span.className='is-typed'
      return span
    }))
    return valid && entered.length===expectedUnits.length
  }
  function nextWord() {
    const prompts=getTypingPrompts(mode), previous=prompts.indexOf(currentWord)
    let index=Math.floor(Math.random()*(prompts.length-(previous<0?0:1)))
    if(previous>=0 && index>=previous)index++
    currentWord=prompts[index]??''
    expectedUnits=getTypingUnits(currentWord)
    englishDraft='';englishPhysical=false
    input.value=''
    wordLabel.setAttribute('aria-label',currentWord)
    root.querySelector('.typing-language')!.textContent=mode==='free'?'FREE TYPING':mode==='sentence'?'한글 문장':/[가-힣]/.test(currentWord)?'한글':'ENGLISH'
    jamoLabel.hidden=mode==='sentence'||!/[가-힣]/.test(currentWord)
    root.querySelector('.typing-prompt label')!.textContent=mode==='free'?'마음대로 입력하면 글자 비가 내려요':mode==='sentence'?'띄어쓰기와 문장 부호까지 입력하세요':'보이는 단어를 입력하세요'
    root.querySelector('.typing-announcement')!.textContent=mode==='free'?'자유 모드. 원하는 글자를 입력하세요.':`다음 ${mode==='sentence'?'문장':'단어'}: ${currentWord}`
    updatePrompt()
    if(mode==='free'){wordLabel.textContent='마음대로, 톡톡';jamoLabel.replaceChildren()}
  }
  function resize() {
    const oldWidth=width, oldGround=ground
    const nextWidth=root.clientWidth
    const nextHeight=root.clientHeight
    if(!nextWidth || !nextHeight) return
    width=nextWidth; height=nextHeight
    // Pinch zoom changes the visual viewport, not the size of the game. Keep
    // the background/canvas full size and move only gameplay above a keyboard.
    const viewport=window.visualViewport
    const keyboard=window.matchMedia('(pointer: coarse)').matches && document.activeElement===input && viewport && Math.abs(viewport.scale-1)<.05
    const inset=keyboard?clamp(height-viewport.height-viewport.offsetTop,0,Math.max(0,height-160)):0
    const keyboardInset=inset>120?inset:0
    const visibleHeight=height-keyboardInset
    page.style.setProperty('--typing-keyboard-inset',`${keyboardInset}px`)
    page.style.setProperty('--typing-prompt-top',`${visibleHeight*.5}px`)
    page.style.setProperty('--typing-result-top',`${visibleHeight*.42}px`)
    page.dataset.keyboard=String(keyboardInset>0)
    dogScale=visibleHeight<280?1:width<600||visibleHeight<500?2:3
    ground=Math.max(110,visibleHeight-106)
    dogX=clamp(oldWidth>1?dogX*width/oldWidth:width/2,24*dogScale,width-24*dogScale)
    target=dogX
    letters.forEach(l=>{l.x*=width/oldWidth;if(oldGround>1)l.y=(l.y+100)*(ground+100)/(oldGround+100)-100})
    letters.forEach(measureWord)
    pixelRatio=Math.min(devicePixelRatio || 1,2)
    if(canvas.width!==Math.round(width*pixelRatio))canvas.width=Math.round(width*pixelRatio)
    if(canvas.height!==Math.round(height*pixelRatio))canvas.height=Math.round(height*pixelRatio)
    render()
  }
  function sync() {
    page.dataset.state=state
    totalLabel.textContent=String(typed).padStart(3,'0')
    dodgedLabel.textContent=String(dodged).padStart(3,'0')
    result.hidden=state!=='over'
  }
  function end(letter: Letter) {
    state='over'; moving=false;dogVX=0
    root.querySelector('.typing-result-text')!.textContent=`‘${letter.glyph}’에 콩! · ${dodged}개의 단어를 피했어요.`
    input.blur();sync();restart.focus({preventScroll:true})
  }
  function type(text: string, count=true): Letter | null {
    if(blocked() || state==='over' || !text.trim()) return null
    if(letters.length>=160){if(mode==='free')letters.shift();else return null}
    if(state==='ready')state='running'
    pressure=Math.max(0,pressure-Math.max(0,clock-lastInput)*3)+Math.max(1,getTypingUnits(text).length/3);lastInput=clock
    const size=width<600?24:36
    const letter: Letter={glyph:text,x:0,y:0,vx:(Math.random()-.5)*65,vy:15+Math.random()*35,angle:(Math.random()-.5)*.7,spin:(Math.random()<.5?-1:1)*(.5+Math.random()*2),size,width:0,height:0}
    measureWord(letter)
    const margin=Math.hypot(letter.width,letter.height)/2
    letter.x=clamp(Math.random()<.6?dogX+(Math.random()-.5)*Math.min(width*.75,500):Math.random()*width,margin,width-margin)
    letter.y=-margin-30-Math.random()*50
    letters.push(letter);if(count)typed++
    reactionTarget=clamp(dogX+(letter.x>=dogX?-1:1)*Math.min(120,width*.18),23*dogScale,width-23*dogScale)
    reactionUntil=clock+.8;plan=0
    sync();wake();return letter
  }
  function chooseTarget() {
    const body=dogBody(),margin=23*dogScale,runSpeed=speed(),g=gravity()
    let best=dogX, bestCost=Infinity
    const threats=letters.map(l=>{
      const distance=body.y-l.y
      const time=distance>0?(-l.vy+Math.sqrt(l.vy*l.vy+2*g*distance))/g:0
      const angle=l.angle+l.spin*time
      const radius=(Math.abs(Math.cos(angle))*l.width+Math.abs(Math.sin(angle))*l.height)/2
      return {x:clamp(l.x+l.vx*time,0,width),time,radius:radius+body.hw+7}
    }).filter(t=>t.time<1.6)
    // Evaluate reachable paths, so the dog doesn't run through a nearer letter
    // while trying to dodge a more distant one.
    const candidates=[dogX,target]
    for(let x=margin;x<=width-margin;x+=Math.max(12,width/65))candidates.push(x)
    for(const x of candidates) {
      const preferred=clock<reactionUntil?reactionTarget:dogX
      let cost=Math.abs(x-dogX)*.018 + Math.abs(x-target)*.003 + Math.abs(x-preferred)*.045
      for(const t of threats) {
        const reachable=dogX+clamp(x-dogX,-runSpeed*t.time,runSpeed*t.time)
        const overlap=t.radius-Math.abs(reachable-t.x)
        if(overlap>0)cost+=100*(overlap/t.radius)/(t.time+.18)
      }
      if(cost<bestCost){bestCost=cost;best=x}
    }
    target=clamp(best,margin,width-margin)
  }
  function render() {
    // Always repaint the entire backing store, regardless of previous draws,
    // browser zoom or a resize that happened between animation frames.
    ctx.setTransform(1,0,0,1,0,0)
    ctx.fillStyle='#87b96d';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.imageSmoothingEnabled=false
    // A quiet pixel field keeps the dog and falling type in the foreground.
    ctx.fillStyle='#7dab65';ctx.fillRect(0,ground+3,width,height-ground)
    ctx.fillStyle='#224c3230'
    for(let x=18;x<width;x+=79){ctx.fillRect(x,ground+23,3,3);ctx.fillRect(x+31,ground+48,2,2)}
    ctx.fillStyle='#234c39';ctx.fillRect(0,ground+3,width,2)
    for(const l of letters) {
      ctx.save();ctx.translate(l.x,l.y);ctx.rotate(l.angle)
      ctx.drawImage(glyph(l.glyph),-l.width/2,-l.height/2,l.width,l.height)
      ctx.restore()
    }
    const urgent=letters.reduce<Letter|undefined>((best,l)=>!best||l.y>best.y?l:best,undefined)
    if(!moving && urgent && Math.abs(urgent.x-dogX)>12)facing=urgent.x>dogX?1:-1
    const braking=moving && Math.sign(dogVX)!==Math.sign(target-dogX) && Math.abs(dogVX)>25
    const pose: DogPose=state==='over'?'hit':braking||clock<brakeUntil?'brake':moving?'run':urgent?'look':'idle'
    const frames=sprites[pose]
    const frame=pose==='run'?Math.floor(walkDistance/4)%frames.length:pose==='idle'?(clock%5.5>5.3?3:Math.floor(clock*3)%3):0
    if(page.dataset.dogPose!==pose)page.dataset.dogPose=pose
    ctx.fillStyle='#36583a35';ctx.fillRect(Math.round(dogX-17*dogScale),ground-2,34*dogScale,4)
    if(moving){ctx.fillStyle='#d3e6a67a';for(let i=0;i<3;i++){const drift=(walkDistance+i*7)%23;ctx.fillRect(Math.round(dogX-facing*(22*dogScale+drift)),ground-2-Math.floor(drift/7),3,2)}}
    ctx.save();ctx.translate(Math.round(dogX),Math.round(ground));ctx.scale(facing*dogScale,dogScale)
    ctx.drawImage(frames[frame]!,-24,-41);ctx.restore()
    if(state==='over'){
      ctx.fillStyle='#edf4b5'
      for(let i=0;i<3;i++){const x=Math.round(dogX+(i-1)*22),y=ground-42*dogScale-(i%2)*8;ctx.fillRect(x,y,6,2);ctx.fillRect(x+2,y-2,2,6)}
    }
  }
  function tick(now: number) {
    animation=0
    if(blocked())return
    const dt=Math.min((now-last)/1000 || 0,1/30);last=now;clock+=dt
    if(state==='running') {
      pressure=Math.max(0,pressure-dt*1.5)
      plan-=dt;if(plan<=0){chooseTarget();plan=.065}
      const desired=clamp((target-dogX)*9,-speed(),speed())
      dogVX+=clamp(desired-dogVX,-1100*dt,1100*dt)
      const delta=dogVX*dt
      const wasMoving=moving
      moving=Math.abs(dogVX)>9
      if(wasMoving&&!moving)brakeUntil=clock+.16
      if(moving)facing=delta>0?1:-1
      dogX=clamp(dogX+delta,23*dogScale,width-23*dogScale)
      walkDistance+=Math.abs(delta)/dogScale
      // Small fixed substeps prevent a fast letter skipping over the dog.
      const steps=Math.max(1,Math.ceil(dt*120)),step=dt/steps
      for(let s=0;s<steps&&state==='running';s++) {
        const body=dogBody()
        for(const l of letters) {
          l.vy+=gravity()*step;l.x+=l.vx*step;l.y+=l.vy*step;l.angle+=l.spin*step
          const extent=(Math.abs(Math.cos(l.angle))*l.width+Math.abs(Math.sin(l.angle))*l.height)/2
          if(l.x<extent){l.x=extent;l.vx=Math.abs(l.vx)}
          if(l.x>width-extent){l.x=width-extent;l.vx=-Math.abs(l.vx)}
          if(mode!=='free'&&letterHitsDog(l,body.x,body.y,body.hw,body.hh)){end(l);break}
        }
      }
      if(state==='running')for(let i=letters.length-1;i>=0;i--)if(letters[i]!.y-Math.hypot(letters[i]!.width,letters[i]!.height)/2>ground){letters.splice(i,1);dodged++;sync()}
    }else moving=false
    if(state!=='ready' || clock-lastIdleDraw>=.1){render();lastIdleDraw=clock}
    if(state!=='over')animation=requestAnimationFrame(tick)
  }
  function wake() {if(!blocked()&&!animation&&state!=='over'){last=performance.now();animation=requestAnimationFrame(tick)}}
  function reset() {
    letters.length=0;state='ready';typed=dodged=pressure=clock=plan=0;lastInput=-10;dogX=target=width/2;moving=false;facing=1
    composing=completing=ignoreCompositionEnd=ignoreCommit=false
    englishDraft='';englishPhysical=physicalKeyDown=suppressIME=false;physicalValue=''
    freeValue='';freeComposition=null
    dogVX=walkDistance=brakeUntil=reactionUntil=0;lastIdleDraw=-1
    nextWord();sync();render();wake()
    if(window.matchMedia('(pointer: coarse)').matches)root.querySelector<HTMLButtonElement>('.typing-keyboard')!.focus({preventScroll:true})
    else input.focus({preventScroll:true})
  }
  function focusInput() {
    if(!blocked() && state!=='over' && !window.matchMedia('(pointer: coarse)').matches && !document.activeElement?.matches('.examples-home-link:focus-visible'))input.focus({preventScroll:true})
  }
  function readInput(inComposition=false) {
    if(mode==='free'){readFreeInput(inComposition);return}
    if(completing || blocked() || state==='over' || !updatePrompt())return
    completing=true
    const finishIME=composing || inComposition
    if(finishIME){ignoreCompositionEnd=true;ignoreCommit=true;suppressIME=true}
    if(mode==='sentence')currentWord.split(' ').forEach((word,index)=>type(word,index===0))
    else type(currentWord)
    nextWord()
    if(finishIME) {
      // Finish the last live syllable now, without requiring Enter. Blurring and
      // immediately refocusing resets the native IME buffer for the next word.
      input.blur();composing=false;input.value='';updatePrompt()
      if(!blocked())input.focus({preventScroll:true})
    }
    completing=false
  }
  function readFreeInput(inComposition=false) {
    if(blocked()||state==='over')return
    if(freeComposition) {
      const draft=Array.from(input.value.slice(freeComposition.before.length, Math.max(freeComposition.before.length,input.value.length-freeComposition.after.length)))
      // Keep each composing syllable as one moving glyph, rather than raining
      // separate ㄱ, 가, 강 copies for the same keystrokes.
      draft.forEach((char,index)=>{
        const letter=freeComposition!.letters[index]
        if(letter&&letters.includes(letter)) {
          if(letter.glyph!==char){letter.glyph=char;measureWord(letter)}
        } else if(!letter)freeComposition!.letters[index]=type(char)
      })
      for(const letter of freeComposition.letters.slice(draft.length)) {
        const index=letter?letters.indexOf(letter):-1
        if(index>=0){letters.splice(index,1);typed=Math.max(0,typed-1)}
      }
      freeComposition.letters.length=draft.length
      if(!inComposition&&!composing)freeComposition=null
      sync()
    } else {
      const inserted=getTypingEdit(freeValue,input.value)
      // Only visible glyphs are retained; a large paste stays bounded just like
      // a long live session, while accepting every language and punctuation.
      Array.from(inserted).filter(char=>char.trim()).slice(-160).forEach(char=>type(char))
    }
    freeValue=input.value
    if(!inComposition&&!composing&&input.value.length>512){input.value=input.value.slice(-256);freeValue=input.value}
    updatePrompt()
  }
  window.addEventListener('keydown',event=>{
    if(blocked() || state==='over' || event.ctrlKey || event.metaKey || event.altKey)return
    suppressIME=false
    const el=event.target
    if(el instanceof HTMLElement && el!==input && el.closest('input,textarea,select,[contenteditable=true]'))return
    if(englishWord()) {
      const code=event.code.match(/^Key([A-Z])$/)?.[1]?.toLowerCase()
      const key=code ?? (/^[a-z]$/i.test(event.key)?event.key.toLowerCase():undefined)
      if(key || event.key==='Backspace' || event.key==='Delete') {
        event.preventDefault()
        const focused=document.activeElement===input
        let start=focused?(input.selectionStart??englishDraft.length):englishDraft.length
        let end=focused?(input.selectionEnd??start):start
        if(!englishPhysical && focused){
          start=getEnglishKeys(input.value.slice(0,start)).length
          end=getEnglishKeys(input.value.slice(0,end)).length
        }
        input.focus({preventScroll:true})
        // Hardware keys are independent of the OS input language. The native
        // input path below is reserved for soft keyboards and composing Hangul.
        if(!englishPhysical)englishDraft=getEnglishKeys(input.value)
        englishPhysical=true;physicalKeyDown=true
        input.value=englishDraft
        const from=event.key==='Backspace'&&start===end?Math.max(0,start-1):start
        const to=event.key==='Delete'&&start===end?Math.min(input.value.length,end+1):end
        input.setRangeText(key??'',Math.min(from,input.value.length),Math.min(to,input.value.length),'end')
        englishDraft=input.value;physicalValue=input.value
        readInput(event.isComposing||event.key==='Process')
        physicalValue=input.value
        return
      }
    }
    if(el===input)return
    if(event.key==='Process'){input.focus({preventScroll:true});return}
    if(event.isComposing)return
    if(/^[a-zㄱ-ㅎㅏ-ㅣ가-힣]$/i.test(event.key)||((mode==='free'||mode==='sentence')&&Array.from(event.key).length===1)){
      event.preventDefault();input.focus({preventScroll:true})
      input.setRangeText(event.key,input.selectionStart??input.value.length,input.selectionEnd??input.value.length,'end')
      readInput()
    }
  })
  window.addEventListener('keyup',()=>{physicalKeyDown=false})
  input.addEventListener('beforeinput',event=>{
    const type=(event as InputEvent).inputType
    if(mode!=='free'&&(['insertFromPaste','insertFromDrop'].includes(type)||physicalKeyDown))event.preventDefault()
  })
  input.addEventListener('paste',event=>{if(mode!=='free')event.preventDefault()})
  input.addEventListener('drop',event=>{if(mode!=='free')event.preventDefault()})
  input.addEventListener('input',event=>{
    const e=event as InputEvent
    if(completing)return
    if(mode==='free'){readFreeInput(e.isComposing||composing);return}
    if(suppressIME && (e.isComposing||e.inputType.includes('Composition'))){input.value='';updatePrompt();return}
    if(ignoreCommit && e.inputType==='insertFromComposition'){ignoreCommit=false;input.value='';updatePrompt();return}
    if(physicalKeyDown){input.value=physicalValue;updatePrompt();return}
    if(englishWord() && englishPhysical){
      if(e.inputType.startsWith('delete'))englishDraft=input.value
      else input.value=englishDraft
    }
    readInput(e.isComposing)
  })
  input.addEventListener('compositionstart',()=>{
    // A new IME session is fresh input, including soft keyboards which may not
    // send a hardware keydown after the previous prompt finished automatically.
    if(!completing){
      suppressIME=false
      composing=true;ignoreCompositionEnd=ignoreCommit=false
      if(mode==='free')freeComposition={before:input.value.slice(0,input.selectionStart??input.value.length),after:input.value.slice(input.selectionEnd??input.value.length),letters:[]}
    }
  })
  input.addEventListener('compositionend',()=>{
    composing=false
    if(mode==='free'){readFreeInput();return}
    if(suppressIME)return
    if(ignoreCompositionEnd){ignoreCompositionEnd=false;return}
    readInput()
  })
  page.addEventListener('pointerdown',event=>{if(!blocked() && state!=='over' && !(event.target as HTMLElement).closest('button,input,select'))input.focus({preventScroll:true})})
  root.querySelector('.typing-keyboard')!.addEventListener('click',()=>input.focus())
  restart.addEventListener('click',reset)
  modeSelect.addEventListener('change',()=>{
    input.blur()
    mode=modeSelect.value as TypingMode;page.dataset.mode=mode
    if(mode==='free')input.removeAttribute('maxlength')
    else input.maxLength=mode==='sentence'?120:24
    input.placeholder=mode==='free'?'자유롭게 입력':mode==='sentence'?'문장 입력':'단어 입력'
    input.setAttribute('aria-label',mode==='free'?'제한 없이 자유롭게 입력':mode==='sentence'?'중앙에 표시된 문장 입력':'중앙에 표시된 단어 입력')
    page.setAttribute('aria-label',mode==='free'?'입력한 글자가 비처럼 떨어지는 자유 타이핑':'글을 완성하면 떨어지는 강아지 피하기 게임')
    canvas.setAttribute('aria-label',mode==='free'?'입력한 글자가 떨어지고 강아지가 계속 피합니다.':'중앙의 글을 완성하면 떨어지고 강아지가 자동으로 피합니다.')
    root.querySelector('.typing-dodged-title')!.textContent=mode==='free'?'지나간 글자':'피한 단어'
    root.querySelector('.typing-total-title')!.textContent=mode==='free'?'떨어진 글자':'완성'
    reset()
  })
  const pause=()=>{cancelAnimationFrame(animation);animation=0}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else wake()})
  const tutorial=document.querySelector('#experience-tutorial')
  if(tutorial)new MutationObserver(()=>{if(blocked())pause();else{wake();focusInput()}}).observe(tutorial,{attributes:true,attributeFilter:['open']})
  new ResizeObserver(resize).observe(root)
  window.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('resize',resize)
  window.visualViewport?.addEventListener('scroll',resize)
  input.addEventListener('focus',resize)
  input.addEventListener('blur',()=>{physicalKeyDown=false;if(mode==='free'){freeComposition=null;freeValue=input.value;composing=false}resize()})
  page.dataset.mode=mode
  nextWord();resize();sync()
  void document.fonts.load('12px "Mona12"','한글 cloud').then(()=>{
    glyphs.clear();letters.forEach(measureWord);if(active)render()
  }).catch(()=>{})
  return {setActive(value: boolean){active=value;if(!value){pause();physicalKeyDown=false;input.blur()}else{resize();wake();focusInput()}}}
}
