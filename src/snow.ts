import { SnowWorld } from './snow-world'
import { SnowFog } from './snow-fog'
import { createSnowGestures, snowMouth, type SnowMouth, type SnowPointer } from './snow-gestures'
import { createSnowRenderer } from './snow-renderer'
import { createSnowVision, type SnowVisionFeatures } from './snow-vision'
import type { WaterFrame } from './water-touch-tracking'

const cameraIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="3" stroke="currentColor" stroke-width="1.4"/><path d="m16 10 5-3v10l-5-3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>'
export function createSnowExample(root: HTMLElement) {
  root.innerHTML = `<main class="snow-page" data-camera="off" aria-label="Snow 손끝으로 만드는 겨울">
    <video class="snow-video" autoplay muted playsinline aria-hidden="true"></video><canvas class="snow-canvas" aria-label="구름을 찌르면 눈이 내리고 몸과 바닥에 눈이 쌓이는 카메라 화면"></canvas>
    <div class="snow-cloud-buttons"></div>
    <div class="snow-status" role="status"><i></i><span>카메라 꺼짐</span></div>
    <section class="snow-intro experience-start"><div class="start-content"><h1>Snow</h1><p class="start-description">구름을 눌러 눈을 내리고, 쌓인 눈을 굴려보세요.</p><div class="start-actions"><button class="snow-start start-primary" type="button">${cameraIcon}<span class="start-label">카메라로 시작</span></button><button class="snow-start-manual start-secondary" type="button">마우스·터치로 시작</button></div></div></section>
    <p class="snow-feedback" role="status" hidden></p>
    <div class="snow-controls"><button class="snow-camera" type="button" aria-pressed="false">${cameraIcon}<span>카메라 켜기</span></button><button class="snow-retry" type="button" hidden>인식 재연결</button><button class="snow-roll" type="button" aria-label="쌓인 눈 굴리기" title="쌓인 눈 굴리기"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="14" r="6" stroke="currentColor" stroke-width="1.4"/><path d="M14 5a8 8 0 0 1 7 8m-4-2 4 2 1-4M7 12q3-3 4 1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>눈 굴리기</span></button><button class="snow-breath" type="button" aria-label="입김 만들기" aria-pressed="false" title="입김 만들기"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 8h11q5 0 5-3t-4-2M3 12h16q4 0 4 3t-4 2M3 16h8q5 0 5 4t-4 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></button><button class="snow-reset" type="button" aria-label="눈과 성에 초기화" title="다시 시작"><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 8M4 4v6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>
  </main>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const page = $('.snow-page'), canvas = $<HTMLCanvasElement>('.snow-canvas'), video = $<HTMLVideoElement>('.snow-video')
  const renderer = createSnowRenderer(canvas), gestures = createSnowGestures()
  let cloudButtons: HTMLButtonElement[] = []
  let width = 1, height = 1, world = new SnowWorld(1, 1), fog = new SnowFog(1, 1)
  let active = false, animation = 0, lastPaint = 0, generation = 0, stream: MediaStream | null = null, vision: ReturnType<typeof createSnowVision> | null = null
  let cameraState: 'off' | 'requesting' | 'loading' | 'live' | 'partial' = 'off', features: SnowVisionFeatures = { hands: false, body: false, face: false }
  let started = false
  let handCount = 0, mouth: SnowMouth | null = null, lastMouth = 0, breathAge = 0, manualBreath = false, feedbackUntil = 0
  let pointer: { x: number; y: number; px: number; py: number; seen: number; down: boolean } | null = null
  const targets = new Map<number, string>()
  const handBalls = new Map<number, number>()
  let manualRolls = 0
  const blocked = () => !active || document.hidden || !!document.querySelector('#experience-tutorial[open]')
  const frame = (): WaterFrame => ({ width, height, videoWidth: video.videoWidth || width, videoHeight: video.videoHeight || height, mirror: true })
  function feedback(text = '', duration = 0) { $('.snow-feedback').textContent = text; $('.snow-feedback').hidden = !text; feedbackUntil = duration ? performance.now() + duration : 0 }
  function state(value: typeof cameraState) {
    cameraState = value; page.dataset.camera = value
    started ||= !!stream
    $('.snow-intro').hidden = started
    page.dataset.started = String(started)
    $('.snow-start .start-label').textContent = value === 'requesting' ? '카메라 연결 취소' : '카메라로 시작'
    $('.snow-camera').setAttribute('aria-pressed', String(!!stream || value === 'requesting'))
    $('.snow-camera span').textContent = value === 'requesting' ? '연결 취소' : stream ? '카메라 끄기' : '카메라 켜기'
    $('.snow-retry').hidden = value !== 'partial'
    if (value === 'off') $('.snow-status span').textContent = '카메라 꺼짐'
    if (value === 'requesting') $('.snow-status span').textContent = '카메라 연결 중'
  }
  function stopCamera(message = '') {
    generation++; vision?.close(); vision = null; stream?.getTracks().forEach(track => track.stop()); stream = null
    video.pause(); video.srcObject = null; features = { hands: false, body: false, face: false }; handCount = 0
    gestures.reset(); handBalls.clear(); world.clearBody(); mouth = null; targets.clear(); state('off'); feedback(message)
  }
  function roll(x: number, y = height, direction = 0, handId?: number) {
    const ballId = handId === undefined ? undefined : handBalls.get(handId)
    if (ballId !== undefined && !world.balls.some(ball => ball.id === ballId)) {
      feedback('손바닥을 쫙 펴면 새 눈덩이를 시작해요.', 2400); return
    }
    const ball = world.rollSnow(x, y, direction, ballId)
    if (ball) {
      if (handId !== undefined) handBalls.set(handId, ball.id)
      feedback('주먹을 좌우로 움직여 뭉쳐요. 손바닥을 쫙 펴면 새 눈덩이!', 2600)
    } else feedback('바닥에 눈이 조금 더 쌓이면 주먹을 좌우로 움직여주세요.', 2200)
  }
  function connectVision(token: number) {
    vision?.close(); gestures.reset(); handBalls.clear(); mouth = null; handCount = 0; targets.clear(); state('loading')
    vision = createSnowVision({
      progress(task) {
        if (token !== generation || !stream) return
        state('loading')
        const name = task === 'body' ? '몸의 경계' : task === 'face' ? '입 모양' : task === 'hands' ? '손동작' : '손·몸·입술'
        $('.snow-status span').textContent = `${name} 인식 준비 중`
        feedback('영상을 유지하면서 겨울 놀이를 준비하고 있어요…')
      },
      ready(available) {
        if (token !== generation || !stream) return
        features = available; state(available.hands && available.body && available.face ? 'live' : 'partial')
        feedback(available.hands && available.body && available.face ? '검지로 구름을 톡 찔러보세요.' : '일부 인식을 연결하지 못했어요. 영상은 유지 중이며 인식 재연결로 다시 시도할 수 있어요.', 3500)
      },
      result(data) {
        if (token !== generation || !stream) return
        handCount = data.landmarks.length
        const now = performance.now(), mapping = frame()
        const rolls = gestures.update(data.landmarks, data.labels, now, mapping)
        for (const action of rolls) {
          if (action.kind === 'new-ball') {
            handBalls.delete(action.handId); feedback('새 눈덩이 준비! 주먹을 쥐고 좌우로 움직여주세요.', 2400)
          } else roll(action.x * width, action.y * height, action.direction, action.handId)
        }
        if (data.mask) world.setBodyMask(data.mask.data, data.mask.width, data.mask.height, mapping)
        if ('mouth' in data) { mouth = snowMouth(data.mouth ?? null, mapping, mouth?.open); lastMouth = now }
      },
      unavailable() {
        if (token !== generation || !stream) return
        features = { hands: false, body: false, face: false }; gestures.reset(); mouth = null; state('partial')
        feedback('카메라 영상은 유지 중이에요. 인식 재연결을 누르거나 마우스·터치로 체험해보세요.')
      },
    })
  }
  async function startCamera() {
    if (!active) return
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { feedback('카메라는 localhost 또는 HTTPS에서 켤 수 있어요. 구름은 마우스·터치로도 만질 수 있어요.'); return }
    const token = ++generation
    state('requesting'); feedback('카메라 사용을 허용해주세요. 영상은 이 기기 안에서만 처리돼요.')
    let local: MediaStream | undefined
    try {
      local = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30, max: 30 } } })
      if (token !== generation || !active || document.hidden) { local.getTracks().forEach(track => track.stop()); return }
      stream = local; video.srcObject = local; await video.play()
      if (token !== generation || !active) return
      connectVision(token); wake()
      local.getVideoTracks()[0]?.addEventListener('ended', () => { if (token === generation) stopCamera('카메라 연결이 종료됐어요. 다시 켜서 이어갈 수 있어요.') })
    } catch (error) {
      if (token !== generation) { local?.getTracks().forEach(track => track.stop()); return }
      stopCamera(error instanceof DOMException && error.name === 'NotAllowedError' ? '카메라 권한을 허용하면 몸 위에 눈을 쌓고 입김을 불 수 있어요.' : '카메라를 연결하지 못했어요. 연결을 확인하거나 마우스·터치로 체험해주세요.')
    }
  }
  function interact(pointers: SnowPointer[]) {
    const seen = new Set<number>()
    for (const point of pointers) {
      seen.add(point.id)
      const x = point.x * width, y = point.y * height, cloud = world.cloudAt(x, y), man = world.snowmanAt(x, y)
      const key = cloud ? `cloud-${cloud.id}` : man ? `man-${man.id}` : ''
      if (key && key !== targets.get(point.id)) {
        if (cloud) world.pokeCloud(cloud.id)
        else if (man) {
          const result = world.pokeSnowman(man.id)
          if (result) feedback(result.broken ? '포슬포슬, 눈으로 돌아갔어요.' : `살짝 흔들렸어요. ${result.touches} / 3`, 1800)
        }
      }
      targets.set(point.id, key)
      fog.wipe(point.px * width, point.py * height, x, y, Math.max(12, width * .014))
    }
    for (const id of targets.keys()) if (!seen.has(id)) targets.delete(id)
  }
  function render(now: number) {
    animation = 0
    if (blocked()) return
    if (lastPaint && now - lastPaint < 1000 / 62) { animation = requestAnimationFrame(render); return }
    const dt = Math.min(.05, (now - lastPaint) / 1000 || 1 / 60); lastPaint = now
    if (stream) vision?.detect(video, now)
    world.step(dt)
    const pointers = gestures.sample(now, dt)
    if (pointer && (pointer.down || now - pointer.seen < 160)) {
      pointers.push({ id: 2, x: pointer.x, y: pointer.y, px: pointer.px, py: pointer.py }); pointer.px = pointer.x; pointer.py = pointer.y
    }
    const breathing = world.snowing && (manualBreath || !!(mouth?.open && now - lastMouth < 450))
    if (breathing) {
      breathAge += dt
      const x = mouth && !manualBreath ? mouth.x : width * .5, y = mouth && !manualBreath ? mouth.y : height * .52
      const base = mouth && !manualBreath ? Math.max(30, mouth.width * 1.3) : Math.min(width, height) * .13
      fog.breathe(x, y - base * .06, base * (.7 + Math.min(1.1, breathAge * .55)), dt * 1.6)
    } else breathAge = 0
    fog.step(dt); interact(pointers); renderer.render(stream ? video : null, world, fog, pointers)
    cloudButtons.forEach((button, i) => {
      const cloud = world.clouds[i]!
      button.style.width = `${cloud.width}px`; button.style.height = `${cloud.height}px`; button.style.transform = `translate(${cloud.x}px,${cloud.y}px) translate(-50%,-50%)`
    })
    if (cameraState === 'live' || cameraState === 'partial') $('.snow-status span').textContent = `손 ${handCount} · 몸 ${features.body && world.maskCoverage > .01 ? '✓' : '—'} · 입 ${mouth && now - lastMouth < 450 ? '✓' : '—'}`
    page.dataset.flakes = String(world.flakes.length); page.dataset.snowmen = String(world.snowmen.length); page.dataset.balls = String(world.balls.length)
    page.dataset.body = String(world.maskCoverage > .01); page.dataset.breath = String(breathing)
    if (feedbackUntil && now > feedbackUntil) feedback()
    animation = requestAnimationFrame(render)
  }
  function pause() { cancelAnimationFrame(animation); animation = 0; lastPaint = 0 }
  function wake() { if (!animation && !blocked()) { lastPaint = performance.now(); animation = requestAnimationFrame(render) } }
  function reset() {
    world = new SnowWorld(width, height); fog = new SnowFog(width, height); gestures.reset(); handBalls.clear(); manualRolls = 0
    pointer = null; mouth = null; targets.clear(); renderer.resize(width, height); manualBreath = false; $('.snow-breath').setAttribute('aria-pressed', 'false')
    $('.snow-cloud-buttons').innerHTML = world.clouds.map(cloud => `<button type="button" data-cloud="${cloud.id}" aria-label="${cloud.id + 1}번째 구름 찌르기"></button>`).join('')
    cloudButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-cloud]')]
  }
  function resize() {
    const rect = root.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    if (width !== rect.width || height !== rect.height) { width = rect.width; height = rect.height; reset() }
    if (active) wake()
  }
  const toggleCamera = () => { if (stream || cameraState === 'requesting') stopCamera(); else void startCamera() }
  $('.snow-start').addEventListener('click', toggleCamera); $('.snow-camera').addEventListener('click', toggleCamera)
  $('.snow-start-manual').addEventListener('click', () => {
    if (cameraState === 'requesting') stopCamera()
    started = true; state(cameraState); feedback(); $('.snow-camera').focus({ preventScroll: true })
  })
  $('.snow-retry').addEventListener('click', () => { if (stream) connectVision(generation) })
  $('.snow-reset').addEventListener('click', () => { reset(); feedback('새하얀 겨울로 다시 시작해요.', 1500) })
  $('.snow-roll').addEventListener('click', () => {
    roll(width * (manualRolls++ % 2 ? .75 : .25))
  })
  $('.snow-breath').addEventListener('click', () => { manualBreath = !manualBreath; $('.snow-breath').setAttribute('aria-pressed', String(manualBreath)); if (manualBreath && !world.snowing) world.pokeCloud(1) })
  $('.snow-cloud-buttons').addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-cloud]')
    if (button) world.pokeCloud(Number(button.dataset.cloud))
  })
  const move = (event: PointerEvent, down = pointer?.down ?? false) => {
    if (blocked()) return
    const rect = canvas.getBoundingClientRect(), x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height
    if (!pointer || performance.now() - pointer.seen > 200) pointer = { x, y, px: x, py: y, seen: performance.now(), down }
    else { pointer.x = x; pointer.y = y; pointer.seen = performance.now(); pointer.down = down }
  }
  canvas.addEventListener('pointerdown', event => { if (event.pointerType === 'mouse' && event.button !== 0) return; event.preventDefault(); canvas.setPointerCapture(event.pointerId); move(event, true) })
  canvas.addEventListener('pointermove', event => move(event))
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) canvas.addEventListener(name, () => { pointer = null; targets.delete(2) })
  const tutorial = document.querySelector('#experience-tutorial')
  if (tutorial) new MutationObserver(() => { if (blocked()) pause(); else wake() }).observe(tutorial, { attributes: true, attributeFilter: ['open'] })
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stopCamera(); pause() } else wake() })
  new ResizeObserver(resize).observe(root); resize()
  return { setActive(value: boolean) { active = value; if (value) { resize(); wake() } else { stopCamera(); pointer = null; pause() } } }
}
