import { createWaterHandDetector } from './water-hand-detector'
import { cloverAt, cloverTime, createCloverGame, layoutCloverField, type CloverPosition } from './clover-model'
import { createCloverGesture } from './clover-gesture'
import { createCloverRenderer } from './clover-renderer'

const icon = (path: string) => `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${path}</svg>`
const cameraIcon = icon('<rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" stroke-width="1.4"/><path d="m16 10 5-3v10l-5-3" stroke="currentColor" stroke-width="1.4"/>')
const resetIcon = icon('<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>')
const pauseIcon = icon('<path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>')
const cloverIcon = '<svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true"><path d="M20 19C1 19 5 1 14 5c4-8 14-2 6 14Zm1 1C21 1 39 5 35 14c8 4 2 14-14 6Zm-1 1c19 0 15 18 6 14-4 8-14 2-6-14Zm-1-1C19 39 1 35 5 26c-8-4-2-14 14-6Z"/></svg>'
const heartIcon = icon('<path d="M12 20S3 14.8 3 8.8C3 3.5 9 2.5 12 7c3-4.5 9-3.5 9 1.8C21 14.8 12 20 12 20Z" fill="currentColor"/>')

export function createCloverExample(root: HTMLElement) {
  root.innerHTML = `<main class="clover-page" data-phase="ready" data-camera="off" aria-label="네잎클로버 찾기">
    <header class="clover-heading">${cloverIcon}<div><h1>네잎클로버 찾기</h1></div></header>
    <div class="clover-hud">
      <div class="clover-hearts" role="img" aria-label="남은 하트 3개">${Array.from({length:3},()=>`<span>${heartIcon}</span>`).join('')}</div>
      <div class="clover-collection" aria-label="찾은 네잎클로버 0개, 총 4개"><span class="clover-collected">${Array.from({length:4},()=>`<i>${cloverIcon}</i>`).join('')}</span><strong class="clover-count">0 / 4</strong></div>
      <div class="clover-clock"><span>경과 시간</span><output class="clover-time" aria-label="경과 시간">00:00</output></div>
    </div>
    <div class="clover-field"><canvas class="clover-canvas" tabindex="0" role="application" aria-label="클로버 풀밭. 검지로 가리키고 엄지와 검지로 집거나 클릭하세요. 방향키로 선택하고 엔터로 뽑을 수도 있습니다."></canvas>
      <div class="clover-overlay experience-start"><section class="clover-card start-content" aria-labelledby="clover-card-title"><h2 id="clover-card-title">네잎클로버 찾기</h2><p class="clover-card-description start-description">네잎클로버 4개를 찾으세요. 3번 틀리면 끝나요.</p><div class="clover-card-actions start-actions"></div><p class="clover-card-note">검지로 찾고, 엄지와 검지로 집어서 뽑아요.</p></section></div>
    </div>
    <div class="clover-preview" hidden><video class="clover-video" autoplay muted playsinline aria-label="작은 카메라 미리보기"></video><span class="clover-camera-state">연결 중</span></div>
    <p class="clover-feedback" role="status" aria-live="polite"></p>
    <div class="clover-controls"><button type="button" class="clover-camera" aria-label="카메라 켜기" title="카메라 켜기" aria-pressed="false">${cameraIcon}</button><button type="button" class="clover-retry" aria-label="손 인식 재연결" title="손 인식 재연결" hidden>${resetIcon}</button><button type="button" class="clover-pause" aria-label="잠시 멈추기" title="잠시 멈추기">${pauseIcon}</button><button type="button" class="clover-reset" aria-label="새 풀밭으로 다시 시작" title="새 풀밭으로 다시 시작">${resetIcon}</button></div>
  </main>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const page = $('.clover-page'), field = $('.clover-field'), canvas = $<HTMLCanvasElement>('.clover-canvas'), video = $<HTMLVideoElement>('.clover-video')
  const renderer = createCloverRenderer(canvas), gesture = createCloverGesture(), reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let seed = crypto.getRandomValues(new Uint32Array(1))[0]!, game = createCloverGame(seed), positions: CloverPosition[] = [], width = 1, height = 1
  let active = false, animation = 0, lastTick = 0, lastPaint = -Infinity, target = -1, cursor: { x: number; y: number; pinched: boolean } | null = null, handSeen = -Infinity
  let cursorSource: 'hand' | 'pointer' = 'pointer'
  let stream: MediaStream | null = null, detector: ReturnType<typeof createWaterHandDetector> | null = null, generation = 0, cameraState = 'off', startWhenReady = false
  let noticeUntil = 0, pointerStart: { x: number; y: number } | null = null, overlayPhase = ''
  const blocked = () => !active || document.hidden || !!document.querySelector('#experience-tutorial[open]')
  function notice(message: string, duration = 2600) { $('.clover-feedback').textContent = message; noticeUntil = performance.now() + duration }
  function resetAim() { gesture.reset(); cursor = null; target = -1; handSeen = -Infinity }
  function layout() {
    const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return
    width = rect.width; height = rect.height; positions = layoutCloverField(game.plants, width, height); renderer.resize(width, height); resetAim()
  }
  function fresh(start = false) {
    seed = crypto.getRandomValues(new Uint32Array(1))[0]!
    game = createCloverGame(seed, Math.max(100, Math.min(380, Math.round(width * height / 2500))))
    renderer.clear(); layout(); resetAim(); lastTick = 0; startWhenReady = false; notice('', 0)
    page.dataset.seed = String(seed); page.dataset.count = String(game.plants.length)
    if (start) game.start()
    updateUI()
  }
  function start() { startWhenReady = false; game.start(); resetAim(); lastTick = 0; updateUI(); canvas.focus({ preventScroll: true }) }
  function updateUI() {
    page.dataset.phase = game.phase; page.dataset.found = String(game.found); page.dataset.hearts = String(game.hearts)
    $('.clover-count').textContent = `${game.found} / 4`
    $('.clover-collection').setAttribute('aria-label', `찾은 네잎클로버 ${game.found}개, 총 4개`)
    $('.clover-hearts').setAttribute('aria-label', `남은 하트 ${game.hearts}개`)
    root.querySelectorAll('.clover-hearts > span').forEach((el, i) => el.classList.toggle('is-empty', i >= game.hearts))
    root.querySelectorAll('.clover-collected > i').forEach((el, i) => el.classList.toggle('is-found', i < game.found))
    $('.clover-pause').setAttribute('aria-label', game.phase === 'paused' ? '계속 찾기' : '잠시 멈추기')
    $<HTMLButtonElement>('.clover-pause').disabled = !['playing', 'paused'].includes(game.phase)
    $('.clover-overlay').hidden = game.phase === 'playing'
    if (overlayPhase === game.phase) return
    overlayPhase = game.phase
    const title = $('#clover-card-title'), description = $('.clover-card-description'), actions = $('.clover-card-actions'), note = $('.clover-card-note')
    if (game.phase === 'ready') {
      title.textContent = '네잎클로버 찾기'; description.textContent = '네잎클로버 4개를 찾으세요. 3번 틀리면 끝나요.'
      note.textContent = '검지로 찾고, 엄지와 검지로 집어서 뽑아요.'
      actions.innerHTML = '<button type="button" class="clover-start-camera start-primary">카메라로 시작</button><button type="button" class="clover-start-pointer start-secondary">마우스·터치로 시작</button>'
      $('.clover-start-camera').addEventListener('click', () => { if (cameraState === 'live') start(); else { startWhenReady = true; if (!stream && cameraState !== 'requesting') void startCamera(); else if (stream && cameraState === 'untracked') connectHands(generation) } })
      $('.clover-start-pointer').addEventListener('click', start)
    } else if (game.phase === 'paused') {
      title.textContent = '일시정지'; description.textContent = '초시계가 멈췄어요. 계속 찾기를 누르면 이어집니다.'; note.textContent = `${game.found} / 4개 발견 · ${cloverTime(game.elapsed)}`
      actions.innerHTML = '<button type="button" class="clover-resume start-primary">계속 찾기</button>'; $('.clover-resume').addEventListener('click', start)
    } else if (game.phase === 'won' || game.phase === 'lost') {
      const seconds = Math.floor(game.elapsed / 1000), duration = `${Math.floor(seconds / 60)}분 ${seconds % 60}초`
      title.textContent = game.phase === 'won' ? '오늘의 행운이 찾아왔어요!' : '게임 종료'
      description.textContent = game.phase === 'won' ? `${duration} 만에 네 잎의 행운 4개를 모두 찾았어요.` : `하트 3개를 모두 사용했어요. ${duration} 동안 ${game.found}개의 행운을 찾았어요.`
      note.textContent = game.phase === 'won' ? '' : '세잎은 잠시 두고, 네 잎을 찬찬히 세어보세요.'
      actions.innerHTML = '<button type="button" class="clover-again start-primary">새 풀밭에서 다시 찾기</button>'; $('.clover-again').addEventListener('click', () => { fresh(true); canvas.focus() })
    }
  }
  function pick(id: number) {
    if (blocked()) return
    const result = game.pick(id); if (!result) return
    renderer.pluck(game.plants[id]!, positions[id]!, performance.now(), result === 'lucky'); target = -1
    notice(result === 'lucky' ? `네잎클로버 발견! ${game.found} / 4` : `세잎클로버예요. 남은 하트 ${game.hearts}개`)
    if (game.phase !== 'playing') { resetAim(); startWhenReady = false }
    updateUI()
  }
  function aim(x: number, y: number, pinched = false, source: 'hand' | 'pointer' = 'pointer') { cursorSource = source; cursor = { x, y, pinched }; target = cloverAt(game.plants, positions, x, y) }
  function cameraStatus(state: string) {
    cameraState = state; page.dataset.camera = state
    const on = !!stream || state === 'requesting', label = on ? '카메라 끄기' : '카메라 켜기'
    $('.clover-camera').setAttribute('aria-pressed', String(on)); $('.clover-camera').setAttribute('aria-label', label); $('.clover-camera').title = label
    $('.clover-preview').hidden = !stream; $('.clover-retry').hidden = state !== 'untracked'
    $('.clover-camera-state').textContent = state === 'live' ? '검지 → 집기' : state === 'untracked' ? '재연결 필요' : '인식 준비 중'
    const handButton = root.querySelector<HTMLButtonElement>('.clover-start-camera')
    if (handButton) { handButton.disabled = state === 'requesting' || state === 'loading'; handButton.textContent = handButton.disabled ? '카메라 준비 중…' : state === 'untracked' ? '손 인식 다시 연결' : '카메라로 시작' }
  }
  function stopCamera() {
    generation++; startWhenReady = false; detector?.close(); detector = null
    stream?.getTracks().forEach(track => track.stop()); stream = null; video.pause(); video.srcObject = null; resetAim(); cameraStatus('off')
  }
  function connectHands(token: number) {
    detector?.close(); resetAim(); cameraStatus('loading')
    detector = createWaterHandDetector({
      ready() { if (token !== generation || !stream) return; cameraStatus('live'); if (startWhenReady) start() },
      result(data) {
        if (token !== generation || !stream || blocked() || game.phase !== 'playing') { gesture.reset(); return }
        const now = performance.now(), state = gesture.update(data.landmarks, now, video.videoWidth / Math.max(1, video.videoHeight)); handSeen = now
        if (state.aim) aim(state.aim.x * width, state.aim.y * height, state.pinched, 'hand'); else if (cursorSource === 'hand') { cursor = null; target = -1 }
        if (state.pick) pick(cloverAt(game.plants, positions, state.pick.x * width, state.pick.y * height))
      },
      recovering() { if (token === generation && stream) { resetAim(); cameraStatus('loading'); notice('영상을 유지하면서 손 인식을 다시 준비하고 있어요.') } },
      unavailable() { if (token === generation && stream) { startWhenReady = false; resetAim(); cameraStatus('untracked'); notice('손 인식 재연결을 누르거나 마우스·터치로 찾아주세요.', 6000) } },
    })
  }
  async function startCamera() {
    if (!active) return
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) { startWhenReady = false; notice('카메라는 localhost 또는 HTTPS에서 사용할 수 있어요. 마우스·터치로도 찾을 수 있습니다.', 6000); return }
    const token = ++generation; cameraStatus('requesting'); let local: MediaStream | null = null
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } })
      if (token !== generation || !active || document.hidden) { local.getTracks().forEach(track => track.stop()); return }
      stream = local; video.srcObject = local; await video.play()
      if (token !== generation || !active) return
      connectHands(token)
      local.getVideoTracks()[0]?.addEventListener('ended', () => { if (token === generation) { stopCamera(); notice('카메라가 종료됐어요. 다시 켜거나 마우스로 이어서 찾을 수 있어요.') } })
    } catch (error) {
      local?.getTracks().forEach(track => track.stop()); if (token !== generation) return
      stopCamera(); notice(error instanceof DOMException && error.name === 'NotAllowedError' ? '카메라 권한을 허용하거나 마우스·터치로 찾아주세요.' : '카메라를 연결하지 못했어요. 마우스·터치로도 찾을 수 있습니다.', 6000)
    }
  }
  const pointer = (event: PointerEvent) => { const rect = canvas.getBoundingClientRect(); return { x: event.clientX - rect.left, y: event.clientY - rect.top } }
  canvas.addEventListener('pointermove', event => { if (game.phase !== 'playing') return; const p = pointer(event); aim(p.x, p.y) })
  canvas.addEventListener('pointerdown', event => { if (game.phase !== 'playing' || blocked() || event.button !== 0) return; pointerStart = pointer(event); aim(pointerStart.x, pointerStart.y); canvas.setPointerCapture(event.pointerId); canvas.focus({ preventScroll: true }) })
  canvas.addEventListener('pointerup', event => { const p = pointer(event); if (pointerStart && Math.hypot(p.x - pointerStart.x, p.y - pointerStart.y) < 14) pick(cloverAt(game.plants, positions, p.x, p.y)); pointerStart = null })
  canvas.addEventListener('pointercancel', () => { pointerStart = null })
  canvas.addEventListener('pointerleave', () => { if (!stream) { cursor = null; target = -1 } })
  canvas.addEventListener('keydown', event => {
    if (blocked() || game.phase !== 'playing') return
    if (['Enter', ' '].includes(event.key)) { event.preventDefault(); if (!event.repeat) pick(target); return }
    const direction = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[event.key]
    if (!direction) return; event.preventDefault()
    const current = positions[target], available = positions.filter(p => !game.plants[p.id]!.removed)
    const next = !current ? available[0] : available.filter(p => (p.x - current.x) * direction[0]! + (p.y - current.y) * direction[1]! > 5).sort((a, b) => {
      const score = (p: CloverPosition) => Math.hypot(p.x - current.x, p.y - current.y) + Math.abs((p.x - current.x) * direction[1]! - (p.y - current.y) * direction[0]!) * 3
      return score(a) - score(b)
    })[0]
    if (next) aim(next.x, next.y)
  })
  $('.clover-camera').addEventListener('click', () => { if (stream || cameraState === 'requesting') stopCamera(); else void startCamera() })
  $('.clover-retry').addEventListener('click', () => { if (stream) connectHands(generation) })
  $('.clover-pause').addEventListener('click', () => { if (game.phase === 'paused') start(); else { game.pause(); resetAim(); updateUI() } })
  $('.clover-reset').addEventListener('click', () => fresh(game.phase !== 'ready'))
  new ResizeObserver(layout).observe(field)
  function render(now: number) {
    if (!active) return; animation = requestAnimationFrame(render)
    const paused = blocked()
    if (!paused && lastTick) game.tick(now - lastTick)
    lastTick = paused ? 0 : now
    if (paused) { resetAim(); return }
    detector?.detect(video, now)
    if (cursorSource === 'hand' && cursor && now - handSeen > 400) { cursor = null; target = -1 }
    if (now - lastPaint < 32) return; lastPaint = now
    const time = cloverTime(game.elapsed); if ($('.clover-time').textContent !== time) $('.clover-time').textContent = time
    if (noticeUntil && now > noticeUntil) { $('.clover-feedback').textContent = ''; noticeUntil = 0 }
    renderer.render(game.plants, positions, seed, now, game.phase === 'playing' ? target : -1, game.phase === 'playing' ? cursor : null, reduced.matches)
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { game.pause(); stopCamera(); lastTick = 0; updateUI() } })
  layout(); fresh()
  return { setActive(value: boolean) {
    active = value
    if (!value) { game.pause(); stopCamera(); cancelAnimationFrame(animation); animation = 0; lastTick = 0; updateUI() }
    else if (!animation) { layout(); lastTick = 0; animation = requestAnimationFrame(render) }
  } }
}
