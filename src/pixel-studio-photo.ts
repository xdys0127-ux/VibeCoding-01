import { createStudioCamera } from './pixel-studio-capture'
import { studioClamp } from './pixel-studio-state'
import type { Species, StudioLook } from './pixel-studio-state'
import type { createStudioPortrait } from './pixel-studio-scene'

export function paintStudioVideo(ctx: CanvasRenderingContext2D, video: HTMLVideoElement, width: number, height: number, mirror = false) {
  const scale = Math.max(width / video.videoWidth, height / video.videoHeight)
  const w = width / scale, h = height / scale
  ctx.save()
  if (mirror) { ctx.translate(width, 0); ctx.scale(-1, 1) }
  ctx.drawImage(video, (video.videoWidth - w) / 2, (video.videoHeight - h) / 2, w, h, 0, 0, width, height)
  ctx.restore()
}

export function createStudioPhotoBooth(dialog: HTMLDialogElement) {
  dialog.innerHTML = `
    <header class="ps-capture-head"><h2 id="ps-photo-title">픽셀 사진관</h2><button class="ps-photo-close" type="button" aria-label="사진 닫기">×</button></header>
    <div class="ps-photo-frame">
      <video autoplay muted playsinline hidden></video>
      <canvas width="448" height="560" aria-label="카메라와 캐릭터 미리보기. 드래그해서 캐릭터를 옮기세요." tabindex="0"></canvas>
      <img alt="촬영한 픽셀 스튜디오 사진" hidden>
      <div class="ps-photo-count" role="status" aria-live="polite"></div>
    </div>
    <p class="ps-photo-note" role="status"></p>
    <div class="ps-photo-live-tools">
      <div class="ps-photo-options">
        <button class="ps-photo-lens" type="button">후면 카메라</button>
        <select class="ps-photo-filter" aria-label="사진 필터"><option value="natural">기본 필터</option><option value="pixel">도트 필터</option><option value="warm">따뜻한 필터</option></select>
        <button class="ps-photo-wave" type="button" aria-pressed="false">손인사</button>
      </div>
      <div class="ps-photo-shutters">
        <button class="ps-photo-shutter ps-primary" type="button" disabled>사진 찍기</button>
        <button class="ps-photo-timer" type="button" disabled>3초 타이머</button>
      </div>
    </div>
    <div class="ps-photo-result-tools" hidden>
      <button class="ps-photo-retake" type="button">다시 찍기</button>
      <a class="ps-photo-save ps-primary" hidden>PNG 저장</a>
    </div>`
  const get = <T extends HTMLElement = HTMLElement>(name: string) => dialog.querySelector<T>('.ps-photo-' + name)!
  const video = dialog.querySelector('video')!, view = dialog.querySelector('canvas')!, image = dialog.querySelector('img')!
  const art = view.getContext('2d')!, petCanvas = document.createElement('canvas'), mosaic = document.createElement('canvas')
  mosaic.width = 112; mosaic.height = 140
  const blocks = mosaic.getContext('2d')!
  const lens = get<HTMLButtonElement>('lens'), shutter = get<HTMLButtonElement>('shutter'), timer = get<HTMLButtonElement>('timer')
  const filter = get<HTMLSelectElement>('filter'), waveButton = get<HTMLButtonElement>('wave'), save = get<HTMLAnchorElement>('save')
  const note = get('note'), countdown = get('count')
  let portrait: ReturnType<typeof createStudioPortrait> | null = null
  let facing: 'user' | 'environment' = 'user', mode: 'booth' | 'snapshot' = 'booth'
  let cameraReady = false, busy = false, review = false, wave = false, modelFailed = false
  let session = 0, connection = 0, animation = 0, timerHandle = 0, lastFrame = 0
  let petX = .75, petY = .71, drag: number | null = null, url = ''
  const camera = createStudioCamera(video, () => {
    cameraReady = false
    cancelTimer()
    stopDrawing()
    note.textContent = '카메라 연결이 끊겼어요. 카메라를 다시 켤 수 있어요.'
    render()
  })

  function render() {
    get('live-tools').hidden = review
    get('result-tools').hidden = !review
    get('retake').hidden = mode === 'snapshot'
    image.hidden = !review || !url
    view.hidden = review && !!url
    save.hidden = !review || !url
    lens.disabled = busy || !!timerHandle
    lens.textContent = !cameraReady && !busy ? '카메라 켜기' : facing === 'user' ? '후면 카메라' : '전면 카메라'
    shutter.disabled = !cameraReady || (!portrait && !modelFailed) || !!timerHandle || review
    timer.disabled = !cameraReady || (!portrait && !modelFailed) || review
    timer.textContent = timerHandle ? '타이머 취소' : '3초 타이머'
    waveButton.setAttribute('aria-pressed', String(wave))
    waveButton.disabled = !portrait
  }

  function releaseURL() {
    if (url) URL.revokeObjectURL(url)
    url = ''
    image.removeAttribute('src')
    save.removeAttribute('href')
  }

  function cancelTimer() {
    window.clearTimeout(timerHandle)
    timerHandle = 0
    countdown.textContent = ''
  }

  function stopDrawing() {
    cancelAnimationFrame(animation)
    animation = 0
  }

  function draw(now: number) {
    if (video.readyState < 2) return
    const { width, height } = view
    if (filter.value === 'pixel') {
      paintStudioVideo(blocks, video, mosaic.width, mosaic.height, facing === 'user')
      art.imageSmoothingEnabled = false
      art.drawImage(mosaic, 0, 0, width, height)
    } else {
      art.imageSmoothingEnabled = true
      paintStudioVideo(art, video, width, height, facing === 'user')
    }
    if (filter.value === 'warm') {
      art.fillStyle = '#ffa46f33'
      art.fillRect(0, 0, width, height)
    }
    if (portrait) {
      portrait.render(petX, petY, wave, now / 1000)
      art.imageSmoothingEnabled = false
      art.drawImage(petCanvas, 0, 0, width, height)
    }
  }

  function loop(now: number) {
    if (!cameraReady || review || !dialog.open) { animation = 0; return }
    if (now - lastFrame >= 40) { lastFrame = now; draw(now) }
    animation = requestAnimationFrame(loop)
  }

  async function connect() {
    const token = ++connection
    stopDrawing()
    cancelTimer()
    cameraReady = false
    busy = true
    note.textContent = '카메라를 켜고 있어요.'
    render()
    try {
      if (!await camera.open(facing) || token !== connection || !dialog.open) return
      cameraReady = true
      note.textContent = modelFailed ? '캐릭터를 표시할 수 없어요. 필터를 선택해 사진을 찍을 수 있어요.'
        : '화면을 눌러 캐릭터 위치를 바꿀 수 있어요.'
      animation = requestAnimationFrame(loop)
    } catch {
      if (token === connection) note.textContent = '카메라를 열 수 없어요. 브라우저 권한을 확인하고 다시 켜 주세요.'
    } finally {
      if (token === connection) { busy = false; render() }
    }
  }

  function showPhoto(source: HTMLCanvasElement) {
    const token = session
    review = true
    stopDrawing()
    cancelTimer()
    camera.close()
    cameraReady = false
    note.textContent = '사진을 준비하고 있어요.'
    render()
    source.toBlob(blob => {
      if (session !== token || !dialog.open) return
      if (!blob) { note.textContent = '사진을 저장할 수 없어요. 다시 찍어 주세요.'; return }
      releaseURL()
      url = URL.createObjectURL(blob)
      image.src = save.href = url
      save.download = `픽셀-스튜디오-${new Date().toISOString().replace(/[:.]/g, '-')}.png`
      note.textContent = ''
      render()
    }, 'image/png')
  }

  function takePhoto() {
    if (!cameraReady || review || video.readyState < 2) return
    draw(performance.now())
    showPhoto(view)
  }

  function reset() {
    session++
    connection++
    stopDrawing()
    cancelTimer()
    releaseURL()
    camera.close()
    portrait?.dispose()
    portrait = null
    drag = null
    cameraReady = busy = review = wave = modelFailed = false
    art.clearRect(0, 0, view.width, view.height)
    render()
  }
  function close() {
    reset()
    if (dialog.open) dialog.close()
  }

  function movePet(event: PointerEvent) {
    const box = view.getBoundingClientRect()
    petX = studioClamp((event.clientX - box.left) / box.width, .19, .81)
    petY = studioClamp((event.clientY - box.top) / box.height, .24, .77)
  }
  view.onpointerdown = event => {
    if (event.button !== 0 || !portrait || review || drag !== null) return
    drag = event.pointerId
    view.setPointerCapture(event.pointerId)
    movePet(event)
  }
  view.onpointermove = event => { if (drag === event.pointerId) movePet(event) }
  view.onlostpointercapture = () => { drag = null }
  view.onkeydown = event => {
    const move: Record<string, [number, number]> = { ArrowUp: [0, -.04], ArrowDown: [0, .04], ArrowLeft: [-.04, 0], ArrowRight: [.04, 0] }
    const step = move[event.key]
    if (!step || review || !portrait) return
    event.preventDefault()
    petX = studioClamp(petX + step[0], .19, .81)
    petY = studioClamp(petY + step[1], .24, .77)
  }
  lens.onclick = () => { if (cameraReady) facing = facing === 'user' ? 'environment' : 'user'; void connect() }
  waveButton.onclick = () => { wave = !wave; render() }
  shutter.onclick = takePhoto
  timer.onclick = () => {
    if (timerHandle) { cancelTimer(); render(); return }
    const end = performance.now() + 3000
    function tick() {
      if (!dialog.open || document.hidden || !cameraReady) { cancelTimer(); render(); return }
      const seconds = Math.ceil((end - performance.now()) / 1000)
      if (seconds <= 0) { cancelTimer(); takePhoto(); render(); return }
      countdown.textContent = String(seconds)
      timerHandle = window.setTimeout(tick, 150)
      render()
    }
    tick()
  }
  get('retake').onclick = () => { releaseURL(); review = false; void connect() }
  get('close').onclick = close
  dialog.addEventListener('cancel', event => { event.preventDefault(); close() })
  dialog.addEventListener('close', () => { if (!dialog.open) reset() })

  return {
    open(animal: Species, look: StudioLook) {
      reset()
      mode = 'booth'
      facing = 'user'
      filter.value = 'natural'
      petX = .75; petY = .71
      dialog.querySelector('h2')!.textContent = '픽셀 사진관'
      dialog.style.removeProperty('--photo-aspect')
      dialog.showModal()
      const token = session
      void import('./pixel-studio-scene').then(({ createStudioPortrait }) => {
        if (token !== session || !dialog.open) return
        portrait = createStudioPortrait(petCanvas, animal, look)
        render()
      }).catch(() => {
        if (token !== session || !dialog.open) return
        modelFailed = true
        if (cameraReady) note.textContent = '캐릭터를 표시할 수 없어요. 필터를 선택해 사진을 찍을 수 있어요.'
        render()
      })
      void connect()
    },
    review(source: HTMLCanvasElement) {
      reset()
      mode = 'snapshot'
      dialog.querySelector('h2')!.textContent = 'AR 사진'
      dialog.style.setProperty('--photo-aspect', String(source.width / source.height))
      dialog.showModal()
      showPhoto(source)
    },
    close,
  }
}
