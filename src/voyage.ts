import { createRubberVision } from './rubber-face-vision'
import { createWaterHandDetector } from './water-hand-detector'
import { createVoyageDepartureGesture, createVoyageGesture } from './voyage-gestures'
import { createVoyagePhoto } from './voyage-photo'
import { voyageStamp, voyageWheel } from './voyage-pixels'
import {
  createVoyage, limitVoyage, readVoyageStamps, voyageAngle, voyageBearing, voyageDistance, voyageIslands, voyageLimit, voyageStampKey,
} from './voyage-world'
import type { VoyageIsland } from './voyage-world'
import type { createVoyageScene } from './voyage-scene'

const steeringKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyV'])
const degrees = (radians: number) => (Math.round(radians * 180 / Math.PI) + 360) % 360
const angleLabel = (angle: number) => String(degrees(angle)).padStart(3, '0') + '°'
const compass = ['북', '북동', '동', '남동', '남', '남서', '서', '북서']
const mapPoint = (position: number) => 50 + position / (voyageLimit * 2.08) * 100

export function createVoyageExample(root: HTMLElement) {
  root.innerHTML = `
    <main class="voyage-page" data-phase="ready" data-view="third" aria-label="픽셀 항해">
      <canvas class="voyage-scene" aria-hidden="true"></canvas>
      <div class="voyage-start experience-start">
        <div class="start-content">
          <h1>픽셀 항해</h1>
          <p class="start-description">키를 돌려 일곱 섬을 항해하세요. 도장을 모두 모으면 해적 사진관이 열려요.</p>
          <div class="start-actions">
            <button type="button" class="voyage-start-camera start-primary">카메라로 출항</button>
            <button type="button" class="voyage-start-play start-secondary">카메라 없이 출항</button>
          </div>
        </div>
      </div>
      <div class="voyage-hud" hidden>
        <section class="voyage-chart" aria-labelledby="voyage-chart-title">
          <header><h2 id="voyage-chart-title">항해 지도</h2><span aria-label="위쪽이 북쪽">↑ N</span></header>
          <div class="voyage-map">
            <div class="voyage-map-bounds" aria-hidden="true"></div>
            <span class="voyage-map-boat" aria-hidden="true"></span>
          </div>
          <div class="voyage-course"><span class="voyage-course-dot"></span><span class="voyage-course-name"></span></div>
        </section>
        <div class="voyage-instruments">
          <div class="voyage-heading" aria-label="현재 방향"><span class="voyage-compass-needle" aria-hidden="true">◆</span><strong class="voyage-bearing"></strong><span class="voyage-direction"></span></div>
          <div class="voyage-speed" aria-label="항해 상태"></div>
          <div class="voyage-guide" hidden><span class="voyage-guide-arrow" aria-hidden="true">↑</span><span class="voyage-distance"></span></div>
        </div>
        <div class="voyage-journal">
          <button class="voyage-passport" type="button" aria-haspopup="dialog">
            <span><strong>항해 일지</strong><b class="voyage-count"></b></span>
            <span class="voyage-mini-stamps" aria-hidden="true"></span>
          </button>
          <button class="voyage-open-photo" type="button" hidden>해적 사진관</button>
        </div>
        <div class="voyage-wheel" hidden aria-label="키를 잡고 돌려 배의 방향을 바꾸세요" role="group"></div>
        <section class="voyage-arrival" aria-labelledby="voyage-arrived-title" hidden>
          <div class="voyage-arrival-top" aria-live="polite"><div class="voyage-arrival-mark" aria-hidden="true"></div><div><p class="voyage-arrival-label"></p><h2 id="voyage-arrived-title"></h2></div></div>
          <p class="voyage-island-description"></p>
          <p class="voyage-departure-hint" hidden>한 손바닥을 펴서 다시 출항하세요.</p>
          <div class="voyage-arrival-actions">
            <button type="button" class="voyage-continue">항해 계속 <span aria-hidden="true">→</span></button>
            <button type="button" class="voyage-arrival-photo" hidden>해적 사진관</button>
          </div>
        </section>
        <div class="voyage-controls" role="group" aria-label="배 조작">
          <button class="voyage-turn-left" type="button" aria-label="왼쪽으로 조타" aria-keyshortcuts="ArrowLeft A">←</button>
          <button class="voyage-sail" type="button" aria-keyshortcuts="ArrowUp ArrowDown W S"></button>
          <button class="voyage-turn-right" type="button" aria-label="오른쪽으로 조타" aria-keyshortcuts="ArrowRight D">→</button>
          <span class="voyage-control-divider" aria-hidden="true"></span>
          <div class="voyage-view-toggle" role="group" aria-label="시점">
            <button type="button" data-view="first" aria-keyshortcuts="V">1인칭</button>
            <button type="button" data-view="third">3인칭</button>
          </div>
          <button class="voyage-camera" type="button" aria-pressed="false"></button>
        </div>
      </div>
      <div class="voyage-camera-preview">
        <video autoplay playsinline muted></video>
        <span class="voyage-preview-caption"></span>
      </div>
      <p class="voyage-feedback" role="status"></p>
      <div class="voyage-help"></div>
      <dialog class="voyage-log" aria-labelledby="voyage-log-title">
        <div class="voyage-log-header"><div><h2 id="voyage-log-title">항해 일지</h2><p class="voyage-log-progress"></p></div><button class="voyage-log-close" type="button" aria-label="항해 일지 닫기">×</button></div>
        <ol class="voyage-log-list"></ol>
        <footer class="voyage-log-actions"><button class="voyage-restart" type="button">도장 지우고 다시 시작</button></footer>
      </dialog>
      <section class="voyage-photo" aria-labelledby="voyage-photo-title" hidden>
        <header><div><h2 id="voyage-photo-title">해적 사진관</h2><p>주먹을 쥔 한 손을 얼굴 옆에 들면 후크가 나타나요.</p></div><button class="voyage-photo-close" type="button" aria-label="사진관 닫기">×</button></header>
        <div class="voyage-photo-area">
          <div class="voyage-photo-stage">
            <canvas class="voyage-photo-canvas" aria-label="해적 소품이 합성된 카메라 영상"></canvas>
            <img class="voyage-photo-still" alt="촬영한 해적 사진" hidden>
            <p class="voyage-photo-notice" role="status"></p>
          </div>
        </div>
        <div class="voyage-photo-actions">
          <button class="voyage-photo-camera" type="button" hidden>카메라 다시 연결</button>
          <button class="voyage-shutter" type="button" disabled>사진 찍기</button>
          <button class="voyage-retake" type="button" hidden>다시 찍기</button>
          <a class="voyage-save" download="pixel-voyage-pirate.png" hidden>PNG 저장</a>
        </div>
      </section>
    </main>`

  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`.voyage-${name}`)!
  const page = $('page'), sceneCanvas = $<HTMLCanvasElement>('scene'), hud = $('hud'), log = $<HTMLDialogElement>('log')
  const wheelArea = $('wheel'), wheel = voyageWheel(), video = root.querySelector<HTMLVideoElement>('video')!
  const photoCanvas = $<HTMLCanvasElement>('photo-canvas'), photo = createVoyagePhoto(photoCanvas)
  const shutter = $<HTMLButtonElement>('shutter'), still = $<HTMLImageElement>('photo-still'), save = $<HTMLAnchorElement>('save')
  const preview = $('camera-preview'), course = $('course-name'), guide = $('guide')
  const arrival = $('arrival'), departureHint = $('departure-hint')
  const mapBoat = $('map-boat'), sail = $<HTMLButtonElement>('sail'), camera = $<HTMLButtonElement>('camera')
  const voyage = createVoyage(), { ship } = voyage, gesture = createVoyageGesture(), keys = new Set<string>()
  const departureGesture = createVoyageDepartureGesture()
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stamps = (() => { try { return readVoyageStamps(localStorage.getItem(voyageStampKey)) } catch { return readVoyageStamps(null) } })()
  let target: VoyageIsland | null = voyageIslands.find(island => !stamps.has(island.id)) ?? null
  let active = false, phase: 'ready' | 'sailing' | 'photo' = 'ready', view: 'first' | 'third' = 'third'
  let scene: ReturnType<typeof createVoyageScene> | null = null, sceneLoading = false, webGLFailed = false
  let hands: ReturnType<typeof createWaterHandDetector> | null = null, face: ReturnType<typeof createRubberVision> | null = null
  let stream: MediaStream | null = null, requesting = false, cameraVersion = 0, hadCamera = false
  let cameraState = '', visionMessage = '', photoFeatures = false, handValue: number | null = null, handAt = 0
  let animation = 0, last = 0, wheelTurn = 0, shot = '', photoVersion = 0
  let drag: { pointer: number; angle: number; rotation: number } | null = null
  let held: { pointer: number; direction: number; at: number } | null = null
  let capturing = false
  wheelArea.append(wheel)

  const chartNodes = voyageIslands.map(island => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'voyage-map-island'
    button.dataset.island = island.id
    button.title = island.name
    button.setAttribute('aria-label', island.name + ' 방향 표시')
    button.style.left = mapPoint(island.x) + '%'
    button.style.top = mapPoint(island.z) + '%'
    button.style.setProperty('--island', island.color)
    button.addEventListener('click', () => chooseTarget(target === island ? null : island))
    $('map').append(button)
    const mini = voyageStamp(island.id, island.color)
    $('mini-stamps').append(mini)
    const entry = document.createElement('li')
    const entryIcon = voyageStamp(island.id, '#915234')
    const entryText = document.createElement('div')
    const name = document.createElement('strong'), description = document.createElement('small')
    name.textContent = island.name
    entryText.append(name, description)
    entry.append(entryIcon, entryText)
    $('log-list').append(entry)
    return { island, button, mini, entry, description }
  })

  function setText(element: HTMLElement, value: string) {
    if (element.textContent !== value) element.textContent = value
  }
  const notice = (message: string) => setText($('feedback'), message)
  const photoNotice = (message: string) => setText($('photo-notice'), message)
  const helpOpen = () => !!document.querySelector('#experience-tutorial[open]')
  const voyagePaused = () => helpOpen() || log.open

  function chooseTarget(island: VoyageIsland | null) {
    target = island
    updateChart()
  }

  function updateChart() {
    const eligible = stamps.size === voyageIslands.length
    $('count').textContent = `${stamps.size} / ${voyageIslands.length}`
    $('log-progress').textContent = eligible ? '일곱 섬의 도장을 모두 모았어요.' : `섬 도장 ${stamps.size} / ${voyageIslands.length}`
    $('open-photo').hidden = !eligible
    $('arrival-photo').hidden = !eligible
    course.textContent = target?.name ?? '목적지 선택'
    $('course-dot').style.background = target?.color ?? 'transparent'
    guide.hidden = !target
    for (const { island, button, mini, entry, description } of chartNodes) {
      const stamped = stamps.has(island.id)
      button.dataset.stamped = String(stamped)
      button.setAttribute('aria-pressed', String(island === target))
      mini.dataset.stamped = entry.dataset.stamped = String(stamped)
      description.textContent = stamped ? island.description : '미방문'
    }
  }

  function updateInstruments() {
    setText($('bearing'), angleLabel(ship.heading))
    setText($('direction'), compass[Math.round(degrees(ship.heading) / 45) % compass.length])
    setText($('speed'), ship.sailing ? (ship.speed * 1.42).toFixed(1) + ' kn' : '정박')
    mapBoat.style.transform = `translate(-50%,-50%) rotate(${ship.heading}rad)`
    mapBoat.style.left = mapPoint(ship.x) + '%'
    mapBoat.style.top = mapPoint(ship.z) + '%'
    if (target) {
      $('guide-arrow').style.transform = `rotate(${voyageAngle(voyageBearing(ship, target) - ship.heading)}rad)`
      setText($('distance'), `${Math.ceil(voyageDistance(ship, target))} m`)
    }
  }

  function setSailing(next: boolean) {
    ship.sailing = next
    sail.textContent = next ? '닻 내리기' : '돛 펴기'
    sail.setAttribute('aria-pressed', String(next))
  }

  function setView(next: typeof view) {
    if (view !== next) {
      resetSteering()
      departureGesture.reset()
    }
    view = next
    page.dataset.view = next
    wheelArea.hidden = phase !== 'sailing' || next !== 'first'
    for (const button of root.querySelectorAll<HTMLButtonElement>('.voyage-view-toggle button')) {
      button.setAttribute('aria-pressed', String(button.dataset.view === next))
    }
  }

  function resetSteering() {
    keys.clear()
    drag = held = null
    handValue = null
    gesture.reset()
  }

  function connectVision() {
    hands?.close()
    face?.close()
    hands = face = null
    photo.reset()
    photoFeatures = false
    gesture.reset()
    departureGesture.reset()
    handValue = null
    visionMessage = ''
    if (!stream) return
    cameraState = 'loading'
    if (phase === 'photo') {
      face = createRubberVision({
        loading: () => setRecognition('loading', '해적 소품 인식 준비 중…'),
        ready: available => {
          photoFeatures = available.face
          setRecognition(available.face && available.hands ? 'ready' : 'unavailable',
            available.face ? (available.hands ? '' : '손 인식을 연결하지 못했어요.') : '얼굴 인식을 연결하지 못했어요.')
        },
        result: ({ face: points, hands: detected, available }) => {
          if (!available.face || !available.hands) {
            photoFeatures = available.face
            setRecognition('unavailable', available.face ? '손 인식을 연결하지 못했어요.' : '얼굴 인식을 연결하지 못했어요.')
          }
          photo.update(points, detected.map(hand => hand.points), performance.now())
        },
        unavailable: () => {
          photoFeatures = false
          photo.reset()
          setRecognition('unavailable', '해적 소품 인식을 연결하지 못했어요.')
        },
      })
    } else {
      hands = createWaterHandDetector({
        ready: () => setRecognition('ready', ''),
        recovering: () => {
          departureGesture.reset()
          setRecognition('loading', '손 인식 재연결 중…')
        },
        unavailable: () => {
          gesture.reset()
          departureGesture.reset()
          handValue = null
          setRecognition('unavailable', '손 인식에 연결할 수 없어요.')
          notice('손 인식에 연결할 수 없어요. 키보드나 터치로 항해하거나 카메라를 다시 연결해 주세요.')
        },
        result: ({ landmarks }) => {
          if (!active || document.hidden || phase !== 'sailing' || view !== 'first' || voyagePaused()) return
          handAt = performance.now()
          const aspect = video.videoWidth / video.videoHeight
          handValue = gesture.update(landmarks, aspect)
          if (departureGesture.update(landmarks, aspect, handAt, !arrival.hidden)) depart()
        },
      })
    }
    updateCamera()
  }

  function setRecognition(state: string, message: string) {
    cameraState = state
    visionMessage = message
    updateCamera()
  }

  function updateCamera() {
    const label = stream || requesting ? '카메라 끄기' : '카메라 켜기'
    setText(camera, label)
    camera.setAttribute('aria-label', label)
    camera.setAttribute('aria-pressed', String(!!stream))
    const showPreview = !!stream && phase === 'sailing' && view === 'first'
    preview.classList.toggle('is-live', showPreview)
    departureHint.hidden = !showPreview || cameraState !== 'ready'
    updatePreview()
    $('photo-camera').hidden = phase !== 'photo' || requesting || (!!stream && cameraState !== 'unavailable') || !!shot
    if (phase === 'photo' && requesting) photoNotice('카메라 연결 중…')
  }

  function updatePreview() {
    setText($('preview-caption'), cameraState === 'loading' ? '손 인식 준비 중' : cameraState === 'unavailable' ?
      '손 인식 끊김' : !arrival.hidden ? '정박 중' : handValue === null ? '키를 잡듯 손을 쥐세요' : '손으로 조타 중')
  }

  function stopCamera() {
    cameraVersion++
    requesting = false
    cameraState = visionMessage = ''
    handValue = null
    departureGesture.reset()
    hands?.close()
    face?.close()
    hands = face = null
    const previous = stream
    stream = null
    previous?.getTracks().forEach(track => track.stop())
    video.srcObject = null
    photo.reset()
    photoFeatures = false
    shutter.disabled = true
    updateCamera()
  }

  async function turnOnCamera() {
    if (!active || requesting) return
    if (stream) { connectVision(); return }
    const version = ++cameraVersion
    requesting = true
    notice('')
    updateCamera()
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('secure context required')
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false })
      if (version !== cameraVersion || !active) { next.getTracks().forEach(track => track.stop()); return }
      stream = next
      video.srcObject = next
      next.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (stream !== next) return
        stopCamera()
        const message = '카메라 연결이 끊겼어요. 다시 연결해 주세요.'
        if (phase === 'photo') photoNotice(message)
        else notice(message)
      }, { once: true }))
      await video.play()
      if (version !== cameraVersion) return
      requesting = false
      connectVision()
    } catch {
      if (version !== cameraVersion) return
      stopCamera()
      const message = !navigator.mediaDevices?.getUserMedia ? '카메라를 사용하려면 HTTPS로 접속해 주세요.' :
        '카메라에 연결하지 못했어요. 브라우저의 카메라 권한을 확인해 주세요.'
      if (phase === 'photo') photoNotice(message)
      else notice(message)
    }
  }

  function dock(island: VoyageIsland) {
    setSailing(false)
    ship.speed = 0
    resetSteering()
    const fresh = !stamps.has(island.id)
    if (fresh) {
      stamps.add(island.id)
      try { localStorage.setItem(voyageStampKey, JSON.stringify([...stamps])) } catch { /* Keep stamps for the current session. */ }
    }
    if (target === island || !target) {
      target = voyageIslands.filter(candidate => !stamps.has(candidate.id))
        .sort((a, b) => voyageDistance(ship, a) - voyageDistance(ship, b))[0] ?? null
    }
    root.querySelector('#voyage-arrived-title')!.textContent = island.name
    $('arrival-label').textContent = fresh ? (stamps.size === voyageIslands.length ? '마지막 도장 획득' : '새 도장 획득') : '다시 방문'
    $('island-description').textContent = island.description
    $('arrival-mark').replaceChildren(voyageStamp(island.id, '#a65639'))
    arrival.hidden = false
    updateChart()
  }

  function depart() {
    if (!arrival.hidden && view === 'first') voyage.prepareCoastDeparture()
    arrival.hidden = true
    setSailing(true)
  }

  function clearShot() {
    photoVersion++
    capturing = false
    if (shot) URL.revokeObjectURL(shot)
    shot = ''
    still.removeAttribute('src')
    save.removeAttribute('href')
    still.hidden = save.hidden = $('retake').hidden = true
    photoCanvas.hidden = shutter.hidden = false
    shutter.disabled = true
    updateCamera()
  }

  function openPhoto() {
    if (stamps.size !== voyageIslands.length || phase !== 'sailing') return
    resetSteering()
    hadCamera = !!stream || requesting
    phase = 'photo'
    page.dataset.phase = phase
    hud.hidden = true
    $('photo').hidden = false
    clearShot()
    notice('')
    if (stream && !requesting) connectVision()
    else void turnOnCamera()
    $('photo-close').focus({ preventScroll: true })
  }

  function closePhoto() {
    if (phase !== 'photo') return
    phase = 'sailing'
    page.dataset.phase = phase
    clearShot()
    $('photo').hidden = true
    hud.hidden = false
    if (!hadCamera) stopCamera()
    else if (!requesting) connectVision()
    $('open-photo').focus({ preventScroll: true })
  }

  function capture() {
    if (phase !== 'photo' || shot || capturing || shutter.disabled) return
    capturing = true
    const version = ++photoVersion
    shutter.disabled = true
    photoCanvas.toBlob(blob => {
      if (version !== photoVersion || phase !== 'photo') return
      capturing = false
      if (!blob) { photoNotice('사진을 만들 수 없어요. 다시 시도해 주세요.'); shutter.disabled = false; return }
      shot = URL.createObjectURL(blob)
      still.src = save.href = shot
      still.hidden = save.hidden = $('retake').hidden = false
      photoCanvas.hidden = shutter.hidden = true
      photoNotice('')
      updateCamera()
      save.focus({ preventScroll: true })
    }, 'image/png')
  }

  function resize() {
    if (page.clientWidth && page.clientHeight) scene?.resize(page.clientWidth, page.clientHeight)
  }
  new ResizeObserver(resize).observe(page)

  function prepareScene() {
    if (scene || sceneLoading || webGLFailed) return
    sceneLoading = true
    void import('./voyage-scene').then(module => {
      scene = module.createVoyageScene(sceneCanvas)
      resize()
    }).catch(() => {
      webGLFailed = true
      notice('3D 항해를 열려면 WebGL을 지원하는 브라우저가 필요해요.')
    }).finally(() => { sceneLoading = false })
  }

  function start(usingCamera: boolean) {
    phase = 'sailing'
    page.dataset.phase = phase
    $('start').hidden = true
    hud.hidden = false
    depart()
    setView(usingCamera ? 'first' : 'third')
    updateCamera()
    if (usingCamera) void turnOnCamera()
    else {
      sail.focus({ preventScroll: true })
    }
  }

  function restart() {
    try { localStorage.removeItem(voyageStampKey) } catch { /* Reset this session when storage is unavailable. */ }
    stamps.clear()
    target = voyageIslands[0]
    voyage.reset()
    scene?.reset()
    resetSteering()
    wheelTurn = 0
    wheel.style.transform = ''
    phase = 'ready'
    page.dataset.phase = phase
    arrival.hidden = hud.hidden = true
    $('start').hidden = false
    setSailing(false)
    setView('third')
    stopCamera()
    notice('')
    updateChart()
    updateInstruments()
    log.close()
    $('start-camera').focus({ preventScroll: true })
  }

  function frame(now: number) {
    animation = 0
    if (!active || document.hidden) return
    const seconds = last ? Math.min((now - last) / 1000, .06) : 0
    last = now
    const paused = voyagePaused()
    if (phase === 'sailing' && !paused && scene) {
      const keySteer = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'))
      const handFresh = handValue !== null && now - handAt < 340
      if (!handFresh) { gesture.reset(); handValue = null }
      const steer = drag ? drag.rotation / 1.65 : held?.direction ?? (keySteer || (view === 'first' && handFresh ? handValue ?? 0 : 0))
      const island = voyage.step(seconds, steer, view === 'first' ? 'contact' : 'approach')
      if (island) dock(island)
      if (stream && view === 'first') {
        hands?.detect(video, now)
        updatePreview()
      }
      updateInstruments()
      wheelTurn += (ship.rudder * 1.65 - wheelTurn) * (1 - Math.exp(-16 * seconds))
      if (view === 'first') wheel.style.transform = `rotate(${wheelTurn}rad)`
    } else if (paused) {
      resetSteering()
      departureGesture.reset()
    }
    if (phase === 'photo' && !shot && !capturing) {
      if (stream) {
        face?.detect(video, now)
        const found = photo.draw(video, now)
        page.dataset.pirateFace = String(found.face)
        page.dataset.pirateHook = String(found.hook)
        shutter.disabled = !found.face
        photoNotice(visionMessage || (cameraState === 'loading' ? '해적 소품 인식 준비 중…' :
          photoFeatures && !found.face ? '얼굴이 카메라 가운데에 오도록 맞춰 주세요.' : ''))
      }
    } else scene?.draw(ship, now, view, phase === 'ready', reduced.matches)
    animation = requestAnimationFrame(frame)
  }

  function updatePhotoRatio() {
    if (video.videoHeight) $('photo').style.setProperty('--voyage-photo-ratio', String(video.videoWidth / video.videoHeight))
  }
  video.addEventListener('loadedmetadata', updatePhotoRatio)
  video.addEventListener('resize', updatePhotoRatio)
  $('start-play').onclick = () => start(false)
  $('start-camera').onclick = () => start(true)
  camera.onclick = () => {
    if (stream || requesting) { stopCamera(); notice('') }
    else void turnOnCamera()
  }
  $('photo-camera').onclick = () => { photoNotice('카메라 연결 중…'); void turnOnCamera() }
  sail.onclick = () => { if (ship.sailing) setSailing(false); else depart() }
  $('continue').onclick = () => { depart(); sail.focus({ preventScroll: true }) }
  $('open-photo').onclick = $('arrival-photo').onclick = openPhoto
  $('photo-close').onclick = closePhoto
  shutter.onclick = capture
  $('retake').onclick = () => { clearShot(); if (!stream) void turnOnCamera(); else shutter.focus({ preventScroll: true }) }
  $('passport').onclick = () => { resetSteering(); log.showModal() }
  $('log-close').onclick = () => log.close()
  $('restart').onclick = restart
  for (const mode of ['first', 'third'] as const) {
    root.querySelector<HTMLButtonElement>(`.voyage-view-toggle [data-view="${mode}"]`)!.onclick = () => { setView(mode); updateCamera() }
  }
  for (const [button, direction] of [[$('turn-left'), -1], [$('turn-right'), 1]] as const) {
    button.onpointerdown = event => {
      if (event.button !== 0) return
      held = { pointer: event.pointerId, direction, at: performance.now() }
      button.setPointerCapture(event.pointerId)
    }
    button.onpointerup = event => {
      if (held?.pointer !== event.pointerId) return
      if (performance.now() - held.at < 135) ship.heading = voyageAngle(ship.heading + direction * .12)
      held = null
    }
    button.onlostpointercapture = event => { if (held?.pointer === event.pointerId) held = null }
    button.onclick = event => {
      if (event.detail === 0) ship.heading = voyageAngle(ship.heading + direction * .16)
    }
  }
  function pointerAngle(event: PointerEvent) {
    const rect = wheelArea.getBoundingClientRect()
    return Math.atan2(event.clientY - rect.top - rect.width / 2, event.clientX - rect.left - rect.width / 2)
  }
  wheelArea.onpointerdown = event => {
    if (event.button !== 0 || drag) return
    wheelArea.setPointerCapture(event.pointerId)
    drag = { pointer: event.pointerId, angle: pointerAngle(event), rotation: wheelTurn }
  }
  wheelArea.onpointermove = event => {
    if (!drag || drag.pointer !== event.pointerId) return
    const angle = pointerAngle(event)
    drag.rotation = limitVoyage(drag.rotation + voyageAngle(angle - drag.angle), -1.65, 1.65)
    drag.angle = angle
  }
  wheelArea.onlostpointercapture = event => { if (drag?.pointer === event.pointerId) drag = null }

  window.addEventListener('keydown', event => {
    if (!active || voyagePaused()) return
    if (phase === 'photo' && event.key === 'Escape') { event.preventDefault(); closePhoto(); return }
    if (phase !== 'sailing' || !steeringKeys.has(event.code)) return
    event.preventDefault()
    if (event.code === 'KeyV' && !event.repeat) { setView(view === 'first' ? 'third' : 'first'); updateCamera() }
    else if (event.code === 'ArrowUp' || event.code === 'KeyW') { if (!event.repeat) depart() }
    else if (event.code === 'ArrowDown' || event.code === 'KeyS') setSailing(false)
    else keys.add(event.code)
  })
  window.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => { resetSteering(); departureGesture.reset() })
  document.addEventListener('visibilitychange', () => {
    if (!active) return
    if (document.hidden) {
      cancelAnimationFrame(animation)
      animation = last = 0
      resetSteering()
      departureGesture.reset()
    } else if (!animation) animation = requestAnimationFrame(frame)
  })
  updateChart()
  updateInstruments()
  setSailing(false)
  setView(view)
  updateCamera()

  return {
    setActive(next: boolean) {
      if (next === active) return
      active = next
      if (next) {
        prepareScene()
        resize()
        if (!animation && !document.hidden) animation = requestAnimationFrame(frame)
      } else {
        if (log.open) log.close()
        if (phase === 'photo') closePhoto()
        stopCamera()
        resetSteering()
        cancelAnimationFrame(animation)
        animation = last = 0
      }
    },
  }
}
