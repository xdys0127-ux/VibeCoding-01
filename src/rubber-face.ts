import { drawRubberDemo } from './rubber-face-demo'
import { createRubberPinch, fromFaceSpace, inFace, readRubberFace, rubberSpring, toFaceSpace } from './rubber-face-model'
import type { RubberFace, RubberPoint, RubberPose } from './rubber-face-model'
import { createRubberRenderer, projectRubberPoint, rubberProjection, unprojectRubberPoint } from './rubber-face-renderer'
import { createRubberVision } from './rubber-face-vision'
import type { RubberFeatures } from './rubber-face-vision'

type GrabKey = number | 'pointer' | 'keyboard'
type Grab = {
  anchor: RubberPoint
  target: RubberPoint
  offset: RubberPoint
  released: { time: number; offset: RubberPoint } | null
}

export function createRubberFaceExample(root: HTMLElement) {
  root.innerHTML = `<main class="rubber-page" data-mode="entry" data-camera="off" data-elastic="idle" aria-label="고무 인간">
    <div class="rubber-stage" tabindex="-1" role="group" aria-label="얼굴 늘리기. 방향키로 위치를 옮기고 스페이스로 잡거나 놓으세요.">
      <video class="rubber-video" autoplay muted playsinline hidden></video>
      <canvas class="rubber-demo" hidden></canvas>
      <div class="rubber-overlay" hidden aria-hidden="true">
        <canvas class="rubber-mask"></canvas>
      </div>
      <span class="rubber-key-focus" hidden aria-hidden="true"></span>
    </div>
    <div class="rubber-start experience-start">
      <div class="start-content">
        <h1>고무 인간</h1>
        <p class="start-description">한 손이나 양손으로 얼굴을 집어 당겨보세요.<br>손을 놓으면 고무처럼 되돌아와요.</p>
        <div class="start-actions">
          <button type="button" class="rubber-start-camera start-primary">카메라로 시작</button>
          <button type="button" class="rubber-start-demo start-secondary">카메라 없이 체험</button>
        </div>
      </div>
    </div>
    <p class="rubber-feedback" role="status"></p>
    <div class="rubber-controls">
      <button type="button" class="rubber-camera" hidden>카메라 켜기</button>
      <button type="button" class="rubber-retry" hidden>인식 재연결</button>
    </div>
  </main>`

  const $ = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const page = $('.rubber-page'), stage = $('.rubber-stage'), overlay = $('.rubber-overlay'), start = $('.rubber-start')
  const video = $<HTMLVideoElement>('.rubber-video'), demo = $<HTMLCanvasElement>('.rubber-demo')
  const startCameraButton = $<HTMLButtonElement>('.rubber-start-camera'), cameraButton = $<HTMLButtonElement>('.rubber-camera')
  const retry = $<HTMLButtonElement>('.rubber-retry'), feedback = $('.rubber-feedback'), cursor = $('.rubber-key-focus')
  const grabs = new Map<GrabKey, Grab>()
  const gesture = createRubberPinch()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let renderer: ReturnType<typeof createRubberRenderer> | null = null
  let demoFace: RubberFace | null = null, face: RubberFace | null = null, pose: RubberPose | null = null
  let stream: MediaStream | null = null, vision: ReturnType<typeof createRubberVision> | null = null
  let mode: 'entry' | 'demo' | 'camera' = 'entry', cameraState = 'off', returnToDemo = false
  let width = 1, height = 1, aspect = 1, lastFaceAt = -Infinity, lastFrame = 0, animation = 0, generation = 0
  let features: RubberFeatures | null = null
  let active = false, pointerId: number | null = null, keyPoint: RubberPoint | null = null
  const view = () => rubberProjection(width, height, aspect, mode === 'demo')
  const helpOpen = () => !!document.querySelector('#experience-tutorial[open]')
  function notice(message: string) { if (feedback.textContent !== message) feedback.textContent = message }

  function layout() {
    if (!stage.clientWidth || !stage.clientHeight) return
    width = stage.clientWidth
    height = stage.clientHeight
    renderer?.resize(width, height)
    const size = rubberProjection(width, height, 1, true).scale
    demo.style.width = demo.style.height = `${size}px`
  }
  new ResizeObserver(layout).observe(stage)

  function prepare() {
    if (renderer) return true
    try {
      renderer = createRubberRenderer($<HTMLCanvasElement>('.rubber-mask'))
      layout()
      return true
    } catch {
      notice('얼굴 효과를 표시하려면 브라우저에서 WebGL을 사용할 수 있어야 해요.')
      return false
    }
  }

  function setMode(next: typeof mode) {
    mode = next
    page.dataset.mode = next
    start.hidden = next !== 'entry'
    video.hidden = next !== 'camera'
    demo.hidden = next !== 'demo'
    stage.tabIndex = next === 'entry' ? -1 : 0
    cameraButton.hidden = next === 'entry'
  }

  function setCamera(state: string) {
    cameraState = state
    page.dataset.camera = state
    const requesting = state === 'requesting'
    startCameraButton.disabled = requesting
    startCameraButton.textContent = requesting ? '카메라 연결 중…' : '카메라로 시작'
    cameraButton.textContent = stream || requesting ? '카메라 끄기' : '카메라 켜기'
    retry.hidden = state !== 'unavailable' && state !== 'partial'
  }

  function updateGrabState() {
    overlay.hidden = !grabs.size
    const held = Array.from(grabs.values()).some(grab => !grab.released)
    const elastic = held ? 'held' : grabs.size ? 'returning' : 'idle'
    if (page.dataset.elastic !== elastic) page.dataset.elastic = elastic
  }

  function clearGrabs() {
    grabs.clear()
    updateGrabState()
    renderer?.clear()
    const id = pointerId
    pointerId = null
    if (id !== null && stage.hasPointerCapture(id)) stage.releasePointerCapture(id)
  }

  function clearTracking() {
    face = pose = null
    lastFaceAt = -Infinity
    gesture.reset()
    clearGrabs()
    keyPoint = null
    cursor.hidden = true
  }

  function showDemo() {
    clearTracking()
    aspect = 1
    demoFace ??= drawRubberDemo(demo)
    face = demoFace
    pose = face.pose
    setMode('demo')
    notice('얼굴을 누른 채 움직이고 놓아보세요.')
    stage.focus({ preventScroll: true })
  }

  function stopCamera() {
    generation++
    vision?.close()
    vision = null
    const local = stream
    stream = null
    local?.getTracks().forEach(track => track.stop())
    video.pause()
    video.srcObject = null
    features = null
    clearTracking()
    setCamera('off')
    if (mode === 'camera') {
      if (returnToDemo) showDemo()
      else setMode('entry')
    } else if (mode === 'demo') showDemo()
  }

  function updateFeatures(available: RubberFeatures) {
    if (features?.face === available.face && features.hands === available.hands) return
    features = available
    if (!available.face) {
      clearTracking()
      setCamera('unavailable')
      notice('얼굴 인식을 불러오지 못했어요. 인식 재연결을 눌러주세요.')
    } else if (!available.hands) {
      releaseHands()
      setCamera('partial')
      notice('얼굴을 화면에 맞춘 뒤 마우스나 터치로 당겨보세요. 손 인식을 다시 연결할 수도 있어요.')
    } else {
      setCamera('live')
      notice('얼굴을 화면에 맞춰주세요.')
    }
  }

  function begin(key: GrabKey, point: RubberPoint) {
    if (!face || !pose || grabs.has(key) || grabs.size >= 2 || helpOpen() || !inFace(point, face.outline)) return false
    if (mode === 'camera' && performance.now() - lastFaceAt >= 320) return false
    const anchor = toFaceSpace(point, pose)
    // Two grips need separate patches of the face to pull against.
    if (Array.from(grabs.values()).some(grab => Math.hypot(grab.anchor.x - anchor.x, grab.anchor.y - anchor.y) < .12)) return false
    grabs.set(key, { anchor, target: point, offset: { x: 0, y: 0 }, released: null })
    updateGrabState()
    notice('')
    return true
  }

  function release(key: GrabKey) {
    const grab = grabs.get(key)
    if (!grab || grab.released) return
    grab.released = { time: performance.now(), offset: grab.offset }
    updateGrabState()
  }

  function releaseHands() {
    gesture.reset()
    for (const key of grabs.keys()) if (typeof key === 'number') release(key)
  }

  function move(key: GrabKey, point: RubberPoint) {
    const grab = grabs.get(key)
    if (grab && !grab.released) grab.target = point
  }

  function connectVision(token: number) {
    vision?.close()
    clearTracking()
    features = null
    const loading = () => {
      features = null
      releaseHands()
      setCamera('loading')
      notice('얼굴과 손 인식을 준비하고 있어요…')
    }
    loading()
    vision = createRubberVision({
      loading,
      ready: updateFeatures,
      unavailable: () => updateFeatures({ face: false, hands: false }),
      result(result, ratio) {
        if (token !== generation || !stream) return
        updateFeatures(result.available)
        if (!result.available.face) return
        const now = performance.now()
        if (Math.abs(ratio - aspect) > .012) clearTracking()
        aspect = ratio
        const next = readRubberFace(result.face, aspect)
        if (next) {
          const smooth = (a: RubberPoint, b: RubberPoint) => ({ x: a.x + (b.x - a.x) * .68, y: a.y + (b.y - a.y) * .68 })
          pose = pose ? { origin: smooth(pose.origin, next.pose.origin), axis: smooth(pose.axis, next.pose.axis) } : next.pose
          face = next
          lastFaceAt = now
          if (!grabs.size && result.available.hands) notice('얼굴 위에서 엄지와 검지를 모아 당겨보세요.')
        }
        if (!result.available.hands || helpOpen()) return
        for (const event of gesture.update(result.hands, aspect, now)) {
          if (event.type === 'release') release(event.id)
          else if (event.type === 'move') move(event.id, event.point)
          else if (next) begin(event.id, event.point)
        }
      },
    })
  }

  async function startCamera() {
    if (!active || cameraState === 'requesting' || stream || !prepare()) return
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      notice('카메라를 켜려면 localhost 또는 HTTPS에서 열어주세요.')
      return
    }
    const token = ++generation
    setCamera('requesting')
    notice('카메라 권한을 확인하고 있어요…')
    let local: MediaStream | null = null
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 },
      } })
      if (token !== generation || !active || document.hidden) {
        local.getTracks().forEach(track => track.stop())
        return
      }
      stream = local
      video.srcObject = local
      await video.play()
      if (token !== generation) return
      returnToDemo = mode === 'demo'
      aspect = video.videoWidth / Math.max(1, video.videoHeight)
      setMode('camera')
      connectVision(token)
      stage.focus({ preventScroll: true })
      local.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (token === generation) { stopCamera(); notice('카메라 연결이 끝났어요. 카메라를 다시 켤 수 있어요.') }
      }, { once: true })
    } catch (error) {
      local?.getTracks().forEach(track => track.stop())
      if (token !== generation) return
      stopCamera()
      notice(error instanceof DOMException && error.name === 'NotAllowedError'
        ? '카메라 권한을 허용하거나 카메라 없이 체험해 보세요.'
        : '카메라를 연결하지 못했어요. 카메라 없이도 체험할 수 있어요.')
    }
  }

  const pointerPoint = (event: PointerEvent) => {
    const bounds = stage.getBoundingClientRect()
    return unprojectRubberPoint({ x: event.clientX - bounds.left, y: event.clientY - bounds.top }, view())
  }
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !begin('pointer', pointerPoint(event))) return
    keyPoint = null
    cursor.hidden = true
    pointerId = event.pointerId
    stage.setPointerCapture(pointerId)
    stage.focus({ preventScroll: true })
  })
  stage.addEventListener('pointermove', event => {
    if (event.pointerId === pointerId) move('pointer', pointerPoint(event))
  })
  const pointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return
    pointerId = null
    release('pointer')
  }
  stage.addEventListener('pointerup', pointerEnd)
  stage.addEventListener('pointercancel', pointerEnd)
  stage.addEventListener('lostpointercapture', pointerEnd)

  stage.addEventListener('keydown', event => {
    if (!face || mode === 'entry') return
    const directions: Record<string, RubberPoint> = {
      ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 },
    }
    const direction = directions[event.key]
    if (direction) {
      event.preventDefault()
      keyPoint ??= grabs.get('keyboard')?.target ?? face.pose.origin
      const projection = view()
      const keyScreen = projectRubberPoint(keyPoint, projection)
      keyPoint = unprojectRubberPoint({
        x: Math.max(10, Math.min(width - 10, keyScreen.x + direction.x * 12)),
        y: Math.max(10, Math.min(height - 10, keyScreen.y + direction.y * 12)),
      }, projection)
      move('keyboard', keyPoint)
    } else if (event.code === 'Space' || event.key === 'Enter') {
      event.preventDefault()
      if (event.repeat) return
      keyPoint ??= face.pose.origin
      if (grabs.has('keyboard')) release('keyboard')
      else begin('keyboard', keyPoint)
    } else if (event.key === 'Escape') release('keyboard')
  })
  stage.addEventListener('blur', () => { keyPoint = null; cursor.hidden = true; release('keyboard') })
  startCameraButton.addEventListener('click', () => void startCamera())
  $('.rubber-start-demo').addEventListener('click', () => { if (prepare()) { stopCamera(); showDemo() } })
  cameraButton.addEventListener('click', () => {
    if (stream || cameraState === 'requesting') {
      stopCamera()
      if (mode === 'entry') { notice(''); startCameraButton.focus() }
    } else void startCamera()
  })
  retry.addEventListener('click', () => { if (stream) connectVision(generation) })

  function render(now: number) {
    if (!active) return
    animation = requestAnimationFrame(render)
    const elapsed = Math.min(40, lastFrame ? now - lastFrame : 16)
    lastFrame = now
    if (mode === 'entry') return
    if (helpOpen()) { gesture.reset(); for (const key of grabs.keys()) release(key) }
    else vision?.detect(video, now)
    if (mode === 'camera' && face && now - lastFaceAt > 390) {
      gesture.reset()
      if (grabs.size) for (const key of grabs.keys()) release(key)
      else {
        face = pose = null
        if (cameraState === 'live') notice('얼굴을 화면에 맞춰주세요.')
      }
    }
    const projection = view()
    if (keyPoint && document.activeElement === stage && face) {
      const point = projectRubberPoint(keyPoint, projection)
      cursor.hidden = false
      cursor.style.transform = `translate(${point.x}px, ${point.y}px)`
    } else cursor.hidden = true
    if (!grabs.size || !face || !pose) return
    const pulls = []
    for (const [key, grab] of grabs) {
      let influence = 1
      if (grab.released) {
        const time = (now - grab.released.time) / 1000
        if (time > .66 || (time > .25 && Math.hypot(grab.released.offset.x, grab.released.offset.y) * projection.scale < 2)) {
          grabs.delete(key)
          continue
        }
        grab.offset = rubberSpring(grab.released.offset, time, reduced.matches)
        influence = Math.max(0, 1 - time / .60)
      } else {
        const rest = fromFaceSpace(grab.anchor, pose)
        const amount = typeof key === 'number' ? 1 - Math.exp(-elapsed / 23) : 1
        grab.offset = {
          x: grab.offset.x + (grab.target.x - rest.x - grab.offset.x) * amount,
          y: grab.offset.y + (grab.target.y - rest.y - grab.offset.y) * amount,
        }
      }
      pulls.push({ anchor: grab.anchor, offset: grab.offset, influence })
    }
    if (!grabs.size) {
      clearGrabs()
      if (mode === 'demo') notice('얼굴을 누른 채 움직이고 놓아보세요.')
      else if (cameraState === 'partial') notice('마우스나 터치로 당기거나 손 인식을 다시 연결하세요.')
      return
    }
    renderer?.draw(mode === 'demo' ? demo : video, face, pose, projection, pulls)
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (stream || cameraState === 'requesting')) { stopCamera(); notice('') }
    if (document.hidden && grabs.size) clearGrabs()
  })
  return {
    setActive(value: boolean) {
      active = value
      if (value) {
        layout()
        if (!animation) animation = requestAnimationFrame(render)
      } else {
        cancelAnimationFrame(animation)
        animation = lastFrame = 0
        stopCamera()
        setMode('entry')
        notice('')
      }
    },
  }
}
