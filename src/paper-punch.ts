import { createPaperPunchRenderer } from './paper-punch-renderer'
import { createPunchTools, punchEditor } from './paper-punch-tools'
import { createPaperPhotoCapture } from './paper-photo'
import { newPaperSeed } from './paper-stock'
import { createSnowVision } from './snow-vision'
import { publicAsset } from './public-asset'

const cameraIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 7.5h4l1.7-3h6.5l1.8 3h4v12H3z"/><circle cx="12" cy="13" r="3.7"/></svg>'
const controlIcon = (paths: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`
const resetIcon = controlIcon('<path d="M8.5 6.5H13l3 3v7.8H8.5zM13 6.5v3.3h3"/><path d="M2.8 11a9.3 9.3 0 0 1 15.7-5.7m.1-3.2v3.5h-3.5m6.1 7.4a9.3 9.3 0 0 1-15.7 5.7m-.1 3.2v-3.5h3.5"/>')
const flipIcon = controlIcon('<path d="M3 10a5 5 0 0 1 5-5h12m-4-3.5L20 5l-4 3.5M21 14a5 5 0 0 1-5 5H4m4 3.5L4 19l4-3.5"/>')
const closeIcon = controlIcon('<path d="m6 6 12 12M18 6 6 18"/>')
const timerIcon = controlIcon('<path d="M10 2h4m-2 0v3m6.4.1 1.3 1.3"/><circle cx="12" cy="13.5" r="8.2"/><path d="m13 9-4 5.5h5.8M13 9v9"/>')
const retryIcon = controlIcon('<path d="M20 10a8 8 0 1 0-.7 6.5M20 4v6h-6"/>')
const placementIcon = controlIcon('<circle cx="6" cy="13" r="4.5"/><path class="paper-star-icon" d="m17 4 1.6 3.8 4 .4-3.1 2.7.9 4-3.4-2.1-3.5 2.1.9-4-3-2.7 4-.4z"/>')
const pencilIcon = controlIcon('<path d="m4 16-.8 5 5-1L20 8l-4.2-4.2zM13.5 6.1l4.2 4.1"/>')
const preparation = [
  ['runtime', '인식 도구를 불러오는 중'],
  ['body', '인물 실루엣을 준비하는 중'],
  ['pose', '자세 인식을 준비하는 중'],
  ['hands', '손 모양 인식을 준비하는 중'],
]

async function previewPhoto() {
  const [photo, matte] = await Promise.all(['seaside.jpg', 'seaside-mask.png'].map(async file => {
    const image = new Image()
    image.src = publicAsset('paper-punch/' + file)
    await image.decode()
    return image
  }))
  const c = document.createElement('canvas')
  c.width = matte.naturalWidth; c.height = matte.naturalHeight
  const ctx = c.getContext('2d')!
  ctx.drawImage(matte, 0, 0)
  const rgba = ctx.getImageData(0, 0, c.width, c.height).data
  const data = Uint8Array.from({ length: c.width * c.height }, (_, i) => rgba[i * 4])
  return { photo, mask: { width: c.width, height: c.height, data } }
}

const seedKey = 'paper-punch.stock.v1'
function initialSeed() {
  try {
    const saved = sessionStorage.getItem(seedKey)
    if (saved !== null && /^\d{1,10}$/.test(saved)) return Number(saved)
  } catch { /* Storage can be unavailable in a private browsing context. */ }
  return newPaperSeed()
}

export function createPaperPunchExample(root: HTMLElement) {
  root.innerHTML = `<main class="paper-page" data-mode="entry">
    <canvas class="paper-art" role="img" aria-label="패턴지 사이로 보이는 인물과 같은 윤곽을 종이로 채운 한 쌍의 장면"></canvas>
    <section class="paper-entry experience-start"><div class="start-content">
        <h1>페이퍼 펀치</h1>
        <p class="start-description">카메라 앞에서 움직여 보세요.<br>나와 친구의 실루엣이 두 장의 종이에 찍혀요.</p>
        <div class="paper-loading">
          <label for="paper-progress" role="status">인식 도구를 불러오는 중</label>
          <progress id="paper-progress" max="4"></progress>
        </div>
        <div class="start-actions">
          <button class="start-primary" type="button" disabled>${cameraIcon}카메라로 시작</button>
          <button class="start-secondary" type="button">카메라 없이 미리보기</button>
        </div>
    </div></section>
    <video class="paper-video" muted autoplay playsinline aria-hidden="true"></video>
    <button class="paper-close paper-icon" type="button" aria-label="카메라 끄기" title="카메라 끄기" hidden>${closeIcon}</button>
    <button class="paper-timer paper-icon" type="button" aria-label="4초 타이머 촬영" title="4초 타이머 촬영" aria-pressed="false" hidden disabled>${timerIcon}</button>
    <div class="paper-countdown" role="timer" aria-label="촬영까지 남은 초" aria-live="polite" aria-atomic="true"></div>
    <div class="paper-help" title="사용 방법"></div>
    <div class="paper-status">
      <div class="paper-feedback" role="status" aria-live="polite"></div>
      <button class="paper-retry paper-icon" type="button" aria-label="인식 재시도" title="인식 재시도" hidden>${retryIcon}</button>
    </div>
    <div class="paper-controls" role="group" aria-label="촬영 도구" hidden>
      <button class="paper-placement paper-icon" type="button" aria-label="실루엣 겹침 배치" aria-pressed="false">${placementIcon}<span>주변</span></button>
      <button class="paper-reset paper-icon" type="button" aria-label="종이 리셋" title="종이 리셋">${resetIcon}</button>
      <button class="paper-shutter paper-icon" type="button" aria-label="사진 촬영" title="사진 촬영" disabled></button>
      <button class="paper-flip paper-icon" type="button" aria-label="카메라 전환" title="카메라 전환">${flipIcon}</button>
      <button class="paper-custom paper-icon" type="button" aria-label="나만의 펀칭 편집" aria-haspopup="dialog" title="나만의 펀칭 편집">${pencilIcon}<span>내 모양</span></button>
    </div>
    ${punchEditor}
    <dialog class="paper-photo" aria-labelledby="paper-photo-title">
      <h2 id="paper-photo-title">촬영한 사진</h2>
      <img alt="페이퍼 펀치의 두 장면을 담은 사진">
      <p></p>
      <div><a download>JPG 다운로드</a><button type="button">닫기</button></div>
    </dialog>
  </main>`
  const find = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const page = find('.paper-page')
  const art = find<HTMLCanvasElement>('.paper-art'), video = find<HTMLVideoElement>('.paper-video')
  const cameraStart = find<HTMLButtonElement>('.start-primary'), close = find<HTMLButtonElement>('.paper-close')
  const flip = find<HTMLButtonElement>('.paper-flip'), controls = find('.paper-controls')
  const timer = find<HTMLButtonElement>('.paper-timer')
  const previewStart = find<HTMLButtonElement>('.start-secondary'), retry = find<HTMLButtonElement>('.paper-retry')
  const feedback = find('.paper-feedback')
  const entry = find('.paper-entry'), loading = find('.paper-loading')
  const stageLabel = find('.paper-loading label'), progress = find<HTMLProgressElement>('#paper-progress')
  let seed = initialSeed()
  let renderer: ReturnType<typeof createPaperPunchRenderer>
  let artworkRaf = 0
  const photos = createPaperPhotoCapture(page, art)
  const punchTools = createPunchTools(page, (overlap, die, explicit) => renderer?.setPunchStyle(overlap, die, explicit))
  function captureFrame(...args: Parameters<typeof renderer.capture>) {
    renderer.capture(...args)
    photos.frameReady()
  }
  function rememberSeed() { try { sessionStorage.setItem(seedKey, String(seed)) } catch { /* Optional. */ } }
  rememberSeed()

  let active = false, mode: 'entry' | 'preview' | 'connecting' | 'camera' = 'entry', version = 0, raf = 0
  let model: 'idle' | 'loading' | 'ready' | 'failed' = 'idle', stage = 0, firstFrameTimer = 0
  let stream: MediaStream | null = null, vision: ReturnType<typeof createSnowVision> | null = null
  let facing: 'user' | 'environment' = 'user', mirror = true
  let lastMask = 0, rawTime = -1, tracking = false, panX = 0, panY = 0
  let sample: Awaited<ReturnType<typeof previewPhoto>> | undefined
  let sampleTask: Promise<void> | undefined

  const mobileLayout = matchMedia('(hover: none) and (pointer: coarse)')
  const mobileDevice = /Android|iPhone|iPad|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  function layout() {
    if (!active || !renderer || !page.clientWidth || !page.clientHeight) return
    const side = !mobileDevice && !mobileLayout.matches
    page.dataset.spread = side ? 'side' : 'stack'
    const width = side ? page.clientWidth / 2 : page.clientWidth
    const height = side ? page.clientHeight : page.clientHeight / 2
    const density = Math.min(devicePixelRatio || 1, 2, 1280/width, 1280/height)
    renderer.resize(Math.max(1,Math.round(width*density)), Math.max(1,Math.round(height*density)), side)
  }
  mobileLayout.addEventListener('change',layout)
  function showSample() {
    if ((mode !== 'entry' && mode !== 'preview') || !active || document.hidden || !renderer) return
    if (sample) {
      captureFrame(sample.photo, sample.photo.naturalWidth, sample.photo.naturalHeight, sample.mask, false, true)
      return
    }
    sampleTask ??= previewPhoto().then(value => { sample = value; showSample() }).catch(() => {
      sampleTask = undefined
      if (active && (mode === 'entry' || mode === 'preview')) feedback.textContent = '미리보기 사진을 불러오지 못했어요.'
    })
  }
  function updateLoading() {
    const connecting = mode === 'connecting'
    const ready = model === 'ready' && !!renderer
    cameraStart.disabled = flip.disabled = !ready || connecting
    loading.hidden = model === 'failed' || (ready && !connecting)
    retry.hidden = model !== 'failed'
    if (loading.hidden) return
    let message: string
    if (model !== 'ready') {
      progress.max = preparation.length
      if (stage) progress.value = stage
      else progress.removeAttribute('value')
      message = preparation[stage][1]
    } else if (connecting) {
      message = stream ? '첫 실루엣을 종이에 맞추는 중' : '카메라 연결을 기다리는 중'
      progress.max = 2
      if (stream) progress.value = 1
      else progress.removeAttribute('value')
    } else {
      message = '종이 화면을 준비하는 중'
      progress.removeAttribute('value')
    }
    stageLabel.textContent = message
    progress.setAttribute('aria-valuetext', message)
  }
  function setMode(next: typeof mode) {
    mode = next; page.dataset.mode = mode
    entry.hidden = mode === 'camera' || mode === 'preview'
    art.tabIndex = mode === 'preview' ? 0 : -1
    controls.hidden = timer.hidden = !entry.hidden
    if (controls.hidden) punchTools.close()
    close.hidden = mode === 'entry'
    close.setAttribute('aria-label', close.title = mode === 'preview' ? '미리보기 닫기' : '카메라 끄기')
    flip.setAttribute('aria-label', flip.title = mode === 'camera' ? '카메라 전환' : '카메라 켜기')
    updateLoading()
    layout()
    showSample()
  }
  function stopCamera() {
    version++; cancelAnimationFrame(raf)
    clearTimeout(firstFrameTimer)
    photos.reset()
    if (stream) {
      vision?.resetInput()
      for (const t of stream.getTracks()) t.stop()
      stream = null
    }
    video.pause(); video.srcObject = null
    lastMask = 0; rawTime = -1; tracking = false
    renderer?.clear()
  }
  function waitForFirstFrame() {
    clearTimeout(firstFrameTimer)
    firstFrameTimer = window.setTimeout(() => {
      if (mode !== 'connecting') return
      stopCamera(); setMode('entry')
      feedback.textContent = '첫 카메라 영상을 받지 못했어요. 카메라를 다시 시작해 주세요.'
    }, 15000)
  }
  function prepareVision() {
    vision?.close()
    model = 'loading'; stage = 0; tracking = false; feedback.textContent = ''
    updateLoading()
    vision = createSnowVision({
      progress(task) {
        model = 'loading'; tracking = false
        if (task === 'recovering') {
          clearTimeout(firstFrameTimer)
          feedback.textContent = '실루엣 인식을 다시 연결하고 있어요…'
        }
        stage = Math.max(0, preparation.findIndex(([key]) => key === task))
        updateLoading()
      },
      ready(features) {
        if (!features.body) { visionFailed(); return }
        model = 'ready'; feedback.textContent = ''
        if (mode === 'connecting' && stream) waitForFirstFrame()
        updateLoading()
      },
      result(result) {
        if (!stream || (mode !== 'connecting' && mode !== 'camera') || !result.mask || !result.bodyFrame) return
        tracking = true; lastMask = performance.now()
        feedback.textContent = ''; retry.hidden = true
        const image = result.bodyFrame
        captureFrame(image, image.width, image.height, result.mask, mirror)
        if (mode === 'connecting') {
          clearTimeout(firstFrameTimer)
          setMode('camera')
        }
      },
      unavailable: visionFailed,
    }, ['body'], { pairBodyFrame: true })
  }
  function visionFailed() {
    clearTimeout(firstFrameTimer)
    model = 'failed'; tracking = false
    feedback.textContent = '실루엣을 준비하지 못했어요. 인식 재시도를 눌러 주세요.'
    updateLoading()
  }
  function tick(now: number) {
    if (!active || (mode !== 'camera' && mode !== 'connecting') || document.hidden) return
    vision?.detect(video, now)
    if (tracking && now - lastMask > 2200) {
      tracking = false; retry.hidden = false
      feedback.textContent = '실루엣 인식이 늦어지고 있어요. 인식을 다시 시도할 수 있어요.'
    }
    if (mode === 'camera' && !tracking && video.readyState >= 2 && rawTime !== video.currentTime) {
      rawTime = video.currentTime
      captureFrame(video, video.videoWidth, video.videoHeight, undefined, mirror)
    }
    raf = requestAnimationFrame(tick)
  }
  async function startCamera(switchCamera = false) {
    if (!active || mode === 'connecting' || model !== 'ready' || !renderer) return
    const previous = mode
    const current = stream?.getVideoTracks()[0]?.getSettings()
    if (switchCamera) facing = mirror ? 'environment' : 'user'
    stopCamera()
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMode(previous === 'preview' ? 'preview' : 'entry')
      feedback.textContent = '카메라를 사용하려면 HTTPS 또는 localhost에서 열어 주세요.'
      return
    }
    const ticket = version
    feedback.textContent = ''; setMode('connecting')
    try {
      const constraints: MediaTrackConstraints = {
        facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 800 }, frameRate: { ideal: 24, max: 30 },
      }
      if (switchCamera && current?.deviceId && !current.facingMode) {
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
        if (ticket !== version) return
        const cameras = devices.filter(device => device.kind === 'videoinput' && device.deviceId)
        const index = cameras.findIndex(device => device.deviceId === current.deviceId)
        if (cameras.length > 1 && index >= 0) constraints.deviceId = { ideal: cameras[(index + 1) % cameras.length].deviceId }
      }
      const opened = await navigator.mediaDevices.getUserMedia({ audio: false, video: constraints })
      if (ticket !== version) { for (const t of opened.getTracks()) t.stop(); return }
      stream = opened
      updateLoading(); waitForFirstFrame()
      const t = opened.getVideoTracks()[0]
      const settings = t.getSettings()
      if (settings.facingMode || !settings.deviceId || settings.deviceId !== current?.deviceId) {
        mirror = (settings.facingMode || facing) === 'user'
      }
      t.addEventListener('ended', () => {
        if (ticket !== version) return
        stopCamera(); setMode('entry'); feedback.textContent = '카메라 연결이 끊겼어요. 다시 시작해 주세요.'
      }, { once: true })
      video.muted = video.playsInline = true; video.srcObject = opened
      await video.play()
      if (ticket !== version) return
      tick(performance.now())
    } catch (error) {
      if (ticket !== version) return
      stopCamera(); setMode(previous === 'preview' ? 'preview' : 'entry')
      feedback.textContent = error instanceof DOMException && error.name === 'NotAllowedError'
        ? '카메라 권한을 허용한 뒤 다시 시작해 주세요.' : '카메라를 연결할 수 없어요. 연결 상태를 확인해 주세요.'
    }
  }

  cameraStart.addEventListener('click', () => { void startCamera() })
  previewStart.addEventListener('click', () => { stopCamera(); feedback.textContent = ''; setMode('preview') })
  close.addEventListener('click', () => {
    stopCamera(); feedback.textContent = ''; setMode('entry')
    const nextAction = cameraStart.disabled ? previewStart : cameraStart
    nextAction.focus({ preventScroll: true })
  })
  flip.addEventListener('click', () => { void startCamera(mode === 'camera') })
  retry.addEventListener('click', prepareVision)
  find('.paper-reset').addEventListener('click', () => { seed = newPaperSeed(seed); rememberSeed(); renderer?.reset(seed) })

  function move(x: number, y: number) {
    panX = Math.max(-1, Math.min(1, x)); panY = Math.max(-1, Math.min(1, y))
    renderer?.move(panX, panY)
  }
  let drag: { id: number; x: number; y: number; startX: number; startY: number } | undefined
  art.addEventListener('pointerdown', event => {
    if (mode !== 'preview' || drag) return
    art.setPointerCapture(event.pointerId); drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: panX, startY: panY }
  })
  art.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const side = page.dataset.spread === 'side'
    move(drag.startX + (event.clientX-drag.x)*(side ? 6 : 3)/art.clientWidth,
      drag.startY + (event.clientY-drag.y)*(side ? 3 : 6)/art.clientHeight)
  })
  art.addEventListener('lostpointercapture', () => { drag = undefined })
  art.addEventListener('keydown', event => {
    if (mode !== 'preview' || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    move(panX + (event.key === 'ArrowLeft' ? -.25 : event.key === 'ArrowRight' ? .25 : 0),
      panY + (event.key === 'ArrowUp' ? -.25 : event.key === 'ArrowDown' ? .25 : 0))
  })
  let resizeFrame = 0
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(layout)
  }).observe(page)
  function releasePreparation() {
    cancelAnimationFrame(artworkRaf)
    vision?.close(); vision = null; model = 'idle'; stage = 0
  }
  function leave() {
    releasePreparation()
    stopCamera(); feedback.textContent = ''; setMode('entry')
  }
  function prepare() {
    if (!active || document.hidden || vision) return
    prepareVision()
    // Let the loading card paint before generating the first sheet of paper.
    if (!renderer) artworkRaf = requestAnimationFrame(() => {
      artworkRaf = requestAnimationFrame(() => {
        renderer = createPaperPunchRenderer(art, seed)
        punchTools.restore()
        layout(); showSample(); updateLoading()
      })
    })
  }
  document.addEventListener('visibilitychange', () => {
    if (!active) return
    if (document.hidden && !photos.sharing) {
      if (mode === 'preview') { releasePreparation(); updateLoading() }
      else leave()
      return
    }
    if (!document.hidden) prepare()
    cancelAnimationFrame(raf)
    if (stream && mode === 'camera') {
      for (const track of stream.getVideoTracks()) track.enabled = !document.hidden
      if (!document.hidden) {
        if (tracking) lastMask = performance.now()
        raf = requestAnimationFrame(tick)
      }
    } else if (!document.hidden && mode !== 'connecting') showSample()
  })
  window.addEventListener('pagehide', () => { if (active) leave() })
  window.addEventListener('pageshow', prepare)
  return { setActive(value: boolean) {
    if (value === active) return
    active = value
    if (!active) { leave(); return }
    setMode('entry'); prepare()
  } }
}
