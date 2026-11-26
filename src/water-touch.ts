import { createWaterRenderer } from './water-touch-renderer'
import { createWaterTipTracker, type WaterContact, type WaterPoint } from './water-touch-tracking'
import { createWaterHandDetector } from './water-hand-detector'

const dropIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 3 12 3Z" stroke="currentColor" stroke-width="1.4"/><path d="M9 15.5c0 1.5 1 2.5 2.5 2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>'
const cameraIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" stroke-width="1.4"/><path d="m16 10 5-3v10l-5-3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>'

export function createWaterTouchExample(root: HTMLElement) {
  root.innerHTML = `<main class="water-page" data-camera="off" data-hands="0" data-tips="0" aria-label="WaterTouch 손끝으로 만지는 물결">
    <video class="water-video" autoplay muted playsinline aria-hidden="true"></video>
    <canvas class="water-canvas" aria-label="카메라 영상이 손끝을 따라 물처럼 굴절되는 화면"></canvas>
    <div class="water-contact-layer" aria-hidden="true">${Array.from({ length: 11 }, () => '<i class="water-contact" hidden></i>').join('')}</div>
    <div class="water-status" role="status"><i></i><span class="water-state-label">카메라 꺼짐</span><span class="water-tip-count" hidden>0 / 10</span></div>
    <section class="water-intro experience-start"><div class="start-content"><h1>WaterTouch</h1><p class="start-description">손끝이나 포인터를 움직여 물결을 만드세요.</p><div class="start-actions"><button class="water-start start-primary" type="button">${cameraIcon}<span class="start-label">카메라로 시작</span></button><button class="water-start-manual start-secondary" type="button">마우스·터치로 시작</button></div></div></section>
    <p class="water-feedback" role="status" hidden></p>
    <div class="water-controls"><button class="water-camera" type="button" aria-pressed="false">${cameraIcon}<span>카메라 켜기</span></button><button class="water-retry" type="button" hidden>손 인식 재연결</button><label class="water-strength">${dropIcon}<span class="water-sr-only">물결 강도</span><input type="range" aria-label="물결 강도" min="0.5" max="1.6" step="0.1" value="1"></label><button class="water-clear" type="button" aria-label="물결 지우기" title="물결 지우기"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
  </main>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const page = $('.water-page'), canvas = $<HTMLCanvasElement>('.water-canvas'), video = $<HTMLVideoElement>('.water-video')
  const cameraButton = $<HTMLButtonElement>('.water-camera'), startButton = $<HTMLButtonElement>('.water-start'), strength = $<HTMLInputElement>('.water-strength input')
  const markers = [...root.querySelectorAll<HTMLElement>('.water-contact')], tracker = createWaterTipTracker()
  let renderer: ReturnType<typeof createWaterRenderer> | undefined
  let active = false, animation = 0, lastPaint = 0, width = 1, height = 1, lost = false
  let stream: MediaStream | null = null, detector: ReturnType<typeof createWaterHandDetector> | null = null, generation = 0, handCount = 0
  let cameraState: 'off' | 'requesting' | 'loading' | 'live' | 'untracked' | 'error' = 'off'
  let started = false
  let pointer: { x: number; y: number; px: number; py: number; seen: number; fresh: boolean } | null = null
  const blocked = () => !active || document.hidden || lost || !!document.querySelector('#experience-tutorial[open]')
  function feedback(text = '') { $('.water-feedback').textContent = text; $('.water-feedback').hidden = !text }
  function setCameraState(state: typeof cameraState) {
    cameraState = state; page.dataset.camera = state
    const on = !!stream || state === 'requesting'
    cameraButton.setAttribute('aria-pressed', String(on))
    cameraButton.querySelector('span')!.textContent = state === 'requesting' ? '연결 취소' : on ? '카메라 끄기' : '카메라 켜기'
    started ||= !!stream
    $('.water-intro').hidden = started
    page.dataset.started = String(started)
    $('.water-start .start-label').textContent = state === 'requesting' ? '카메라 연결 취소' : '카메라로 시작'
    $('.water-tip-count').hidden = state !== 'live'
    $('.water-retry').hidden = state !== 'untracked'
    $('.water-state-label').textContent = state === 'live' ? '손끝 인식 중' : state === 'loading' ? '손 인식 준비 중' : state === 'requesting' ? '카메라 연결 중' : state === 'untracked' ? '카메라 켜짐' : '카메라 꺼짐'
  }
  function updateCount(contacts: WaterContact[]) {
    const count = contacts.filter(point => point.id < 10 && point.opacity > .25).length
    if (page.dataset.tips !== String(count)) { page.dataset.tips = String(count); $('.water-tip-count').textContent = `${count} / 10` }
    if (page.dataset.hands !== String(handCount)) page.dataset.hands = String(handCount)
  }
  function stopCamera(message = '', error = false) {
    generation++; detector?.close(); detector = null; handCount = 0
    stream?.getTracks().forEach(track => track.stop()); stream = null
    video.pause(); video.srcObject = null
    tracker.reset(); markers.forEach(marker => marker.hidden = true); updateCount([])
    setCameraState(error ? 'error' : 'off'); feedback(message)
  }
  function connectHands(token: number) {
    detector?.close(); tracker.reset(); handCount = 0
    setCameraState('loading'); feedback('양손의 열 손가락을 준비하고 있어요…')
    detector = createWaterHandDetector({
      ready() {
        if (token !== generation || !stream) return
        setCameraState('live'); feedback('양손을 펼쳐 손끝으로 물결을 만들어보세요.')
      },
      result(data) {
        if (token !== generation || !stream) return
        handCount = tracker.update(data.landmarks as WaterPoint[][], data.labels, performance.now(), { width, height, videoWidth: video.videoWidth, videoHeight: video.videoHeight, mirror: true })
        feedback(handCount ? '' : '손을 카메라 안에 펼쳐주세요.')
      },
      recovering() {
        if (token !== generation || !stream) return
        tracker.reset(); handCount = 0; setCameraState('loading')
        feedback('영상을 유지하면서 손 인식을 다시 연결하고 있어요…')
      },
      unavailable() {
        if (token !== generation || !stream) return
        tracker.reset(); handCount = 0; setCameraState('untracked')
        feedback('카메라 영상은 유지 중이에요. 손 인식 재연결을 누르거나 마우스·터치로 물결을 만들어보세요.')
      },
    })
  }
  async function startCamera() {
    if (!active || !renderer || lost) return
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      feedback('카메라는 localhost 또는 HTTPS에서 켤 수 있어요. 마우스와 터치로는 바로 체험할 수 있어요.'); return
    }
    const token = ++generation
    setCameraState('requesting'); feedback('카메라 사용을 허용해주세요. 영상은 이 기기 안에서만 처리돼요.')
    let local: MediaStream | null = null
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } })
      if (token !== generation || !active || document.hidden) { local.getTracks().forEach(track => track.stop()); return }
      stream = local; video.srcObject = local; await video.play()
      if (token !== generation || !active) return
      renderer.clear(); tracker.reset(); pointer = null
      connectHands(token)
      local.getVideoTracks()[0]?.addEventListener('ended', () => { if (token === generation) stopCamera('카메라 연결이 종료됐어요. 다시 켜서 이어갈 수 있어요.') })
      wake()
    } catch (error) {
      if (token !== generation) { local?.getTracks().forEach(track => track.stop()); return }
      const name = error instanceof DOMException ? error.name : ''
      stopCamera(name === 'NotAllowedError' ? '카메라 권한을 허용하면 손끝으로 물결을 만들 수 있어요.' : name === 'NotFoundError' ? '연결된 카메라를 찾지 못했어요. 마우스와 터치로 체험해보세요.' : '카메라를 연결하지 못했어요. 다른 앱에서 카메라를 사용 중인지 확인해주세요.', true)
    }
  }
  function capture(now: number) {
    if (stream) detector?.detect(video, now)
  }
  function render(now: number) {
    animation = 0
    if (blocked() || !renderer) return
    if (lastPaint && now - lastPaint < 1000 / 62) { animation = requestAnimationFrame(render); return }
    const dt = Math.min(.05, (now - lastPaint) / 1000 || 1 / 60); lastPaint = now
    capture(now)
    const contacts = tracker.sample(now, dt)
    if (pointer && now - pointer.seen < 160) {
      const speed = Math.hypot(pointer.x - pointer.px, pointer.y - pointer.py) / Math.max(dt, .001)
      contacts.push({ id: 10, x: pointer.x, y: pointer.y, px: pointer.px, py: pointer.py, opacity: 1, force: pointer.fresh ? .2 : .003 + Math.min(2.5, speed) * .045 })
      pointer.px = pointer.x; pointer.py = pointer.y; pointer.fresh = false
    }
    renderer.render(stream ? video : null, contacts, now / 1000, dt, Number(strength.value))
    const visible = new Set<number>()
    for (const contact of contacts) {
      visible.add(contact.id); const marker = markers[contact.id]!
      marker.hidden = false; marker.style.transform = `translate(${contact.x * width}px,${contact.y * height}px) translate(-50%,-50%)`; marker.style.opacity = String(contact.opacity * .8)
    }
    markers.forEach((marker, id) => { if (!visible.has(id)) marker.hidden = true })
    updateCount(contacts)
    animation = requestAnimationFrame(render)
  }
  function pause() { cancelAnimationFrame(animation); animation = 0; lastPaint = 0 }
  function wake() { if (!animation && !blocked() && renderer) { lastPaint = performance.now(); animation = requestAnimationFrame(render) } }
  function resize() {
    const rect = root.getBoundingClientRect()
    if (!rect.width || !rect.height || lost) return
    width = rect.width; height = rect.height
    renderer?.resize(width, height); tracker.reset(); pointer = null
    if (active) wake()
  }
  function initialize() {
    try { renderer = createWaterRenderer(canvas); resize(); cameraButton.disabled = startButton.disabled = false }
    catch { feedback('이 브라우저에서는 물결 화면을 열지 못했어요. 최신 Chrome 또는 Safari에서 다시 열어주세요.'); cameraButton.disabled = startButton.disabled = true }
  }
  const toggleCamera = () => { if (cameraState === 'off' || cameraState === 'error') void startCamera(); else stopCamera() }
  cameraButton.addEventListener('click', toggleCamera); startButton.addEventListener('click', toggleCamera)
  $('.water-start-manual').addEventListener('click', () => {
    if (cameraState === 'requesting') stopCamera()
    started = true; setCameraState(cameraState); feedback(); cameraButton.focus({ preventScroll: true })
  })
  $('.water-retry').addEventListener('click', () => { if (stream && active) connectHands(generation) })
  $('.water-clear').addEventListener('click', () => { renderer?.clear(); tracker.reset(); pointer = null })
  const movePointer = (event: PointerEvent) => {
    if (blocked()) return
    const rect = canvas.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height
    if (!pointer || performance.now() - pointer.seen > 200) pointer = { x, y, px: x, py: y, seen: performance.now(), fresh: true }
    else { pointer.x = x; pointer.y = y; pointer.seen = performance.now() }
  }
  canvas.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse' && event.button !== 0) return; event.preventDefault(); canvas.setPointerCapture(event.pointerId); movePointer(event) })
  canvas.addEventListener('pointermove', movePointer)
  canvas.addEventListener('pointerleave', event => { if (!canvas.hasPointerCapture(event.pointerId)) pointer = null })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, () => { pointer = null })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stopCamera(); pause() } else wake() })
  const tutorial = document.querySelector('#experience-tutorial')
  if (tutorial) new MutationObserver(() => { if (blocked()) pause(); else wake() }).observe(tutorial, { attributes: true, attributeFilter: ['open'] })
  new ResizeObserver(resize).observe(root)
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; stopCamera('물결 화면을 복구하고 있어요…'); pause() })
  canvas.addEventListener('webglcontextrestored', () => { lost = false; renderer?.dispose(); initialize(); feedback(); wake() })
  initialize()
  return { setActive(value: boolean) {
    active = value
    if (!value) { stopCamera(); pointer = null; pause() }
    else { resize(); wake() }
  } }
}
