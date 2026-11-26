import { nearestStation, STATIONS } from './salon-world'
import type { SalonSnapshot } from './salon-world'
import type { createSalonScene } from './salon-scene'
import cards from './assets/tarot-cards.json'
import meanings from './assets/tarot-meanings.json'
import { characters } from './characters'
import { CHARACTER_INK_COLORS } from './salon-colors'
import { createConstellationDrawing } from './constellation-drawing'
import { publicAsset } from './public-asset'

const pages = import.meta.env.MODE === 'pages'
const localServerNote = '친구와 함께 입장하려면 워크숍을 로컬 서버에서 열어 주세요.'
const icons = {
  star: '<path d="m12 3 2.6 6.4L21 12l-6.4 2.6L12 21l-2.6-6.4L3 12l6.4-2.6L12 3Z"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  share: '<path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7"/>',
  leave: '<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
  stand: '<path d="M8 21v-7l4-4 5 3m-5-3V6m-3 7 7 8m-7-13-5 5"/><circle cx="12" cy="3" r="1.4"/>',
}
const icon = (name: keyof typeof icons) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const emptyState = (): SalonSnapshot => ({ now: Date.now(), players: [] })
export function createTarotRoomExample(container: HTMLElement) {
  container.innerHTML = `<div class="salon-page">
    <div class="salon-stage"><canvas class="salon-canvas" tabindex="0" aria-label="타로상담소 3D 공간. 방향키로 걸어가고 빛나는 자리에서 스페이스를 누르세요."></canvas><div class="salon-labels" aria-hidden="true"></div></div>
    <header class="salon-heading"><h1>타로상담소</h1></header>
    <div class="salon-presence"><i></i><span>입장을 기다리는 중</span><small class="salon-me"></small></div>
    <div class="salon-entry experience-start">
      <form class="salon-entry-card start-content"><h2>타로상담소</h2><p class="start-description">닉네임을 입력해 같은 공간에 입장하세요.</p><label for="salon-nickname">닉네임</label><input id="salon-nickname" name="nickname" maxlength="12" placeholder="나의 별명, 1–12자" autocomplete="off" required aria-describedby="salon-entry-note"><button type="submit" class="salon-enter start-primary" disabled>공간을 준비하고 있어요…</button><small id="salon-entry-note" role="status"></small></form>
    </div>
    <div class="salon-context" role="status" aria-live="polite">닉네임을 입력하고 들어와 주세요</div>
    <div class="salon-activity" hidden></div>
    <div class="salon-joystick" hidden aria-label="이동 조이스틱"><span class="salon-joy-arrows" aria-hidden="true">✧</span><button type="button" class="salon-joy-handle" aria-label="누른 채 움직여 캐릭터 이동"></button></div>
    <div class="salon-controls">
      <div class="salon-actions"><button type="button" class="salon-action" disabled>${icon('star')}<span>가까이 다가가세요<small>SPACE</small></span></button><button type="button" class="salon-stand" hidden aria-label="자리에서 일어나기" title="일어나기">${icon('stand')}</button></div>
      <button type="button" class="salon-map" aria-pressed="false" aria-label="가까이 보기와 전체 지도 전환" title="시점 전환">${icon('map')}</button>
      <button type="button" class="salon-follow-view" aria-pressed="false" aria-label="뒤에서 따라가기 시점으로 전환" title="따라가기 시점" disabled>${icon('eye')}</button>
      <button type="button" class="salon-invite" aria-label="같은 네트워크의 친구 초대" title="친구 초대">${icon('share')}</button>
      <button type="button" class="salon-leave" aria-label="상담소에서 나가기" title="나가기" disabled>${icon('leave')}</button>
    </div>
    <div class="salon-toast" role="status" hidden></div>
    <dialog class="salon-result" aria-labelledby="salon-result-title"><button type="button" class="salon-result-close" aria-label="결과 닫기">×</button><div class="salon-result-body"></div><button type="button" class="salon-result-done">마음에 담아두기</button></dialog>
    <dialog class="salon-share" aria-labelledby="salon-share-title"><button type="button" class="salon-share-close" aria-label="초대 창 닫기">×</button><h2 id="salon-share-title">친구를 초대해요</h2><p>같은 와이파이에서 이 주소로 들어오세요.</p><input readonly aria-label="상담소 초대 링크"><button type="button" class="salon-copy">주소 복사</button><small role="status"></small></dialog>
  </div>`
  const $ = <T extends HTMLElement>(selector: string) => container.querySelector<T>(selector)!
  const page = $('.salon-page'), canvas = $<HTMLCanvasElement>('.salon-canvas'), entry = $('.salon-entry'), form = $<HTMLFormElement>('.salon-entry-card')
  const nickname = $<HTMLInputElement>('#salon-nickname'), enter = $<HTMLButtonElement>('.salon-enter'), action = $<HTMLButtonElement>('.salon-action')
  const invite = $<HTMLButtonElement>('.salon-invite')
  if (pages) {
    $('.salon-entry-card .start-description').hidden = true
    $('label[for="salon-nickname"]').hidden = nickname.hidden = enter.hidden = true
    nickname.disabled = invite.disabled = true
    $('#salon-entry-note').textContent = localServerNote
  }
  const result = $<HTMLDialogElement>('.salon-result'), share = $<HTMLDialogElement>('.salon-share'), tutorial = document.querySelector<HTMLDialogElement>('#experience-tutorial')!
  const joystick = $('.salon-joystick'), joyHandle = $('.salon-joy-handle')
  const drawing = createConstellationDrawing(page, send, () => canvas.focus({ preventScroll: true }))
  let scene: ReturnType<typeof createSalonScene> | undefined, sceneLoading = false, active = false, socket: WebSocket | null = null, selfId = '', state = emptyState()
  let frame = 0, last = 0, lastPaint = 0, inputTimer = 0, joinTimer = 0, toastTimer = 0, popupFrame = 0, clockOffset = 0, overview = false, followView = false, contextLost = false
  let currentContext = '', currentAction = '', activityKey = '', connectionAttempt = 0, lastInput = '', ownNickname = ''
  const keys = new Set<string>(), joy = { x: 0, z: 0 }, arrowKeys = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'])
  let joyPointer: number | null = null
  let lookPointer: number | null = null, lookX = 0, lookY = 0
  const myself = () => state.players.find(p => p.id === selfId)
  const blocked = () => !active || document.hidden || contextLost || result.open || share.open || drawing.dialog.open || tutorial.open || !selfId
  function send(message: object) { if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message)) }
  function toast(message: string) { $('.salon-toast').textContent = message; $('.salon-toast').hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { $('.salon-toast').hidden = true }, 3500) }
  function sendInput(force = false) {
    let x = 0, z = 0
    if (!blocked()) {
      const sx = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a')) + joy.x
      const sz = Number(keys.has('ArrowDown') || keys.has('s')) - Number(keys.has('ArrowUp') || keys.has('w')) + joy.z
      // A held gesture keeps its course while the camera turns behind the avatar.
      const direction = scene!.movementVector(sx, sz); x = direction.x; z = direction.z
      const length = Math.max(1, Math.hypot(x, z)); x = Math.round(x / length * 1000) / 1000; z = Math.round(z / length * 1000) / 1000
    } else scene?.endMovement()
    const signature = `${x},${z}`
    if (force || signature !== lastInput || x || z) { send({ type: 'move', x, z }); lastInput = signature }
  }
  function stopLook() {
    const pointer = lookPointer; lookPointer = null
    if (pointer !== null) { scene?.endLook(); if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer) }
    page.classList.remove('is-looking')
  }
  function stopJoystick() {
    const pointer = joyPointer; joyPointer = null; joy.x = joy.z = 0
    if (pointer !== null && joystick.hasPointerCapture(pointer)) joystick.releasePointerCapture(pointer)
    joyHandle.style.transform = 'translate(-50%,-50%)'; joystick.classList.remove('is-held')
    if (!keys.size) scene?.endMovement()
  }
  function stopInput() { keys.clear(); stopJoystick(); scene?.endMovement(); stopLook(); sendInput(true) }
  function setFollowView(value: boolean) {
    stopInput(); followView = value; scene?.setFollowView(value); page.dataset.followView = String(value)
    const button = $('.salon-follow-view'); button.setAttribute('aria-pressed', String(value)); button.setAttribute('aria-label', value ? '기본 시점으로 돌아가기' : '뒤에서 따라가기 시점으로 전환'); button.title = value ? '기본 시점으로 돌아가기' : '따라가기 시점'
    updateUI()
  }
  function doAction() { if (blocked() || action.disabled) return; stopInput(); send({ type: 'act' }); canvas.focus({ preventScroll: true }) }
  function updateUI() {
    const me = myself(), joined = !!me
    entry.hidden = joined; page.dataset.joined = String(joined)
    $('.salon-presence').classList.toggle('is-online', joined)
    $('.salon-presence>span').textContent = joined ? `${state.players.length}명 ${followView ? '접속' : '함께하는 중'}` : '입장을 기다리는 중'
    $('.salon-me').textContent = me ? `${me.nickname} · 나` : ''
    $<HTMLButtonElement>('.salon-leave').disabled = !joined
    $<HTMLButtonElement>('.salon-follow-view').disabled = !joined
    joystick.hidden = !joined
    const seat = me?.seat ? STATIONS.find(s => s.id === me.seat) : undefined, near = me && !seat ? nearestStation(me.x, me.z) : undefined
    $<HTMLButtonElement>('.salon-stand').hidden = !seat || seat.kind === 'meditation'
    let label = '가까이 다가가세요', context = joined ? (matchMedia('(pointer:coarse)').matches ? '조이스틱으로 이동하고, 가까이서 행동 버튼' : '방향키로 산책하고, 빛나는 자리에서 SPACE') : '닉네임을 입력하고 들어와 주세요', disabled = !me
    if (joined && followView) context = '바라보는 방향으로 시점이 천천히 따라가요 · 드래그로 둘러보기'
    if (seat?.kind === 'tarot') { label = '카드 뽑기'; context = '선생님 앞에 앉았어요. 오늘의 한 장을 뽑아봐요.' }
    else if (seat?.kind === 'meditation') { label = '명상 마치기'; context = '선생님과 함께 천천히 숨을 쉬어요.' }
    else if (seat?.kind === 'stars') {
      label = '별자리 그리기'; context = '혼자 바로 시작해요. 내 별자리를 골라 순서대로 이어요.'
    } else if (near) {
      const occupied = state.players.some(p => p.seat === near.id && p.id !== selfId)
      label = occupied ? '사용 중인 자리' : near.kind === 'crystal' ? '수정구슬 보기' : near.kind === 'tarot' ? '의자에 앉기' : near.kind === 'meditation' ? '명상하기' : '별자리 그리기'
      context = occupied ? '다른 빈자리 가까이 다가가 보세요.' : near.kind === 'crystal' ? '구슬을 둘러싼 빛의 고리에서 오늘의 친구를 만나요.' : 'SPACE 또는 아래 버튼으로 함께해요.'
      disabled = occupied
    } else disabled = true
    action.disabled = disabled || !joined
    if (label !== currentAction) { action.querySelector('span')!.replaceChildren(document.createTextNode(label), Object.assign(document.createElement('small'), { textContent: 'SPACE' })); currentAction = label }
    if (context !== currentContext) { $('.salon-context').textContent = context; currentContext = context }
    const activity = $('.salon-activity'), nextKey = seat?.kind === 'meditation' ? 'meditation' : ''
    activity.hidden = !nextKey
    if (nextKey !== activityKey) {
      activityKey = nextKey; activity.dataset.kind = nextKey
      if (nextKey === 'meditation') activity.innerHTML = '<div class="salon-breath"><i></i><span></span></div><p>들이마셔요</p><small></small>'
      else activity.replaceChildren()
    }
    if (drawing.dialog.open && seat?.kind !== 'stars') drawing.close()
  }
  function updateActivity(time: number) {
    const me = myself(); if (!me) return
    if (activityKey === 'meditation') {
      const fraction = (time % 8000) / 8000, breathe = (1 - Math.cos(fraction * Math.PI * 2)) / 2
      $('.salon-breath i').style.transform = `scale(${.65 + breathe * .35})`
      $('.salon-activity p').textContent = fraction < .5 ? '천천히 들이마셔요' : '편안하게 내쉬어요'
      $('.salon-activity small').textContent = `${state.players.filter(p => p.pose === 'meditate').length} / 8명 · ${Math.floor((time - me.since) / 1000)}초의 쉼`
    }
  }
  function tick(now: number) {
    frame = 0
    if (!active || document.hidden || contextLost || !scene) { last = 0; return }
    const targetMs = matchMedia('(pointer:coarse)').matches ? 1000 / 30 : 1000 / 60
    if (now - lastPaint >= targetMs - 1) {
      const dt = last ? Math.min(.07, (now - last) / 1000) : 1 / 60; last = now; lastPaint = now
      scene.render(dt, Date.now() + clockOffset); updateActivity(Date.now() + clockOffset)
    }
    frame = requestAnimationFrame(tick)
  }
  function start() { if (active && scene && !frame && !document.hidden && !contextLost) { last = 0; frame = requestAnimationFrame(tick) } }
  async function loadScene() {
    if (scene || sceneLoading) return
    sceneLoading = true
    try {
      const module = await import('./salon-scene'); scene = module.createSalonScene(canvas, $('.salon-labels'))
      scene.resize(); scene.setState(state, selfId); enter.disabled = pages; enter.textContent = '상담소 들어가기'; start()
    } catch (error) { console.error('Salon scene failed', error); if (!pages) $('#salon-entry-note').textContent = '3D 화면을 불러오지 못했어요. 브라우저를 새로고침해 주세요.' }
    finally { sceneLoading = false }
  }
  function leave(message = '입장할 때마다 새로운 옷의 캐릭터를 만나요.') {
    connectionAttempt++; stopInput(); clearInterval(inputTimer); clearTimeout(joinTimer)
    const old = socket; socket = null; old?.close(1000, 'Leaving room')
    selfId = ''; state = emptyState(); scene?.setState(state, selfId); result.close(); share.close(); drawing.close(); setFollowView(false); cancelAnimationFrame(popupFrame)
    enter.disabled = pages || !scene; enter.textContent = '상담소 들어가기'; $('#salon-entry-note').textContent = pages ? localServerNote : message; updateUI()
  }
  function join() {
    const name = nickname.value.trim(); if (pages || !name || !scene) return
    leave(); const attempt = ++connectionAttempt; ownNickname = name
    enter.disabled = true; enter.textContent = '문을 여는 중…'; $('#salon-entry-note').textContent = '친구들이 있는 공간에 연결하고 있어요.'
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/salon-socket`); socket = ws
    joinTimer = window.setTimeout(() => { if (attempt === connectionAttempt && !selfId) leave('연결이 늦어지고 있어요. 서버가 켜져 있는지 확인하고 다시 입장해 주세요.') }, 10000)
    ws.addEventListener('open', () => { if (attempt === connectionAttempt) send({ type: 'join', nickname: name }) })
    ws.addEventListener('message', event => {
      if (attempt !== connectionAttempt) return
      let message
      try { message = JSON.parse(event.data) } catch { return }
      if (message.type === 'welcome' || message.type === 'state') {
        if (message.type === 'welcome') {
          // Never run the current drawing UI against the retired four-player server.
          if (message.protocol !== 2) { leave('상담소가 업데이트되고 있어요. 새로고침한 뒤 다시 입장해 주세요.'); return }
          page.dataset.salonBuild = message.build
          selfId = message.id; clearTimeout(joinTimer); inputTimer = window.setInterval(() => sendInput(), 100)
          canvas.focus({ preventScroll: true }); toast(`${ownNickname}님, 달빛 아래 오신 걸 환영해요.`)
        }
        clockOffset = message.now - Date.now(); state = { now: message.now, players: message.players }
        scene?.setState(state, selfId); updateUI()
      } else if (message.type === 'notice') toast(message.message)
      else if (message.type === 'result') showResult(message.kind, message.value)
      else if (message.type === 'constellation-open') { stopInput(); drawing.open(message.value, message.step) }
      else if (message.type === 'constellation-progress') drawing.progress(message.value, message.step, message.complete === true)
      else if (message.type === 'error') leave(message.message)
    })
    ws.addEventListener('close', () => { if (attempt === connectionAttempt) leave('연결이 끊겼어요. 닉네임을 확인하고 다시 입장해 주세요.') })
    ws.addEventListener('error', () => { if (attempt === connectionAttempt) leave('상담소 서버에 연결할 수 없어요. 실행 중인 웹사이트 주소를 확인해 주세요.') })
  }
  form.addEventListener('submit', event => { event.preventDefault(); join() })
  action.addEventListener('click', doAction)
  $('.salon-stand').addEventListener('click', () => { stopInput(); send({ type: 'stand' }); canvas.focus({ preventScroll: true }) })
  $('.salon-leave').addEventListener('click', () => leave('잠시 쉬어가도 좋아요. 다시 만나고 싶을 때 들어오세요.'))
  $('.salon-map').addEventListener('click', () => { if (followView) setFollowView(false); overview = !overview; scene?.setOverview(overview); $('.salon-map').setAttribute('aria-pressed', String(overview)); canvas.focus({ preventScroll: true }) })
  $('.salon-follow-view').addEventListener('click', () => { if (!selfId) return; setFollowView(!followView); canvas.focus({ preventScroll: true }); if (followView) toast('바라보는 방향으로 카메라가 부드럽게 따라가요.') })
  window.addEventListener('keydown', event => {
    if (blocked() || event.metaKey || event.ctrlKey || event.altKey) return
    const target = event.target as HTMLElement
    if (target.matches('input,textarea,select,[contenteditable=true],a[href]')) return
    if (arrowKeys.has(event.key)) { event.preventDefault(); keys.add(event.key); sendInput() }
    else if (event.code === 'Space' && !target.closest('button')) { event.preventDefault(); if (!event.repeat) doAction() }
  })
  window.addEventListener('keyup', event => {
    if (!keys.delete(event.key)) return
    if (!keys.size && !joy.x && !joy.z) scene?.endMovement()
    sendInput()
  })
  window.addEventListener('blur', stopInput)
  window.addEventListener('offline', () => { if (selfId) leave('네트워크 연결이 끊겼어요. 다시 연결되면 입장해주세요.') })
  canvas.addEventListener('pointerdown', event => {
    if (selfId) canvas.focus({ preventScroll: true })
    if (!followView || blocked() || lookPointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault(); lookPointer = event.pointerId; lookX = event.clientX; lookY = event.clientY
    scene?.beginLook()
    canvas.setPointerCapture(event.pointerId); page.classList.add('is-looking')
  })
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== lookPointer) return
    if (blocked() || !followView) { stopLook(); return }
    event.preventDefault(); scene?.lookAround(event.clientX - lookX, event.clientY - lookY); lookX = event.clientX; lookY = event.clientY; sendInput()
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, event => {
    if ((event as PointerEvent).pointerId === lookPointer) stopLook()
  })
  const moveJoystick = (event: PointerEvent) => {
    if (joyPointer !== event.pointerId) return
    const rect = joystick.getBoundingClientRect(), dx = event.clientX - rect.x - rect.width / 2, dy = event.clientY - rect.y - rect.height / 2, distance = Math.hypot(dx, dy), limit = rect.width * .32
    const deadzone = joy.x || joy.z ? 6 : 9
    const scale = distance > limit ? limit / distance : 1; joy.x = dx * scale / limit; joy.z = dy * scale / limit
    if (distance < deadzone) joy.x = joy.z = 0
    joyHandle.style.transform = `translate(calc(-50% + ${dx * scale}px),calc(-50% + ${dy * scale}px))`; sendInput()
  }
  joystick.addEventListener('pointerdown', event => { if (blocked() || joyPointer !== null) return; event.preventDefault(); joyPointer = event.pointerId; joystick.setPointerCapture(event.pointerId); joystick.classList.add('is-held'); moveJoystick(event) })
  joystick.addEventListener('pointermove', moveJoystick)
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) joystick.addEventListener(name, event => {
    if ((event as PointerEvent).pointerId !== joyPointer) return
    stopJoystick(); sendInput(true)
  })
  document.addEventListener('visibilitychange', () => { stopInput(); if (document.hidden) { cancelAnimationFrame(frame); frame = 0 } else start() })
  for (const dialog of [tutorial, result, share, drawing.dialog]) new MutationObserver(() => { if (dialog.open) stopInput() }).observe(dialog, { attributes: true, attributeFilter: ['open'] })
  new ResizeObserver(() => { if (active) scene?.resize() }).observe($('.salon-stage'))
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); contextLost = true; stopInput(); cancelAnimationFrame(frame); frame = 0; toast('3D 화면을 복구하고 있어요…') })
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false; scene?.resize(); start() })

  function showResult(kind: 'tarot' | 'crystal', value: number) {
    stopInput(); cancelAnimationFrame(popupFrame)
    const body = $('.salon-result-body'); body.replaceChildren(); result.dataset.kind = kind
    const heading = document.createElement('h2'); heading.id = 'salon-result-title'
    body.append(heading)
    if (kind === 'tarot') {
      const card = cards.find(c => c.id === value); if (!card) return
      heading.textContent = '오늘, 나에게 온 한 장'
      const flip = document.createElement('div'); flip.className = 'salon-tarot-flip'
      const back = new Image(); back.src = publicAsset('tarot/back.webp'); back.alt = '타로 카드 뒷면'; back.className = 'salon-tarot-back'
      const front = new Image(); front.src = publicAsset(card.image); front.alt = card.name; front.className = 'salon-tarot-front'
      flip.append(back, front); body.append(flip)
      const title = document.createElement('strong'); title.textContent = card.name; const meaning = document.createElement('p'); meaning.textContent = meanings.find(m => m.id === value)?.meaning ?? ''
      body.append(title, meaning); requestAnimationFrame(() => requestAnimationFrame(() => flip.classList.add('is-revealed')))
    } else if (kind === 'crystal') {
      const character = characters[value]; if (!character) return
      heading.textContent = '나만의 치이카와 캐릭터는 누구일까요?'
      const art = document.createElement('canvas'); art.width = art.height = 500; art.className = 'salon-soulmate'; art.setAttribute('role', 'img'); art.setAttribute('aria-label', character.name); body.append(art)
      const title = document.createElement('strong'); title.textContent = character.name; const text = document.createElement('p'); text.textContent = '수정구슬이 찾아준 오늘의 작은 친구예요.'; body.append(title, text)
      const ctx = art.getContext('2d')!, startAt = performance.now(), ink = CHARACTER_INK_COLORS[value]!
      const draw = (now: number) => {
        const t = Math.min(1, (now - startAt) / 1800), scale = .35 + .65 * (1 - (1 - t) ** 3)
        ctx.clearRect(0, 0, 500, 500); ctx.fillStyle = ink
        for (const point of character.points) { ctx.beginPath(); ctx.arc(250 + point.x * 195 * scale, 250 + point.y * 195 * scale, 2.1 + point.weight * .6, 0, Math.PI * 2); ctx.fill() }
        for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = 85 + t * 160; ctx.globalAlpha = (1 - t) * .8; ctx.fillStyle = '#e9c47c'; ctx.fillRect(250 + Math.cos(a) * r, 250 + Math.sin(a) * r, 3, 3) }
        ctx.globalAlpha = 1
        if (t < 1 && result.open) popupFrame = requestAnimationFrame(draw)
      }
      popupFrame = requestAnimationFrame(draw)
    }
    if (!result.open) result.showModal()
  }
  const closeResult = () => { result.close(); cancelAnimationFrame(popupFrame); canvas.focus({ preventScroll: true }) }
  $('.salon-result-close').addEventListener('click', closeResult); $('.salon-result-done').addEventListener('click', closeResult)
  result.addEventListener('close', () => { cancelAnimationFrame(popupFrame); canvas.focus({ preventScroll: true }) })
  invite.addEventListener('click', async () => {
    stopInput(); const input = $<HTMLInputElement>('.salon-share input'); input.value = new URL('#tarot-room', location.href).href; $('.salon-share small').textContent = ''
    share.showModal()
    if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
      try { const response = await fetch('/api/salon-info'); const info = await response.json(); if (info.urls?.length) input.value = info.urls[0] } catch { $('.salon-share small').textContent = '서버의 네트워크 주소를 확인해주세요.' }
    }
  })
  $('.salon-share-close').addEventListener('click', () => share.close())
  $('.salon-copy').addEventListener('click', async () => {
    const input = $<HTMLInputElement>('.salon-share input'); input.focus(); input.select()
    try { if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(input.value); else if (!document.execCommand('copy')) throw new Error('copy'); $('.salon-share small').textContent = '초대 링크를 복사했어요.' }
    catch { $('.salon-share small').textContent = '선택된 주소를 길게 누르거나 복사해 주세요.' }
  })
  for (const dialog of [result, share]) dialog.addEventListener('click', event => { if (event.target !== dialog) return; const r = dialog.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close() })
  return { setActive(value: boolean) {
    active = value
    if (value) { void loadScene(); scene?.resize(); start() }
    else { leave(); cancelAnimationFrame(frame); frame = 0; last = 0 }
  } }
}
