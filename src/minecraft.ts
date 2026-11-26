import { createSnowVision } from './snow-vision'
import type { SnowVisionFeatures } from './snow-vision'
import { snowMouth } from './snow-gestures'
import { waterVideoPoint } from './water-touch-tracking'
import { captureMineTarget, createMineMaskCanvas, mineDemo, mineTitleBackdrop } from './mine-capture'
import type { MineCapture } from './mine-capture'
import { mineIcon, mineItemOrder, mineItems, mineMeterIcon, mineUiIcon } from './mine-items'
import { createMineEraser } from './mine-eraser'
import { MINE_BITE_TIMES, MINE_CRUMBS_DURATION, MINE_EAT_DURATION, mineCookieFrame, paintMineCrumbs } from './mine-cookie'
import type { MineCookieFrame, MineMouthAnchor } from './mine-cookie'
import { createMineGame, MINE_CRACKS, MINE_HEARTS, MINE_HUNGER, mineMaskAt, mineProjection, mineSourcePoint } from './mine-world'
import type { MineItem, MineMask, MinePoint } from './mine-world'

type MineSceneModule = typeof import('./mine-scene')
type Action = { kind: Exclude<MineItem, 'cookie'>; at: number; aim: MinePoint }
type Strike = { item: 'sword' | 'pick' | 'bow'; at: number; aim: MinePoint; damage: number }
const center = { x: .5, y: .5 }

export function createMineCraftExample(root: HTMLElement) {
  root.innerHTML = `<main class="mine-page" data-phase="ready" data-camera="off" aria-label="MineCraft">
    <div class="mine-backdrop">
      <canvas class="mine-title-landscape" aria-hidden="true"></canvas>
      <video class="mine-video is-mirrored" autoplay muted playsinline hidden></video>
      <canvas class="mine-demo" hidden></canvas>
      <canvas class="mine-erasure" aria-hidden="true" hidden></canvas>
    </div>
    <div class="mine-death-tint" hidden></div>
    <div class="mine-playfield" tabindex="-1" role="group" aria-label="대상을 눌러 조준하고 아이템 사용" hidden>
      <canvas class="mine-effects" aria-hidden="true"></canvas>
      <canvas class="mine-viewmodel" aria-hidden="true"></canvas>
      <div class="mine-tool-fallback" aria-hidden="true" hidden></div>
      <canvas class="mine-cookie-crumbs" aria-hidden="true" hidden></canvas>
      <div class="mine-placements" aria-hidden="true"></div>
      <span class="mine-crosshair" aria-hidden="true"></span>
    </div>
    <div class="mine-start experience-start">
      <section class="start-content">
        <h1>MineCraft</h1>
        <p class="start-description">조준하고, 채집하고, 내 공간에 놓아보세요.</p>
        <div class="start-actions">
          <button class="mine-start-camera start-primary" type="button">카메라로 시작</button>
          <button class="mine-start-demo start-secondary" type="button">카메라 없이 연습</button>
        </div>
      </section>
    </div>
    <div class="mine-top" hidden><strong>MineCraft</strong><span class="mine-mode"></span>
      <button class="mine-switch" type="button" hidden aria-label="후면 카메라로 전환" title="후면 카메라로 전환"></button>
    </div>
    <p class="mine-feedback" role="status"></p>
    <section class="mine-hud" aria-label="체력과 인벤토리" hidden>
      <div class="mine-meters">
        <div class="mine-hearts" role="img"></div>
        <div class="mine-hunger" role="img"></div>
      </div>
      <div class="mine-progress" aria-hidden="true"><i></i></div>
      <div class="mine-slots" role="group" aria-label="아이템 선택"></div>
      <output class="mine-selected"></output>
    </section>
    <section class="mine-bag" aria-label="채집함" hidden>
      <div class="mine-bag-title"><h2>채집함</h2><button type="button" class="mine-bag-close" aria-label="채집함 닫기">×</button></div>
      <div class="mine-find-list"></div>
      <p class="mine-bag-note"></p>
      <div class="mine-bag-actions">
        <button type="button" class="mine-screen-place">카메라 화면에 놓기</button>
        <button type="button" class="mine-ar-open" hidden>실제 공간에 놓기</button>
        <a class="mine-quicklook" rel="ar" hidden><img alt="" width="1" height="1">실제 공간에 놓기</a>
      </div>
    </section>
    <section class="mine-death" aria-labelledby="mine-death-title" hidden>
      <div class="mine-death-card">
        <h2 id="mine-death-title" class="mine-death-title" tabindex="-1">You Died!</h2>
        <p class="mine-death-cause"></p>
        <p class="mine-score-line"><span lang="en">Score</span> <strong class="mine-final-score">0</strong></p>
        <div class="mine-death-actions">
          <button class="mine-respawn" type="button">다시 살아나기</button>
          <button class="mine-menu" type="button">처음으로</button>
        </div>
      </div>
    </section>
    <div class="mine-controls">
      <button class="mine-camera" type="button" hidden aria-label="카메라 켜기"></button>
      <button class="mine-retry" type="button" hidden>인식 재연결</button>
      <button class="mine-eat" type="button" hidden>먹기</button>
      <button class="mine-bag-open" type="button" hidden>채집함 <span class="mine-find-count">0</span></button>
      <button class="mine-restore" type="button" hidden>장면 복원</button>
    </div>
    <div class="mine-xr" hidden>
      <p class="mine-xr-note" role="status">카메라를 바닥이나 탁자 쪽으로 움직여 주세요.</p>
      <button class="mine-xr-close" type="button">AR 닫기</button>
    </div>
  </main>`

  const $ = <T extends HTMLElement = HTMLElement>(name: string) => root.querySelector<T>(`.mine-${name}`)!
  const page = $('page'), stage = $('playfield'), video = $<HTMLVideoElement>('video'), demo = $<HTMLCanvasElement>('demo')
  const effects = $<HTMLCanvasElement>('effects'), ctx = effects.getContext('2d')!
  const crumbLayer = $<HTMLCanvasElement>('cookie-crumbs'), crumbContext = crumbLayer.getContext('2d')!
  const fallback = $('tool-fallback')
  const tintMask = document.createElement('canvas')
  const game = createMineGame()
  const cleanDemo = document.createElement('canvas')
  const demoMask = mineDemo(demo, cleanDemo)
  const eraserCanvas = $<HTMLCanvasElement>('erasure')
  const eraser = createMineEraser(eraserCanvas)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const cameras = $<HTMLButtonElement>('camera'), cameraStart = $<HTMLButtonElement>('start-camera')
  const titleLandscape = $<HTMLCanvasElement>('title-landscape')
  mineTitleBackdrop(titleLandscape)
  cameras.append(mineUiIcon('camera'))
  $('switch').append(mineUiIcon('switch'))
  const quickLook = $<HTMLAnchorElement>('quicklook')
  const finds: MineCapture[] = []
  const slots = mineItemOrder.map((item, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.item = item
    button.setAttribute('aria-label', mineItems[item].name)
    button.title = mineItems[item].name
    button.setAttribute('aria-keyshortcuts', String(i + 1))
    button.append(mineIcon(item))
    if (item === 'cookie') button.insertAdjacentHTML('beforeend', '<span class="mine-cookie-count" aria-hidden="true"></span>')
    button.addEventListener('click', () => select(item))
    $('slots').append(button)
    return button
  })
  for (let i = slots.length; i < 9; i++) {
    const slot = document.createElement('span')
    slot.className = 'mine-empty-slot'
    slot.setAttribute('aria-hidden', 'true')
    $('slots').append(slot)
  }
  const hearts = Array.from({ length: MINE_HEARTS }, () => $('hearts').appendChild(mineMeterIcon('heart')))
  const hunger = Array.from({ length: MINE_HUNGER }, () => $('hunger').appendChild(mineMeterIcon('hunger')))
  let sceneModule: MineSceneModule | null = null, scene: ReturnType<MineSceneModule['createMineScene']> | null = null, sceneTask: Promise<void> | null = null
  let active = false, phase: 'ready' | 'playing' | 'dead' = 'ready', item: MineItem = 'sword'
  let cameraMode: 'demo' | 'camera' = 'demo', stream: MediaStream | null = null, vision: ReturnType<typeof createSnowVision> | null = null
  let cameraState = 'off', features: SnowVisionFeatures | null = null, token = 0, animation = 0, width = 1, height = 1
  let mask: MineMask | null = null, maskSeen = -Infinity, mouthOpen = false, mouthSince = -1, mouthArmed = false
  let mouthTarget: { anchor: MineMouthAnchor; at: number } | null = null, drawnMouth: MineMouthAnchor | null = null, lastMouthFrame = 0
  let meal: { elapsed: number; frameAt: number; mouth: MineMouthAnchor } | null = null
  const crumbTimes = MINE_BITE_TIMES.map(() => -Infinity)
  let fallbackSprite = ''
  let action: Action | null = null, strike: Strike | null = null, flash = -Infinity, nextAction = 0
  let projectile: { aim: MinePoint; from: number; at: number; damage: number } | null = null
  let drawBow: { at: number; pointer: number | null; aim: MinePoint } | null = null
  let lastAim = center
  let digging: { point: MinePoint; human: boolean; count: number; time: number } | null = null
  let burst: { point: MinePoint; at: number; color: string } | null = null
  let shatter: { at: number; pieces: ReturnType<typeof debris> } | null = null
  const particles = Array.from({ length: 18 }, (_, i) => ({ angle: i * 2.39996, speed: 25 + i % 6 * 14, size: 3 + i % 4 * 2 }))
  let placing: MineCapture | null = null, selectedFind = 0, xr = false, xrToken = 0, xrSupported = false, quickUrl = ''
  let arResumeCamera = false
  let facing: 'user' | 'environment' = 'user', finishAR: (() => void) | null = null
  const mirror = () => cameraMode === 'camera' && facing === 'user'
  const quickSupported = quickLook.relList.supports?.('ar') ?? false
  void navigator.xr?.isSessionSupported('immersive-ar').then(ok => { xrSupported = ok; if (!$('bag').hidden) renderBag() }).catch(() => {})
  const helpOpen = () => !!document.querySelector('#experience-tutorial[open]')
  const source = () => cameraMode === 'camera' ? { image: video, w: video.videoWidth || 640, h: video.videoHeight || 480 } : { image: demo, w: demo.width, h: demo.height }
  const liveMask = (now: number) => cameraMode === 'demo' ? demoMask : now - maskSeen < 675 ? mask : null
  function updateEraser(body: MineMask | null) {
    const { image, w, h } = source()
    if (cameraMode === 'camera' && video.readyState < 2) return
    eraserCanvas.classList.toggle('is-mirrored', mirror())
    eraser.update(image, w, h, body, cameraMode === 'demo' ? cleanDemo : undefined)
  }
  function feedback(message: string) { if ($('feedback').textContent !== message) $('feedback').textContent = message }
  function resetMouthGesture() { mouthOpen = mouthArmed = false; mouthSince = -1 }
  function clearMouth() { resetMouthGesture(); mouthTarget = drawnMouth = null }
  function updateEatButton() { $<HTMLButtonElement>('eat').disabled = !game.state.cookies || !!meal }
  function clearMeal() { meal = null; crumbTimes.fill(-Infinity); crumbLayer.hidden = true; updateEatButton() }
  function canPlay() { return active && !xr && phase === 'playing' && $('bag').hidden && !helpOpen() && !document.hidden }

  async function ensureScene() {
    sceneTask ??= import('./mine-scene').then(module => {
      sceneModule = module
      scene = module.createMineScene($<HTMLCanvasElement>('viewmodel'))
      scene.resize(width, height)
    }).catch(() => { fallback.hidden = false })
    await sceneTask
  }

  function layout() {
    if (!page.clientWidth || !page.clientHeight) return
    width = page.clientWidth; height = page.clientHeight
    const dpr = Math.min(1.75, devicePixelRatio || 1)
    effects.width = Math.round(width * dpr); effects.height = Math.round(height * dpr)
    ctx.setTransform(effects.width / width, 0, 0, effects.height / height, 0, 0)
    crumbLayer.width = effects.width; crumbLayer.height = effects.height
    crumbContext.setTransform(crumbLayer.width / width, 0, 0, crumbLayer.height / height, 0, 0)
    scene?.resize(width, height)
  }
  new ResizeObserver(layout).observe(page)

  function updateCamera(state: string) {
    cameraState = state
    page.dataset.camera = state
    const enabled = !!stream || state === 'requesting'
    cameras.setAttribute('aria-label', enabled ? '카메라 끄기' : '카메라 켜기')
    cameras.title = enabled ? '카메라 끄기' : '카메라 켜기'
    cameraStart.disabled = state === 'requesting'
    cameraStart.textContent = state === 'requesting' ? '카메라 연결 중…' : '카메라로 시작'
    $('retry').hidden = phase !== 'playing' || !stream || (state !== 'partial' && state !== 'unavailable')
    const switchCamera = $('switch')
    switchCamera.hidden = phase !== 'playing' || !stream
    const label = facing === 'user' ? '후면 카메라로 전환' : '전면 카메라로 전환'
    switchCamera.title = label
    switchCamera.setAttribute('aria-label', label)
    $('mode').textContent = cameraMode === 'demo' ? '연습 모드' : state === 'loading' || state === 'requesting' ? '인식 준비 중' : state === 'live' ? '라이브 카메라' : '카메라'
  }

  function updateHud() {
    const { state } = game
    page.dataset.hearts = String(state.hearts)
    page.dataset.hunger = String(state.hunger)
    page.dataset.item = item
    page.dataset.finds = String(finds.length)
    page.dataset.placing = String(!!placing)
    $('progress').style.setProperty('--mine-progress', `${state.score % 100}%`)
    hearts.forEach((heart, i) => { heart.dataset.full = String(i < state.hearts) })
    hunger.forEach((pip, i) => { pip.dataset.full = String(i < state.hunger) })
    $('hearts').setAttribute('aria-label', `체력 ${state.hearts} / ${MINE_HEARTS}`)
    $('hunger').setAttribute('aria-label', `허기 ${state.hunger} / ${MINE_HUNGER}`)
    $('cookie-count').textContent = String(state.cookies)
    $('find-count').textContent = String(finds.length)
    $('selected').textContent = placing ? '놓을 위치를 눌러주세요' : mineItems[item].name
    $('eat').hidden = phase !== 'playing' || item !== 'cookie'
    $('restore').hidden = phase !== 'playing' || !eraser.active()
    updateEatButton()
    $<HTMLButtonElement>('bag-open').disabled = !finds.length
    slots.forEach((button, i) => button.setAttribute('aria-pressed', String(mineItemOrder[i] === item)))
  }

  function select(next: MineItem) {
    if (phase !== 'playing' || item === next) return
    item = next; drawBow = null; digging = null; placing = null; action = null
    mouthSince = -1
    updateHud()
    if (item === 'cookie') feedback(cameraMode === 'camera' && features?.face ? '입을 벌리거나 먹기 버튼을 누르세요.' : '먹기 버튼을 누르세요.')
    else feedback('')
  }

  function updatePhase() {
    page.dataset.phase = phase
    const playing = phase === 'playing'
    $('start').hidden = phase !== 'ready'
    $('death').hidden = $('death-tint').hidden = phase !== 'dead'
    $('top').hidden = stage.hidden = !playing
    $('hud').hidden = phase === 'ready'
    $('hud').inert = !playing
    titleLandscape.hidden = phase !== 'ready'
    stage.tabIndex = playing ? 0 : -1
    cameras.hidden = $('bag-open').hidden = !playing
    video.hidden = phase === 'ready' || cameraMode !== 'camera'
    demo.hidden = phase === 'ready' || cameraMode === 'camera'
    updateCamera(cameraState)
    updateHud()
  }

  function stopCamera() {
    token++
    vision?.close(); vision = null
    stream?.getTracks().forEach(track => track.stop()); stream = null
    video.pause(); video.srcObject = null
    features = null; mask = null; maskSeen = -Infinity
    eraser.clear()
    $('restore').hidden = true
    clearMouth()
    clearMeal()
    updateCamera('off')
  }

  function connectVision(version: number) {
    vision?.close()
    mask = null; maskSeen = -Infinity; clearMouth()
    updateCamera('loading')
    vision = createSnowVision({
      progress() { if (version === token) updateCamera('loading') },
      ready(available) {
        if (version !== token) return
        features = available
        updateCamera(available.body && available.face ? 'live' : available.body || available.face ? 'partial' : 'unavailable')
        feedback(available.body ? '화면 속 목표를 겨냥하세요.' : '인물 인식을 연결하지 못했어요. 채집과 수동 먹기를 사용할 수 있어요.')
      },
      result(data) {
        if (version !== token) return
        const now = performance.now()
        if (data.mask) {
          mask = data.mask; maskSeen = now
          createMineMaskCanvas(mask, tintMask)
          updateEraser(mask)
        }
        if (data.mouth === undefined) return
        const frame = { width, height, videoWidth: video.videoWidth, videoHeight: video.videoHeight, mirror: mirror() }
        const mouth = snowMouth(data.mouth, frame, mouthOpen)
        if (!mouth || !data.mouth || mouth.width < 4) { resetMouthGesture(); return }
        const a = waterVideoPoint(data.mouth.left, frame), b = waterVideoPoint(data.mouth.right, frame)
        const [left, right] = a.x <= b.x ? [a, b] : [b, a]
        mouthTarget = { at: now, anchor: {
          point: { x: mouth.x / width, y: mouth.y / height }, span: mouth.width / width,
          angle: Math.atan2((right.y - left.y) * height, (right.x - left.x) * width),
        } }
        mouthOpen = mouth.open
        if (!mouthOpen || item !== 'cookie' || !canPlay()) { mouthArmed = !mouthOpen; mouthSince = -1 }
        else if (mouthArmed) {
          if (mouthSince < 0) mouthSince = now
          if (now - mouthSince >= 95 && eat()) mouthArmed = false
        }
      },
      unavailable() {
        if (version !== token) return
        updateCamera('unavailable')
        feedback('카메라는 유지 중이에요. 인식 재연결을 눌러주세요.')
      },
    }, ['body', 'face'], 96)
  }

  async function startCamera() {
    if (!active || stream || cameraState === 'requesting' || xr) return
    if (!isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      feedback('카메라를 사용하려면 localhost 또는 HTTPS에서 열어주세요.'); return
    }
    void ensureScene()
    const version = ++token
    updateCamera('requesting')
    feedback('카메라 권한을 확인하고 있어요…')
    let local: MediaStream | null = null
    try {
      local = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 960 }, height: { ideal: 720 } },
      })
      if (version !== token || !active || xr) { local.getTracks().forEach(track => track.stop()); return }
      stream = local; video.srcObject = local
      // Set the video layout before play so inline mobile playback can start.
      const previousPhase = phase
      if (phase === 'ready') resetRound()
      cameraMode = 'camera'
      const actual = local.getVideoTracks()[0]?.getSettings().facingMode
      if (actual === 'user' || actual === 'environment') facing = actual
      video.classList.toggle('is-mirrored', mirror())
      updatePhase()
      await video.play()
      if (version !== token || !active) return
      connectVision(version)
      if (previousPhase === 'ready') stage.focus({ preventScroll: true })
      local.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (version === token) { stopCamera(); showDemo(); feedback('카메라 연결이 끝나 연습 모드로 돌아왔어요.') }
      }, { once: true })
    } catch (error) {
      local?.getTracks().forEach(track => track.stop())
      if (version !== token) return
      stopCamera()
      cameraMode = 'demo'
      updatePhase()
      feedback(error instanceof DOMException && error.name === 'NotAllowedError' ? '카메라 권한을 허용하거나 카메라 없이 연습해 보세요.' : '카메라를 연결하지 못했어요. 연습 모드를 사용할 수 있어요.')
    }
  }

  function resetRound() {
    game.reset()
    phase = 'playing'; item = 'sword'
    strike = projectile = drawBow = digging = burst = shatter = action = placing = null
    eraser.clear()
    nextAction = 0; flash = -Infinity
    clearMouth()
    clearMeal()
    ctx.clearRect(0, 0, width, height)
    updatePhase()
  }

  function showDemo() {
    cameraMode = 'demo'
    createMineMaskCanvas(demoMask, tintMask)
    if (phase === 'ready') resetRound()
    else updatePhase()
    void ensureScene()
    stage.focus({ preventScroll: true })
    feedback('연습 목표를 누르거나 중앙 조준점에서 스페이스를 누르세요.')
  }

  function die(cause: 'sword' | 'bow') {
    phase = 'dead'
    strike = projectile = drawBow = placing = null
    clearMeal()
    $('death-cause').textContent = cause === 'bow' ? '화살에 맞아 쓰러졌어요.' : '검에 맞아 쓰러졌어요.'
    $('final-score').textContent = String(game.state.score)
    $('bag').hidden = true
    feedback('')
    updatePhase()
    $('death-title').focus({ preventScroll: true })
  }

  function currentMouth(now: number): MineMouthAnchor | null {
    if (cameraMode === 'demo') {
      const view = mineProjection(width, height, demo.width, demo.height)
      return { point: { x: .5, y: (view.y + 191.5 / 480 * view.h) / height }, span: 25 / 720 * view.w / width, angle: 0 }
    }
    if (!mouthTarget || now - mouthTarget.at > 645) { drawnMouth = null; return null }
    const target = mouthTarget.anchor
    const blend = 1 - Math.exp(-Math.min(75, Math.max(0, now - lastMouthFrame)) / 35)
    lastMouthFrame = now
    if (drawnMouth) {
      drawnMouth.point.x += (target.point.x - drawnMouth.point.x) * blend
      drawnMouth.point.y += (target.point.y - drawnMouth.point.y) * blend
      drawnMouth.span += (target.span - drawnMouth.span) * blend
      drawnMouth.angle += (target.angle - drawnMouth.angle) * blend
    } else drawnMouth = { ...target, point: { ...target.point } }
    return drawnMouth
  }

  function eat() {
    const now = performance.now()
    if (!canPlay() || item !== 'cookie' || meal || now < nextAction) return false
    const recovering = game.state.hearts < MINE_HEARTS || game.state.hunger < MINE_HUNGER
    if (!game.eat()) return false
    action = null
    meal = { elapsed: 0, frameAt: now, mouth: currentMouth(now) ?? { point: { x: .5, y: .44 }, span: .075, angle: 0 } }
    nextAction = now + MINE_EAT_DURATION + 40
    updateHud()
    feedback(recovering ? '쿠키를 먹어 체력과 허기를 회복했어요.' : '쿠키를 먹어요.')
    return true
  }

  function hit(item: 'sword' | 'pick' | 'bow', aim: MinePoint, damage: number, now: number) {
    const videoSource = source()
    const projected = mineProjection(width, height, videoSource.w, videoSource.h)
    const point = mineSourcePoint({ x: aim.x * width, y: aim.y * height }, projected, mirror())
    const body = liveMask(now)
    const human = mineMaskAt(body, point)
    if (eraser.covers(point)) { feedback('이미 채집한 자리예요.'); return }
    if (item !== 'pick') {
      if (!human) { feedback(cameraMode === 'camera' && !body ? '카메라에 사람이 잡히면 피격을 판정할 수 있어요.' : '대상에 닿지 않았어요.'); return }
      flash = now
      game.impact(damage)
      updateHud()
      feedback(item === 'bow' ? '화살이 명중했어요.' : '공격이 명중했어요.')
      if (!game.state.hearts) die(item)
      return
    }
    if (cameraMode === 'camera' && video.readyState < 2) return
    const same = digging && digging.human === human && now - digging.time < 2100 &&
      Math.hypot((digging.point.x - aim.x) * width, (digging.point.y - aim.y) * height) < Math.min(width, height) * .095
    digging = { point: aim, human, time: now, count: same ? digging!.count + 1 : 1 }
    burst = { point: aim, at: now, color: human ? '#79d9c0' : '#e2ad6d' }
    if (digging.count < MINE_CRACKS) { feedback(`금이 갔어요. ${digging.count} / ${MINE_CRACKS}`); return }
    const capture = captureMineTarget(videoSource.image, videoSource.w, videoSource.h, point, body, mirror())
    if (finds.length >= 8) finds.shift()
    finds.push(capture)
    selectedFind = finds.length - 1
    eraser.erase(capture.region, capture.human, point)
    updateEraser(body)
    shatter = { at: now, pieces: debris(capture, projected) }
    game.gather()
    digging = null
    updateHud()
    feedback(human ? '인물 실루엣 조각을 채집했어요.' : '조준한 카메라 영역을 조각으로 채집했어요.')
  }

  function placeOnScreen(capture: MineCapture, aim: MinePoint) {
    const canvas = document.createElement('canvas')
    canvas.width = capture.image.width; canvas.height = capture.image.height
    canvas.getContext('2d')!.drawImage(capture.image, 0, 0)
    canvas.style.left = `${aim.x * 100}%`
    canvas.style.top = `${aim.y * 100}%`
    $('placements').append(canvas)
    if ($('placements').childElementCount > 8) $('placements').firstElementChild?.remove()
    placing = null
    updateHud()
    feedback('카메라 화면에 조각을 놓았어요.')
  }

  function use(aim: MinePoint, press: number | null) {
    if (!canPlay()) return
    if (placing) { placeOnScreen(placing, aim); return }
    const now = performance.now()
    if (now < nextAction || drawBow || strike || (item === 'bow' && projectile)) return
    if (item === 'cookie') { eat(); return }
    if (item === 'bow') { drawBow = { at: now, pointer: press, aim }; return }
    action = { kind: item, aim, at: now }
    strike = { item, aim, damage: 1, at: now + (item === 'sword' ? 135 : 120) }
    nextAction = now + (item === 'sword' ? 445 : 370)
  }

  function fire(press: number | null) {
    if (!drawBow || drawBow.pointer !== press) return
    const { aim, at } = drawBow
    drawBow = null
    if (!canPlay() || item !== 'bow') return
    const now = performance.now(), charge = Math.min(1, Math.max(0, (now - at) / 950))
    action = { kind: 'bow', aim, at: now }
    projectile = { aim, from: now, at: now + 330 - 110 * charge, damage: charge > .68 ? 2 : 1 }
    nextAction = now + 460
  }

  function closeBag() { $('bag').hidden = true; stage.focus({ preventScroll: true }) }
  function releaseQuickLook() {
    if (quickUrl) URL.revokeObjectURL(quickUrl)
    quickUrl = ''
    quickLook.hidden = true
    quickLook.removeAttribute('href')
  }
  function renderBag() {
    const tiles = finds.map((find, index) => {
      const button = document.createElement('button')
      button.type = 'button'
      button.setAttribute('aria-label', `${find.human ? '인물' : '장면'} 조각 ${index + 1}`)
      button.setAttribute('aria-pressed', String(index === selectedFind))
      const preview = document.createElement('canvas')
      preview.width = find.image.width; preview.height = find.image.height
      preview.getContext('2d')!.drawImage(find.image, 0, 0)
      button.append(preview)
      button.addEventListener('click', () => { selectedFind = index; renderBag() })
      return button
    })
    $('find-list').replaceChildren(...tiles)
    const capture = finds[selectedFind]
    const ar = $<HTMLButtonElement>('ar-open')
    ar.hidden = !capture || (!xrSupported && !quickSupported)
    ar.textContent = xrSupported ? '실제 공간에 놓기' : 'AR 미리보기 준비'
    $('bag-note').textContent = xrSupported || quickSupported ? '배치할 조각을 선택하세요.' : '이 브라우저에서는 카메라 화면에 조각을 놓을 수 있어요.'
    releaseQuickLook()
  }

  async function openSpatial() {
    const capture = finds[selectedFind]
    if (!capture || xr) return
    const version = ++xrToken
    if (!xrSupported && quickSupported) {
      if (!sceneModule) { feedback('AR 미리보기를 불러오는 중이에요.'); return }
      try {
        const url = await sceneModule.mineQuickLook(capture)
        if (version !== xrToken || !active || $('bag').hidden || capture !== finds[selectedFind]) { URL.revokeObjectURL(url); return }
        releaseQuickLook()
        quickUrl = url
        const thumbnail = quickLook.querySelector('img')!
        thumbnail.src = capture.image.toDataURL()
        quickLook.href = url
        quickLook.hidden = false
        $('ar-open').hidden = true
        $('bag-note').textContent = '실제 공간에 놓기를 눌러 AR 미리보기를 여세요.'
      } catch { $('bag-note').textContent = 'AR 미리보기를 만들지 못했어요. 카메라 화면에 놓을 수 있어요.' }
      return
    }
    if (!scene || !xrSupported) {
      $('bag-note').textContent = '공간 AR을 준비하지 못했어요. 카메라 화면에 놓을 수 있어요.'
      return
    }
    const resume = cameraMode === 'camera' && !!stream
    const ended = () => {
      if (version !== xrToken || !xr) return
      xr = false; $('xr').hidden = true
      finishAR = null
      if (active && resume) void startCamera()
      else if (active) stage.focus({ preventScroll: true })
    }
    xr = true
    finishAR = ended
    $('xr').hidden = false
    $('xr-note').textContent = '카메라를 바닥이나 탁자 쪽으로 움직여 주세요.'
    closeBag()
    if (resume) stopCamera()
    try {
      if (!await scene.openAR(capture, $('xr'), message => { if (version === xrToken) $('xr-note').textContent = message }, ended)) ended()
    } catch {
      if (xr) ended()
      if (active && version === xrToken) feedback('공간 AR을 열지 못했어요. 채집함에서 화면 배치를 사용할 수 있어요.')
    }
  }

  function showMenu() {
    stopCamera()
    phase = 'ready'; cameraMode = 'demo'
    strike = projectile = drawBow = action = placing = digging = burst = null
    ctx.clearRect(0, 0, width, height)
    $('bag').hidden = true
    releaseQuickLook()
    feedback('')
    updatePhase()
  }

  $('start-camera').addEventListener('click', () => void startCamera())
  $('start-demo').addEventListener('click', showDemo)
  cameras.addEventListener('click', () => {
    if (stream || cameraState === 'requesting') { stopCamera(); showDemo() }
    else void startCamera()
  })
  $('switch').addEventListener('click', () => {
    if (!stream) return
    facing = facing === 'user' ? 'environment' : 'user'
    stopCamera()
    void startCamera()
  })
  $('retry').addEventListener('click', () => { if (stream) connectVision(token) })
  $('eat').addEventListener('click', () => eat())
  $('restore').addEventListener('click', () => {
    eraser.clear()
    digging = shatter = burst = null
    updateHud()
    feedback('카메라 장면을 복원했어요.')
  })
  $('bag-open').addEventListener('click', () => {
    $('bag').hidden = !$('bag').hidden
    drawBow = null
    if (!$('bag').hidden) { renderBag(); $('bag-close').focus() }
  })
  $('bag-close').addEventListener('click', closeBag)
  $('screen-place').addEventListener('click', () => { placing = finds[selectedFind] ?? null; closeBag(); updateHud() })
  $('ar-open').addEventListener('click', () => void openSpatial())
  $('xr-close').addEventListener('click', () => {
    scene?.closeAR()
    // A pending permission request can be dismissed before the session exists.
    if (!scene?.inAR()) finishAR?.()
  })
  $('xr-close').addEventListener('beforexrselect', event => event.preventDefault())
  quickLook.addEventListener('click', () => {
    arResumeCamera = cameraMode === 'camera' && !!stream
    if (arResumeCamera) stopCamera()
  })
  $('respawn').addEventListener('click', () => { resetRound(); stage.focus({ preventScroll: true }); feedback('다시 시작했어요.') })
  $('menu').addEventListener('click', () => { showMenu(); cameraStart.focus() })
  const stagePoint = (event: PointerEvent) => {
    const rect = stage.getBoundingClientRect()
    return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / height)) }
  }
  stage.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return
    stage.focus({ preventScroll: true })
    use(stagePoint(event), event.pointerId)
    if (drawBow?.pointer === event.pointerId) stage.setPointerCapture(event.pointerId)
  })
  stage.addEventListener('pointermove', event => { if (drawBow?.pointer === event.pointerId) drawBow.aim = stagePoint(event) })
  stage.addEventListener('pointerup', event => fire(event.pointerId))
  stage.addEventListener('pointercancel', () => { drawBow = null })
  page.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('bag').hidden) { closeBag(); return }
    if (!canPlay() || event.repeat) return
    const slot = mineItemOrder[Number(event.key) - 1]
    if (slot) { event.preventDefault(); select(slot) }
    else if (event.target === stage && (event.code === 'Space' || event.key === 'Enter')) { event.preventDefault(); use(center, null) }
  })
  stage.addEventListener('keyup', event => { if (event.code === 'Space' || event.key === 'Enter') fire(null) })
  stage.addEventListener('blur', () => { if (drawBow?.pointer === null) drawBow = null })

  function renderEffects(now: number) {
    ctx.clearRect(0, 0, width, height)
    if (now - flash < 284 && liveMask(now)) {
      const input = source(), bounds = mineProjection(width, height, input.w, input.h)
      ctx.save()
      ctx.globalAlpha = Math.max(0, (1 - (now - flash) / 284) * (reduced.matches ? .40 : .70))
      if (mirror()) { ctx.translate(width, 0); ctx.scale(-1, 1) }
      ctx.drawImage(tintMask, bounds.x, bounds.y, bounds.w, bounds.h)
      if (!eraserCanvas.hidden) {
        ctx.globalAlpha = 1
        ctx.globalCompositeOperation = 'destination-out'
        ctx.drawImage(eraserCanvas, bounds.x, bounds.y, bounds.w, bounds.h)
      }
      ctx.restore()
    }
    if (digging && now - digging.time < 1660) {
      const x = digging.point.x * width, y = digging.point.y * height
      const step = Math.max(3, Math.round(Math.min(width, height) / 125))
      const paths = [
        [[0, 0], [0, -1], [1, -1], [1, -2], [2, -2], [2, -3], [3, -3], [3, -4]],
        [[0, 0], [-1, 0], [-1, -1], [-2, -1], [-3, -1], [-3, -2], [-4, -2]],
        [[0, 1], [0, 2], [-1, 2], [-1, 3], [-2, 3], [-2, 4], [-3, 4]],
        [[1, 0], [2, 0], [2, 1], [3, 1], [3, 2], [4, 2]],
        [[1, -2], [0, -2], [0, -3], [-1, -3], [-1, -4]],
      ]
      for (const path of paths.slice(0, digging.count + 2)) for (const [dx, dy] of path) {
        const px = Math.floor(x / step + dx!) * step, py = Math.floor(y / step + dy!) * step
        ctx.fillStyle = '#d1bb9e'; ctx.fillRect(px + step, py + step, step, step)
        ctx.fillStyle = '#30232b'; ctx.fillRect(px, py, step, step)
      }
    }
    if (burst && now >= burst.at && now - burst.at < 470) {
      const t = (now - burst.at) / 470
      ctx.save()
      ctx.globalAlpha = 1 - t; ctx.fillStyle = burst.color
      for (const p of particles) {
        const d = p.speed * t * (reduced.matches ? .35 : 1)
        ctx.fillRect(burst.point.x * width + Math.cos(p.angle) * d, burst.point.y * height + Math.sin(p.angle) * d + t * t * 30, p.size, p.size)
      }
      ctx.restore()
    }
    if (shatter && now - shatter.at < 570) {
      const t = (now - shatter.at) / 570, motion = reduced.matches ? t * .35 : t
      ctx.save()
      ctx.globalAlpha = 1 - t * t
      for (const piece of shatter.pieces) {
        ctx.fillStyle = piece.color
        const step = piece.size
        ctx.fillRect(Math.round((piece.x + piece.dx * motion) / step) * step,
          Math.round((piece.y + piece.dy * motion + motion * motion * 140) / step) * step, step, step)
      }
      ctx.restore()
    }
  }

  function updateAim(now: number) {
    const aim = drawBow?.aim ?? projectile?.aim ?? (action && now - action.at < 470 ? action.aim : center)
    if (aim === lastAim) return
    lastAim = aim
    $('crosshair').style.left = `${aim.x * 100}%`
    $('crosshair').style.top = `${aim.y * 100}%`
  }

  function renderCookie(now: number): MineCookieFrame | null {
    if (!meal && crumbLayer.hidden && !crumbTimes.some(at => now - at < MINE_CRUMBS_DURATION)) return null
    const mouth = currentMouth(now)
    let cookie: MineCookieFrame | null = null
    if (meal) {
      const prior = meal.elapsed
      // A delayed frame must not jump over an entire bite.
      meal.elapsed += Math.min(60, Math.max(0, now - meal.frameAt))
      meal.frameAt = now
      if (mouth) meal.mouth = mouth
      MINE_BITE_TIMES.forEach((at, index) => {
        if (prior < at && meal!.elapsed >= at) crumbTimes[index] = now
      })
      if (meal.elapsed < MINE_EAT_DURATION) cookie = { ...mineCookieFrame(meal.elapsed), mouth: meal.mouth }
      else { meal = null; updateEatButton() }
    }
    const showCrumbs = !!mouth && crumbTimes.some(at => now - at < MINE_CRUMBS_DURATION)
    if (crumbLayer.hidden === showCrumbs) crumbLayer.hidden = !showCrumbs
    if (showCrumbs && mouth) {
      crumbContext.clearRect(0, 0, width, height)
      paintMineCrumbs(crumbContext, mouth, width, height, crumbTimes, now, reduced.matches)
    }
    return cookie
  }

  function drawFallback(cookie: MineCookieFrame | null) {
    if (fallback.hidden) return
    const eating = item === 'cookie' && !!cookie
    const bites = item === 'cookie' ? cookie?.bites ?? (game.state.cookies ? 0 : 3) : 0
    const sprite = `${item}:${bites}`
    if (fallbackSprite !== sprite) {
      fallbackSprite = sprite
      fallback.replaceChildren(mineIcon(item, bites))
    }
    fallback.toggleAttribute('data-eating', eating)
    if (!cookie || !eating) return
    const { point, span } = cookie.mouth, reach = cookie.reach
    const size = Math.min(width * .38, 300)
    const near = Math.min(size, Math.max(48, span * width * 2.05))
    fallback.style.setProperty('--mine-cookie-x', `${(.80 + (point.x - .80) * reach) * 100}%`)
    fallback.style.setProperty('--mine-cookie-y', `${(.73 + (point.y - .73) * reach) * 100}%`)
    fallback.style.setProperty('--mine-cookie-size', `${size + (near - size) * reach}px`)
  }

  function render(now: number) {
    if (!active) return
    animation = requestAnimationFrame(render)
    if (xr || document.hidden || phase !== 'playing') return
    if (stream) vision?.detect(video, now)
    if (strike && now >= strike.at) {
      const result = strike; strike = null
      if (canPlay()) hit(result.item, result.aim, result.damage, now)
    }
    if (projectile && now >= projectile.at) {
      const result = projectile; projectile = null
      if (canPlay()) hit('bow', result.aim, result.damage, now)
    }
    if (phase !== 'playing') return
    updateAim(now)
    renderEffects(now)
    const cookie = renderCookie(now)
    drawFallback(cookie)
    const arrow = projectile ? { aim: projectile.aim, progress: Math.max(0, Math.min(1, (now - projectile.from) / (projectile.at - projectile.from))) } : null
    scene?.draw(item, action, arrow, now, true, reduced.matches,
      drawBow ? { charge: Math.min(1, (now - drawBow.at) / 950), aim: drawBow.aim } : null, cookie, !!game.state.cookies)
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { drawBow = strike = projectile = null; clearMouth(); clearMeal() }
    else resumeQuickLookCamera()
  })
  function resumeQuickLookCamera() {
    if (arResumeCamera && active && !document.hidden) { arResumeCamera = false; void startCamera() }
  }
  window.addEventListener('focus', resumeQuickLookCamera)

  updatePhase()
  return { setActive(on: boolean) {
    active = on
    if (on) { layout(); if (!animation) animation = requestAnimationFrame(render) }
    else {
      cancelAnimationFrame(animation); animation = 0
      xrToken++; xr = arResumeCamera = false
      finishAR = null
      $('xr').hidden = true
      scene?.closeAR()
      finds.length = 0
      $('placements').replaceChildren()
      showMenu()
    }
  } }
}

function debris(capture: MineCapture, view: ReturnType<typeof mineProjection>) {
  const { image, bounds } = capture
  const tile = document.createElement('canvas')
  const span = 16 / Math.max(image.width, image.height)
  tile.width = Math.max(1, Math.round(image.width * span))
  tile.height = Math.max(1, Math.round(image.height * span))
  const ctx = tile.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(image, 0, 0, tile.width, tile.height)
  const data = ctx.getImageData(0, 0, tile.width, tile.height).data
  const pieces = []
  const size = Math.max(4, Math.min(13, Math.round(view.w * bounds.w / tile.width * .65)))
  for (let i = 0; i < data.length / 4; i++) {
    const k = i * 4
    if (data[k + 3]! < 150) continue
    const x = (i % tile.width + .5) / tile.width, y = (Math.floor(i / tile.width) + .5) / tile.height
    pieces.push({ x: view.x + view.w * (bounds.x + x * bounds.w), y: view.y + view.h * (bounds.y + y * bounds.h),
      dx: (x - .5) * 150 + Math.sin(i * 8.15) * 55, dy: (y - .5) * 105 - (i % 9) * 9, size,
      color: `rgb(${data[k]} ${data[k + 1]} ${data[k + 2]})` })
  }
  return pieces
}
