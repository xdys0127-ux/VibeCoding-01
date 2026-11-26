import { makeStudioSprite, paintStudioMask, refineStudioMask, seedStudioMask, studioCutBox, studioCutCrops } from './pixel-studio-cut'
import type { CutBox, CutPoint } from './pixel-studio-cut'
import { compareStudioFrames, studioDifferenceMask, studioOutlineMask } from './pixel-studio-matte'
import type { StudioComparison } from './pixel-studio-matte'
import { studioPixels } from './pixel-studio-state'
import type { StudioSprite } from './pixel-studio-state'
import { publicAsset } from './public-asset'

export function createStudioCamera(video: HTMLVideoElement, ended: () => void) {
  let stream: MediaStream | null = null, generation = 0
  function close() {
    generation++
    const current = stream
    stream = null
    video.srcObject = null
    current?.getTracks().forEach(track => track.stop())
  }
  return {
    close,
    async open(facingMode: 'environment' | 'user' = 'environment') {
      close()
      const token = generation
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('secure context required')
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode }, width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      })
      if (token !== generation) { next.getTracks().forEach(track => track.stop()); return false }
      stream = next
      video.srcObject = next
      for (const track of next.getVideoTracks()) track.addEventListener('ended', () => {
        if (stream === next) { close(); ended() }
      }, { once: true })
      try { await video.play() }
      catch (error) { if (token === generation) close(); throw error }
      return token === generation
    },
  }
}

export function drawStudioSprite(canvas: HTMLCanvasElement, sprite: StudioSprite) {
  canvas.width = sprite.width
  canvas.height = sprite.height
  canvas.getContext('2d')!.putImageData(new ImageData(studioPixels(sprite), sprite.width, sprite.height), 0, 0)
}

type Brush = 'pick' | 'box' | 'compare' | 'outline' | 'add' | 'erase'
type CutRequest = { id: number; point: CutPoint; region?: CutBox; crops: CutBox[] }

export function createStudioCapture(dialog: HTMLDialogElement, save: (sprite: StudioSprite, name: string) => void) {
  dialog.innerHTML = `
    <header class="ps-capture-head"><h2 id="ps-capture-title">소품 만들기</h2><button class="ps-capture-close" type="button" aria-label="소품 만들기 닫기">×</button></header>
    <div class="ps-capture-body">
      <div>
        <div class="ps-capture-frame" tabindex="0" aria-label="사물이 있는 위치를 탭하거나 엔터를 눌러 중앙을 선택하세요">
          <video autoplay muted playsinline hidden></video>
          <canvas class="ps-capture-canvas" hidden></canvas>
          <canvas class="ps-background-guide" aria-hidden="true" hidden></canvas>
          <div class="ps-outline-guide" aria-hidden="true" hidden>
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
              <polygon class="ps-outline-fill"></polygon>
              <path class="ps-outline-close-line"></path>
              <path class="ps-outline-next-line"></path>
              <polyline class="ps-outline-halo"></polyline>
              <polyline class="ps-outline-line"></polyline>
            </svg>
            <span class="ps-outline-start" hidden></span>
            <span class="ps-outline-point" hidden></span>
          </div>
          <div class="ps-cut-box" aria-hidden="true" hidden></div>
          <p class="ps-capture-empty">카메라를 켜거나 사진을 가져오세요.</p>
        </div>
        <div class="ps-capture-tools">
          <button class="ps-camera-on" type="button">카메라 켜기</button>
          <label class="ps-photo-file">사진 가져오기<input type="file" accept="image/*"></label>
          <button class="ps-center" type="button" hidden>중앙 선택</button>
          <button class="ps-cut-toggle" type="button" aria-controls="ps-cut-options" aria-expanded="false" hidden>따기 도구</button>
          <span class="ps-brushes" id="ps-cut-options" hidden>
            <button type="button" data-brush="pick" aria-pressed="true">탭으로 선택</button>
            <button type="button" data-brush="compare" aria-pressed="false">배경 비교</button>
            <button type="button" data-brush="box" aria-pressed="false">사물 범위 지정</button>
            <button type="button" data-brush="outline" aria-pressed="false">윤곽 직접 따기</button>
            <button type="button" data-brush="add" aria-pressed="false">영역 더하기</button>
            <button type="button" data-brush="erase" aria-pressed="false">영역 지우기</button>
          </span>
          <button class="ps-box-fill" type="button" hidden>사각형 그대로 사용</button>
        </div>
        <div class="ps-capture-extra ps-compare-tools" hidden>
          <button class="ps-compare-shot" type="button">1. 배경만 찍기</button>
          <button class="ps-compare-reset" type="button" hidden>배경부터 다시 찍기</button>
          <label class="ps-compare-level" hidden>배경 제거 강도<input type="range" min="15" max="55" value="25" step="2"></label>
        </div>
        <div class="ps-capture-extra ps-outline-tools" hidden>
          <button class="ps-outline-undo" type="button" disabled>마지막 점 취소</button>
          <button class="ps-outline-apply" type="button" disabled>윤곽 적용</button>
        </div>
        <p class="ps-capture-note" role="status"></p>
      </div>
      <div class="ps-capture-result">
        <div class="ps-sprite-preview"><canvas aria-label="변환한 픽셀 소품 미리보기" hidden></canvas><span>소품 미리보기</span></div>
        <label>픽셀 크기<select class="ps-pixel-size"><option value="26">굵게</option><option value="40" selected>보통</option><option value="56">세밀하게</option></select></label>
        <label>소품 이름<input class="ps-prop-name" maxlength="24" placeholder="찍은 소품"></label>
        <button class="ps-store-prop ps-primary" type="button" disabled>소품함에 넣기</button>
      </div>
    </div>`
  const get = <T extends HTMLElement = HTMLElement>(s: string) => dialog.querySelector<T>(s)!
  const video = get<HTMLVideoElement>('video'), view = get('.ps-capture-frame'), canvas = get<HTMLCanvasElement>('.ps-capture-canvas')
  const preview = get<HTMLCanvasElement>('.ps-sprite-preview canvas'), empty = get('.ps-capture-empty')
  const note = get('.ps-capture-note'), center = get<HTMLButtonElement>('.ps-center'), file = get<HTMLInputElement>('input[type=file]')
  const size = get<HTMLSelectElement>('.ps-pixel-size'), nameInput = get<HTMLInputElement>('.ps-prop-name')
  const saveButton = get<HTMLButtonElement>('.ps-store-prop'), cameraButton = get<HTMLButtonElement>('.ps-camera-on')
  const brushes = get('.ps-brushes'), boxOutline = get('.ps-cut-box'), boxFill = get<HTMLButtonElement>('.ps-box-fill')
  const cutToggle = get<HTMLButtonElement>('.ps-cut-toggle')
  const backgroundGuide = get<HTMLCanvasElement>('.ps-background-guide')
  const outlineGuide = get('.ps-outline-guide'), outlineStart = get('.ps-outline-start'), outlinePoint = get('.ps-outline-point')
  const outlinePaths = [...outlineGuide.querySelectorAll('polygon, polyline')]
  const outlineCloseLine = outlineGuide.querySelector('.ps-outline-close-line')!
  const outlineNextLine = outlineGuide.querySelector('.ps-outline-next-line')!
  const compareShot = get<HTMLButtonElement>('.ps-compare-shot'), compareReset = get<HTMLButtonElement>('.ps-compare-reset')
  const compareLevel = get<HTMLInputElement>('.ps-compare-level input')
  const outlineApply = get<HTMLButtonElement>('.ps-outline-apply'), outlineUndo = get<HTMLButtonElement>('.ps-outline-undo')
  const snapshot = document.createElement('canvas')
  const source = snapshot.getContext('2d', { willReadFrequently: true })!, display = canvas.getContext('2d')!
  let frame: ImageData | null = null, mask: Uint8Array | null = null, sprite: StudioSprite | null = null
  let live = false, requesting = false, sourceToken = 0, sequence = 0, painting: number | null = null
  let brush: Brush = 'pick', worker: Worker | null = null, ready = false, busy = false, workerTimer = 0
  let queued: CutRequest | null = null, pending: CutRequest | null = null, analyzing = false
  let region: CutBox | undefined, boxDrag: { id: number; start: CutPoint } | null = null
  let background: ImageData | null = null, comparison: StudioComparison | null = null, comparePoint: CutPoint | undefined
  let outline: CutPoint[] = [], tracing: number | null = null, outlinePointer: CutPoint | null = null
  const camera = createStudioCamera(video, () => { live = false; background = null; render(); setNote('카메라 연결이 끊겼어요. 다시 켜거나 사진을 가져오세요.') })
  const setNote = (message: string) => { note.textContent = message }

  function ratio(width: number, height: number) { view.style.setProperty('--capture-aspect', String(width / height)) }
  function render() {
    video.hidden = !live
    canvas.hidden = !frame
    empty.hidden = !!frame || live
    center.hidden = (!frame && !live) || (brush !== 'pick' && brush !== 'box')
    brushes.hidden = !frame && !live
    cutToggle.hidden = !frame && !live
    dialog.toggleAttribute('data-has-sprite', !!sprite)
    for (const button of brushes.querySelectorAll<HTMLButtonElement>('[data-brush="add"],[data-brush="erase"]')) button.hidden = !frame
    boxFill.hidden = !region
    backgroundGuide.hidden = !live || !background || brush !== 'compare'
    get('.ps-compare-tools').hidden = brush !== 'compare'
    compareShot.hidden = !live
    compareShot.disabled = requesting
    compareShot.textContent = background ? '2. 소품 올리고 찍기' : '1. 배경만 찍기'
    compareReset.hidden = !background
    compareReset.textContent = live ? '배경 다시 찍기' : '배경부터 다시 찍기'
    get('.ps-compare-level').hidden = !comparison
    get('.ps-outline-tools').hidden = brush !== 'outline'
    updateOutlineGuide()
    outlineApply.disabled = outline.length < 3
    outlineUndo.disabled = !outline.length
    cameraButton.disabled = requesting
    cameraButton.textContent = requesting ? '연결 중…' : live || frame ? '카메라로 다시 찍기' : '카메라 켜기'
    preview.hidden = !sprite
    get('.ps-sprite-preview span').hidden = !!sprite
    saveButton.disabled = !sprite || analyzing || (brush === 'outline' && outline.length > 0)
  }

  function redraw() {
    if (!frame || !mask) return
    const pixels = new Uint8ClampedArray(frame.data)
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) continue
      pixels[i * 4] = pixels[i * 4] * .46 + 19
      pixels[i * 4 + 1] = pixels[i * 4 + 1] * .46 + 24
      pixels[i * 4 + 2] = pixels[i * 4 + 2] * .46 + 31
    }
    display.putImageData(new ImageData(pixels, frame.width, frame.height), 0, 0)
    sprite = makeStudioSprite(frame, mask, Number(size.value))
    if (sprite) drawStudioSprite(preview, sprite)
    render()
  }

  function stopWorker() {
    clearTimeout(workerTimer)
    worker?.terminate()
    worker = queued = pending = null
    ready = busy = false
    if (analyzing) {
      analyzing = false
      render()
      setNote(sprite ? '선택된 부분을 확인하거나 붓으로 다듬으세요.' : '윤곽을 찾기 어려워요. 사물 범위를 지정하거나 영역 더하기를 사용하세요.')
    }
  }

  function startWorker() {
    if (worker) return
    try {
      const current = new Worker(publicAsset('vision/pixel-studio-worker.js'), { name: 'Pixel Studio cutout' })
      worker = current
      workerTimer = window.setTimeout(stopWorker, 18000)
      current.onmessage = ({ data }) => {
        if (worker !== current) return
        clearTimeout(workerTimer)
        if (data.type === 'ready') { ready = true; dispatch(); return }
        if (!data.id) { stopWorker(); return }
        const request = pending
        pending = null
        busy = false
        if (request && data.id === sequence && frame && dialog.open) {
          const next = data.type === 'mask' ? refineStudioMask(frame, request.point, data.results, request.region) : null
          analyzing = false
          if (next) { mask = next; redraw() } else render()
          setNote(next ? '윤곽을 찾았어요. 미리보기를 확인하고 필요한 부분을 다듬으세요.'
            : sprite ? '선택된 부분을 확인하세요. 잘못 잘렸다면 사물 범위를 지정하거나 붓으로 다듬으세요.'
            : '윤곽을 찾기 어려워요. 사물 범위를 지정하거나 영역 더하기를 사용하세요.')
        }
        dispatch()
      }
      current.onerror = event => { event.preventDefault(); if (worker === current) stopWorker() }
      current.postMessage({ type: 'init' })
    } catch { stopWorker() }
  }

  function dispatch() {
    if (!worker || !ready || busy || !queued || !frame) return
    const task = worker, request = queued
    queued = null
    pending = request
    busy = true
    workerTimer = window.setTimeout(stopWorker, request.region ? 22000 : 8000)
    void createImageBitmap(snapshot).then(image => {
      if (task !== worker || request.id !== sequence || !dialog.open) {
        image.close()
        if (task === worker) { clearTimeout(workerTimer); pending = null; busy = false; dispatch() }
        return
      }
      try { task.postMessage({ type: 'segment', ...request, image }, [image]) }
      catch { image.close(); stopWorker() }
    }).catch(() => { if (task === worker) stopWorker() })
  }

  function resetCapture() {
    background = comparison = null
    comparePoint = undefined
    outline = []
    outlinePointer = null
    tracing = null
    compareLevel.value = '25'
    closeCutTools()
  }

  function closeCutTools() {
    cutToggle.setAttribute('aria-expanded', 'false')
    dialog.removeAttribute('data-cut-tools')
  }
  cutToggle.onclick = () => {
    const opened = dialog.toggleAttribute('data-cut-tools')
    cutToggle.setAttribute('aria-expanded', String(opened))
  }

  async function startCamera(mode: Brush = 'pick') {
    const token = ++sourceToken
    sequence++
    queued = null
    analyzing = false
    region = undefined
    boxOutline.hidden = true
    resetCapture()
    requesting = true
    frame = mask = sprite = null
    live = false
    setBrush(mode)
    setNote('카메라에 연결하고 있어요.')
    render()
    if (mode === 'pick') startWorker()
    try {
      const opened = await camera.open()
      if (!opened || token !== sourceToken || !dialog.open) return
      live = true
      ratio(video.videoWidth || 4, video.videoHeight || 3)
      setNote(mode === 'compare' ? '카메라를 고정하고 소품을 치운 화면부터 찍으세요.'
        : '사물을 탭하세요. 배경이 같이 잘리면 ‘배경 비교’나 ‘윤곽 직접 따기’를 사용하세요.')
    } catch {
      if (token === sourceToken) setNote('카메라를 열 수 없어요. 권한을 확인하거나 사진을 가져오세요.')
    } finally {
      if (token === sourceToken) { requesting = false; render() }
    }
  }

  function readSnapshot(image: CanvasImageSource, width: number, height: number) {
    const scale = Math.min(1, 720 / Math.max(width, height))
    snapshot.width = Math.max(1, Math.round(width * scale))
    snapshot.height = Math.max(1, Math.round(height * scale))
    source.drawImage(image, 0, 0, snapshot.width, snapshot.height)
    return source.getImageData(0, 0, snapshot.width, snapshot.height)
  }

  function freeze(image: CanvasImageSource, width: number, height: number) {
    frame = readSnapshot(image, width, height)
    canvas.width = frame.width
    canvas.height = frame.height
    mask = new Uint8Array(frame.width * frame.height)
    sprite = null
    ratio(frame.width, frame.height)
    live = false
    camera.close()
    display.putImageData(frame, 0, 0)
    render()
  }

  function pick(point: CutPoint, area?: CutBox) {
    if (live && video.videoWidth && video.videoHeight) freeze(video, video.videoWidth, video.videoHeight)
    if (!frame) return
    comparison = background = null
    comparePoint = undefined
    outline = []
    outlinePointer = null
    region = area
    showBox(area)
    mask = seedStudioMask(frame, point, area)
    analyzing = true
    redraw()
    setNote('크기를 달리해 사물의 윤곽을 찾는 중이에요.')
    queued = { id: ++sequence, point, region, crops: studioCutCrops(frame, point, region) }
    startWorker()
    dispatch()
  }

  function showBox(area?: CutBox) {
    boxOutline.hidden = !area
    if (!frame || !area) return
    boxOutline.style.left = area.x / frame.width * 100 + '%'
    boxOutline.style.top = area.y / frame.height * 100 + '%'
    boxOutline.style.width = area.width / frame.width * 100 + '%'
    boxOutline.style.height = area.height / frame.height * 100 + '%'
  }

  function setBrush(value: Brush) {
    brush = value
    for (const button of brushes.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.brush === value))
    render()
  }

  function pointAt(event: PointerEvent) {
    const rect = view.getBoundingClientRect()
    const clamp = (value: number) => Math.max(0, Math.min(1, value))
    return {
      x: clamp((event.clientX - rect.left - view.clientLeft) / view.clientWidth),
      y: clamp((event.clientY - rect.top - view.clientTop) / view.clientHeight),
    }
  }

  function paint(point: CutPoint) {
    if (!frame || !mask) return
    sequence++
    queued = null
    analyzing = false
    comparison = null
    paintStudioMask(mask, frame.width, frame.height, point, brush === 'add' ? 1 : 0)
  }

  function updateDifference(point?: CutPoint, keepIfMissing = false) {
    if (!frame || !comparison) return
    const threshold = Number(compareLevel.value)
    const next = studioDifferenceMask(comparison, threshold, point)
    if (point && !next && keepIfMissing) { setNote('그 위치에서는 변화를 찾지 못했어요. 소품 중앙을 누르거나 제거 강도를 낮춰 보세요.'); return }
    comparePoint = point
    mask = next ?? new Uint8Array(frame.width * frame.height)
    redraw()
    setNote(sprite ? '달라진 부분을 잘라냈어요. 다른 부분을 고르려면 화면에서 소품을 누르세요.'
      : '달라진 부분을 찾지 못했어요. 제거 강도를 낮추거나 배경부터 다시 찍어 보세요.')
  }

  compareShot.onclick = () => {
    if (!live || !video.videoWidth || !video.videoHeight || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return
    if (!background) {
      background = readSnapshot(video, video.videoWidth, video.videoHeight)
      backgroundGuide.width = background.width
      backgroundGuide.height = background.height
      backgroundGuide.getContext('2d')!.putImageData(background, 0, 0)
      render()
      setNote('카메라를 그대로 두고 소품을 놓으세요. 손을 화면 밖으로 뺀 후 한 번 더 찍으세요.')
      return
    }
    freeze(video, video.videoWidth, video.videoHeight)
    comparison = compareStudioFrames(background, frame!)
    if (comparison) updateDifference()
    else setNote('두 화면의 배경이 많이 달라요. 카메라와 조명을 고정하고 배경부터 다시 찍어 주세요.')
  }
  compareReset.onclick = () => {
    if (live) {
      background = null
      render()
      setNote('소품을 치운 다음 배경만 다시 찍으세요.')
    } else void startCamera('compare')
  }
  compareLevel.oninput = () => {
    const point = comparePoint
    updateDifference(point)
    if (point && !sprite) updateDifference()
  }

  function outlineCoordinates(point: CutPoint) { return `${point.x * 1000},${point.y * 1000}` }

  function updateOutlineGuide() {
    const start = outline[0], end = outline.at(-1)
    outlineGuide.hidden = brush !== 'outline' || !(frame || live) || (!end && !outlinePointer)
    if (outlineGuide.hidden) return
    const position = (marker: HTMLElement, point?: CutPoint | null) => {
      marker.hidden = !point
      if (point) {
        marker.style.left = `${point.x * 100}%`
        marker.style.top = `${point.y * 100}%`
      }
    }
    for (const path of outlinePaths) {
      path.toggleAttribute('hidden', !end)
    }
    position(outlineStart, start)
    position(outlinePoint, outlinePointer ?? (outline.length > 1 ? end : null))
    outlineCloseLine.setAttribute('d', start && end && outline.length > 2 ? `M${outlineCoordinates(end)} L${outlineCoordinates(start)}` : '')
    outlineNextLine.setAttribute('d', end && outlinePointer && tracing === null
      ? `M${outlineCoordinates(end)} L${outlineCoordinates(outlinePointer)}` : '')
  }

  function updateOutline() {
    const points = outline.map(outlineCoordinates).join(' ')
    for (const path of outlinePaths) path.setAttribute('points', points)
    render()
  }

  function trace(point: CutPoint, force = false) {
    const previous = outline.at(-1)
    if (!force && previous && Math.hypot(point.x - previous.x, point.y - previous.y) < .007) return
    if (outline.length < 1400) outline.push(point)
  }

  function applyOutline() {
    if (!frame || outline.length < 3) return
    const next = studioOutlineMask(frame.width, frame.height, outline)
    if (!makeStudioSprite(frame, next, Number(size.value))) {
      setNote('윤곽 안쪽이 너무 작아요. 사물 바깥쪽을 따라 그려 주세요.')
      return
    }
    outline = []
    outlinePointer = null
    mask = next
    updateOutline()
    redraw()
    setNote('그린 윤곽 안쪽만 잘라냈어요. 배경이 남은 곳은 ‘영역 지우기’로 정리할 수 있어요.')
  }
  outlineApply.onclick = applyOutline
  outlineUndo.onclick = () => { outline.pop(); updateOutline() }

  view.onpointerdown = event => {
    if (event.button !== 0) return
    if (brush === 'compare') { if (comparison) updateDifference(pointAt(event), true); return }
    if (brush === 'outline') {
      if (tracing !== null) return
      if (live && video.videoWidth && video.videoHeight) freeze(video, video.videoWidth, video.videoHeight)
      if (!frame) return
      if (!outline.length) display.putImageData(frame, 0, 0)
      tracing = event.pointerId
      view.setPointerCapture(event.pointerId)
      outlinePointer = pointAt(event)
      trace(outlinePointer, true)
      updateOutline()
      return
    }
    if (brush === 'box') {
      if (live && video.videoWidth && video.videoHeight) freeze(video, video.videoWidth, video.videoHeight)
      if (!frame) return
      setBrush('box')
      boxDrag = { id: event.pointerId, start: pointAt(event) }
      view.setPointerCapture(event.pointerId)
      showBox(studioCutBox(frame, boxDrag.start, boxDrag.start))
      return
    }
    if (brush === 'pick' || live) { pick(pointAt(event)); return }
    if (!frame) return
    painting = event.pointerId
    view.setPointerCapture(event.pointerId)
    paint(pointAt(event))
    redraw()
    setNote('칠한 영역을 반영했어요.')
  }
  view.onpointermove = event => {
    if (brush === 'outline') {
      if (tracing !== null && event.pointerId !== tracing) return
      if (tracing === null && event.pointerType === 'touch') return
      outlinePointer = pointAt(event)
      if (tracing !== null) {
        const samples = event.getCoalescedEvents?.()
        for (const sample of samples?.length ? samples : [event]) trace(pointAt(sample))
        updateOutline()
      } else updateOutlineGuide()
      return
    }
    if (frame && boxDrag?.id === event.pointerId) { showBox(studioCutBox(frame, boxDrag.start, pointAt(event))); return }
    if (event.pointerId !== painting) return
    const samples = event.getCoalescedEvents?.()
    for (const sample of samples?.length ? samples : [event]) paint(pointAt(sample))
    redraw()
  }
  view.onpointerup = event => {
    if (event.pointerId === tracing) {
      const point = pointAt(event)
      trace(point)
      tracing = null
      outlinePointer = event.pointerType === 'touch' ? null : point
      updateOutline()
      return
    }
    if (!frame || boxDrag?.id !== event.pointerId) return
    const area = studioCutBox(frame, boxDrag.start, pointAt(event))
    boxDrag = null
    if (area.width < 12 || area.height < 12) {
      showBox(region)
      setNote('사물 전체를 감싸도록 드래그하세요.')
      return
    }
    pick({ x: (area.x + area.width / 2) / frame.width, y: (area.y + area.height / 2) / frame.height }, area)
  }
  view.onlostpointercapture = () => {
    painting = null
    if (tracing !== null) { tracing = null; outlinePointer = null; updateOutlineGuide() }
    if (boxDrag) { boxDrag = null; showBox(region) }
  }
  view.onpointerleave = () => {
    if (tracing !== null) return
    outlinePointer = null
    updateOutlineGuide()
  }
  view.onkeydown = event => {
    if ((event.key === 'Enter' || event.key === ' ') && (frame || live)) {
      event.preventDefault()
      if (brush === 'outline') applyOutline()
      else if (brush === 'compare') { if (live) compareShot.click(); else updateDifference({ x: .5, y: .5 }, true) }
      else if (brush === 'pick' || brush === 'box' || live) pick({ x: .5, y: .5 })
      else { paint({ x: .5, y: .5 }); redraw() }
    }
  }
  brushes.onclick = event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-brush]')
    if (!button) return
    outlinePointer = null
    setBrush(button.dataset.brush as Brush)
    if (dialog.hasAttribute('data-cut-tools')) {
      closeCutTools()
      cutToggle.focus({ preventScroll: true })
    }
    if (brush === 'box') setNote('사물 전체를 감싸도록 화면을 드래그하세요.')
    if (brush === 'compare') {
      setNote(live ? background ? '소품을 놓고 손을 뺀 다음, 한 번 더 찍으세요.' : '카메라를 고정하고 소품을 치운 화면부터 찍으세요.'
        : comparison ? '화면에서 소품을 누르거나 배경 제거 강도를 조절하세요.'
        : '배경을 비교하려면 카메라를 켜고 소품을 치운 화면부터 찍으세요.')
    }
    if (brush === 'outline') {
      sequence++
      queued = null
      analyzing = false
      region = undefined
      showBox()
      background = comparison = null
      if (frame) display.putImageData(frame, 0, 0)
      render()
      setNote('사물 테두리를 따라 점을 찍거나 드래그하세요. 실선으로 그린 부분을 확인하고 ‘윤곽 적용’을 누르세요.')
    }
    if (frame && brush !== 'outline' && mask && sprite) redraw()
  }
  boxFill.onclick = () => {
    if (!frame || !region) return
    analyzing = false
    sequence++
    queued = null
    mask = new Uint8Array(frame.width * frame.height)
    for (let y = region.y; y < region.y + region.height; y++) {
      const start = y * frame.width + region.x
      mask.fill(1, start, start + region.width)
    }
    redraw()
    setNote('지정한 사각형을 사용했어요. 영역 지우기로 배경을 다듬을 수 있어요.')
  }
  cameraButton.onclick = () => void startCamera(brush === 'compare' ? 'compare' : 'pick')
  center.onclick = () => pick({ x: .5, y: .5 })
  size.onchange = redraw
  file.onchange = () => {
    const photo = file.files?.[0]
    if (!photo) return
    file.value = ''
    const token = ++sourceToken
    sequence++
    queued = null
    analyzing = false
    region = undefined
    boxOutline.hidden = true
    resetCapture()
    camera.close()
    live = requesting = false
    frame = mask = sprite = null
    render()
    setNote('사진을 불러오는 중이에요.')
    const url = URL.createObjectURL(photo)
    const image = new Image()
    image.src = url
    void image.decode().then(() => {
      if (token !== sourceToken || !dialog.open) return
      freeze(image, image.naturalWidth, image.naturalHeight)
      setBrush('pick')
      display.putImageData(frame!, 0, 0)
      setNote('사진에서 소품으로 만들 사물을 클릭하세요.')
      startWorker()
    }).catch(() => { if (token === sourceToken) setNote('사진을 열 수 없어요. 다른 이미지 파일을 선택하세요.') })
      .finally(() => URL.revokeObjectURL(url))
  }
  get('.ps-capture-close').onclick = () => dialog.close()
  saveButton.onclick = () => {
    if (!sprite || analyzing) return
    save(sprite, nameInput.value.trim())
    dialog.close()
  }

  function cleanup() {
    sourceToken++
    sequence++
    analyzing = false
    stopWorker()
    camera.close()
    frame = mask = sprite = null
    live = requesting = false
    painting = boxDrag = null
    region = undefined
    boxOutline.hidden = true
    resetCapture()
    nameInput.value = ''
    setNote('')
    setBrush('pick')
    view.style.removeProperty('--capture-aspect')
    render()
  }
  dialog.addEventListener('close', cleanup)
  return {
    open(usingCamera: boolean) {
      cleanup()
      dialog.showModal()
      if (usingCamera) void startCamera()
    },
    close() { if (dialog.open) dialog.close(); cleanup() },
  }
}
