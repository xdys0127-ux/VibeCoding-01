import cards from './assets/tarot-cards.json'
import meanings from './assets/tarot-meanings.json'
import { TarotGestures } from './tarot-gestures'
import { createTarotCatalog } from './tarot-catalog'
import type { FaceDetector, HandLandmarker } from '@mediapipe/tasks-vision'
import { publicAsset } from './public-asset'

const cardBack = publicAsset('tarot/back.webp')
const VISIBLE_CARD_COUNT = 11

export function createTarotExample(root: HTMLElement) {
  root.innerHTML = `
    <div class="tarot-page">
      <aside class="tarot-intro">
        <div class="tarot-eyebrow">THE LITTLE ORACLE <span>✧</span> 64 CARDS</div>
        <h1>손끝에 닿은,<br> 오늘의 한 장.</h1>
        <p class="tarot-mobile-guide">손바닥으로 섞기 · 검지로 선택 · 엄지와 검지로 뽑기</p>
        <p class="tarot-description">가볍게 섞고, 마음이 가는 순간 골라보세요.<br>어떤 카드가 당신을 기다리고 있을까요?</p>
        <div class="tarot-instructions">
          <div><span>01</span><p><strong>쓸어서 섞기</strong>손바닥을 좌우로 움직여보세요.</p></div>
          <div><span>02</span><p><strong>검지로 고르기</strong>검지를 펴고 움직여 원하는 카드를 선택해요.</p></div>
          <div><span>03</span><p><strong>집어서 펼치기</strong>엄지와 검지를 모으면 선택한 한 장이 펼쳐져요.</p></div>
        </div>
        <div class="tarot-selection" aria-live="polite"><small>YOUR CARD</small><strong>아직 펼쳐지지 않은 이야기</strong><span>64장 중, 당신의 한 장을 골라주세요.</span></div>
        <span class="tarot-edition">GESTURE STUDY <span>—</span> No. 004</span>
      </aside>
      <div class="tarot-experience">
        <div class="tarot-stage" aria-label="타로 카드 선택 공간">
          <video class="tarot-video" autoplay playsinline muted></video>
          <div class="tarot-stage-halo"></div><div class="tarot-orbit"></div>
          <div class="tarot-stage-top"><span>✧ &nbsp; A LITTLE MAGIC</span><span class="tarot-camera-label">카메라 없이 체험 중</span></div>
          <div class="tarot-placeholder"><span>✧</span><p>당신을 기다리는<br><em>작은 우연</em></p></div>
          <div class="tarot-deck" role="group" aria-label="드래그로 움직이거나 눌러서 한 장 뽑는 카드">
            ${Array.from({ length: VISIBLE_CARD_COUNT }, (_, i) => `<button class="tarot-card" data-index="${i}" aria-label="${i + 1}번째 카드 뽑기"><img src="${cardBack}" alt="자개 호랑이와 새가 그려진 카드 뒷면" draggable="false"></button>`).join('')}
          </div>
          <div class="tarot-dimmer" aria-hidden="true"></div>
          <div class="tarot-result" hidden><div class="tarot-flipper"><img class="tarot-result-back" src="${cardBack}" alt="카드 뒷면"><img class="tarot-result-front" alt=""></div><span class="tarot-result-name"></span></div>
          <section class="tarot-reading" aria-label="뽑은 카드의 한 줄 풀이" aria-live="polite" hidden>
            <div><strong class="tarot-reading-title"></strong></div>
            <p class="tarot-reading-meaning"></p>
          </section>
          <div class="tarot-hand-cursor" hidden></div>
          <div class="tarot-stage-note" role="status">카드를 쓸어 움직이거나, 한 장을 눌러보세요.</div>
        </div>
        <div class="tarot-toolbar">
          <button class="tarot-camera" aria-pressed="false"><span>◉</span> 카메라 켜기</button>
          <div class="tarot-actions"><button class="tarot-shuffle">↝ &nbsp; 다시 섞기</button><button class="tarot-draw">한 장 뽑기 <span>↗</span></button></div>
          <button class="tarot-catalog-open" type="button" aria-label="카드 도감" aria-haspopup="dialog" aria-controls="tarot-catalog" aria-expanded="false"><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><rect x="2" y="2" width="6" height="6" rx="1.5" stroke="currentColor"/><rect x="12" y="2" width="6" height="6" rx="1.5" stroke="currentColor"/><rect x="2" y="12" width="6" height="6" rx="1.5" stroke="currentColor"/><rect x="12" y="12" width="6" height="6" rx="1.5" stroke="currentColor"/></svg><span class="tarot-catalog-label">카드 도감</span></button>
        </div>
        <p class="tarot-privacy">마우스 · 터치로도 체험할 수 있어요. 카메라 영상은 기기 안에서만 처리됩니다.</p>
      </div>
    </div>`
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!
  const stage = $('.tarot-stage')
  const deck = $('.tarot-deck')
  const cardEls = Array.from(root.querySelectorAll<HTMLButtonElement>('.tarot-card'))
  const result = $('.tarot-result')
  const reading = $('.tarot-reading')
  const front = $<HTMLImageElement>('.tarot-result-front')
  const note = $('.tarot-stage-note')
  const cameraButton = $<HTMLButtonElement>('.tarot-camera')
  const video = $<HTMLVideoElement>('.tarot-video')
  const cursor = $('.tarot-hand-cursor')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  let active = false
  let visibleCards: typeof cards = []
  let drawing = false
  let hasResult = false
  let animation: Animation | undefined
  let shuffleTimer: ReturnType<typeof setTimeout> | undefined
  let drawGeneration = 0
  let pickedIndex = 5
  let handSelection: number | null = null
  let selectionX: number | null = null
  let cardCenters: number[] = []
  let deckX = 0, deckY = 0
  let drag: { id: number; x: number; y: number; moved: boolean; target: number } | undefined

  function shuffle() {
    if (drawing) return
    handSelection = selectionX = null
    cardCenters = []
    cardEls.forEach(card => card.classList.remove('hovered'))
    // Deal a fresh, unique set from all 64 cards; only these slots can be drawn.
    // Partial Fisher–Yates gives every card the same chance without rendering 64 backs.
    const pool = [...cards]
    for (let i = 0; i < VISIBLE_CARD_COUNT; i++) {
      const j = i + Math.floor(Math.random() * (pool.length - i))
      ;[pool[i], pool[j]] = [pool[j]!, pool[i]!]
    }
    visibleCards = pool.slice(0, VISIBLE_CARD_COUNT)
    hasResult = false
    reading.hidden = true
    $('.tarot-result-name').textContent = ''
    result.hidden = true
    result.classList.remove('revealed')
    stage.classList.remove('has-result')
    deckX = deckY = 0
    deck.style.transform = 'translate(0,0)'
    $('.tarot-selection strong').textContent = '아직 펼쳐지지 않은 이야기'
    $('.tarot-selection>span').textContent = '64장 중, 당신의 한 장을 골라주세요.'
    $('.tarot-draw').innerHTML = '한 장 뽑기 <span>↗</span>'
    cardEls.forEach((card, i) => {
      card.dataset.cardId = String(visibleCards[i]!.id)
      card.style.setProperty('--i', String(i - 5))
      card.style.setProperty('--jitter', `${(Math.random() - .5) * 14}px`)
      if (!reducedMotion && active) card.animate([
        { translate: '0 0', rotate: '0deg' },
        { translate: `${(Math.random() - .5) * 200}px ${-30 - Math.random() * 70}px`, rotate: `${(Math.random() - .5) * 55}deg`, offset: .4 },
        { translate: '0 0', rotate: '0deg' },
      ], { duration: 780, delay: i * 18, easing: 'ease-in-out' })
    })
    deck.classList.add('shuffling')
    clearTimeout(shuffleTimer)
    shuffleTimer = setTimeout(() => deck.classList.remove('shuffling'), 1000)
    note.textContent = '카드가 섞였어요. 검지로 고른 뒤 엄지와 검지로 집어보세요.'
  }
  function moveDeck(dx: number, dy: number) {
    if (drawing) return
    deckX = Math.max(-stage.clientWidth * .16, Math.min(stage.clientWidth * .16, deckX + dx))
    deckY = Math.max(-stage.clientHeight * .08, Math.min(stage.clientHeight * .08, deckY + dy))
    deck.style.transform = `translate(${deckX}px,${deckY}px)`
    cardCenters = []
  }
  function highlight(index: number) {
    pickedIndex = Math.max(0, Math.min(cardEls.length - 1, index))
    cardEls.forEach((card, i) => card.classList.toggle('hovered', i === pickedIndex))
  }
  function selectByHand(x: number) {
    if (!cardCenters.length) {
      const left = stage.getBoundingClientRect().left
      cardCenters = cardEls.map(card => {
        const rect = card.getBoundingClientRect()
        return rect.left + rect.width / 2 - left
      })
    }
    selectionX = selectionX === null ? x : selectionX * .4 + x * .6
    let nearest = 0
    for (let i = 1; i < cardCenters.length; i++) {
      if (Math.abs(cardCenters[i]! - selectionX) < Math.abs(cardCenters[nearest]! - selectionX)) nearest = i
    }
    // Small boundary jitter should not change the card just before a pinch.
    if (handSelection !== null && nearest !== handSelection
      && Math.abs(cardCenters[handSelection]! - selectionX) - Math.abs(cardCenters[nearest]! - selectionX) < 6) return
    handSelection = nearest
    highlight(nearest)
  }
  new ResizeObserver(() => { cardCenters = []; selectionX = null }).observe(stage)
  async function draw(index = pickedIndex) {
    if (drawing || hasResult || !active) return
    drawing = true
    const token = ++drawGeneration
    const card = visibleCards[index]!
    const interpretation = meanings.find(item => item.id === card.id)!
    front.src = publicAsset(card.image)
    front.alt = `${card.id}번 ${card.name} 카드`
    try { await front.decode() } catch {
      if (token === drawGeneration) { drawing = false; note.textContent = '카드를 불러오지 못했어요. 다시 골라주세요.' }
      return
    }
    if (token !== drawGeneration || !active) return
    result.hidden = false
    result.classList.remove('revealed')
    const start = cardEls[index]!.getBoundingClientRect()
    const end = result.getBoundingClientRect()
    animation?.cancel()
    animation = result.animate([
      { transform: `translate(${start.x - end.x}px, ${start.y - end.y}px) scale(.65) rotate(-9deg)`, opacity: .5 },
      { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    ], { duration: reducedMotion ? 0 : 1050, easing: 'cubic-bezier(.2,.7,.15,1)' })
    stage.classList.add('has-result')
    note.textContent = '당신의 한 장이 펼쳐집니다…'
    // Paint the back before starting the flip, including when drawing again.
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    if (token !== drawGeneration || !active) return
    result.classList.add('revealed')
    try { await animation.finished } catch { return }
    if (token !== drawGeneration || !active) return
    drawing = false
    hasResult = true
    $('.tarot-result-name').textContent = `${String(card.id).padStart(2, '0')} · ${card.name}`
    $('.tarot-selection strong').textContent = card.name
    $('.tarot-selection>span').textContent = `No. ${String(card.id).padStart(2, '0')} · 64장 중 당신에게 온 한 장`
    $('.tarot-reading-title').textContent = `${String(card.id).padStart(2, '0')} · ${card.name}`
    $('.tarot-reading-meaning').textContent = interpretation.meaning
    reading.hidden = false
    note.textContent = '손바닥을 쓸어 다시 섞으면 새로운 한 장을 만나요.'
    $('.tarot-draw').textContent = '다시 뽑기 ↗'
  }
  $('.tarot-shuffle').addEventListener('click', shuffle)
  $('.tarot-draw').addEventListener('click', () => { if (hasResult) shuffle(); void draw() })
  deck.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drawing) return
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('.tarot-card')
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, target: Number(target?.dataset.index ?? pickedIndex) }
    deck.setPointerCapture(event.pointerId)
  })
  deck.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return
    if (drag.moved || Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 8) {
      drag.moved = true
      moveDeck(event.clientX - drag.x, event.clientY - drag.y)
      drag.x = event.clientX; drag.y = event.clientY
    }
  })
  deck.addEventListener('pointerup', event => {
    if (drag?.id === event.pointerId && !drag.moved) void draw(drag.target)
    drag = undefined
  })
  deck.addEventListener('pointercancel', () => { drag = undefined })
  cardEls.forEach((card, i) => {
    card.addEventListener('pointerenter', () => highlight(i))
    card.addEventListener('focus', () => highlight(i))
    card.addEventListener('click', event => { if (event.detail === 0) void draw(i) })
  })

  let stream: MediaStream | undefined
  let hands: HandLandmarker | undefined
  let face: FaceDetector | undefined
  let cameraGeneration = 0
  let frame = 0
  let lastFrame = 0
  let lastFace = 0
  let lastVideoTime = -1
  let gestures = new TarotGestures()
  const catalog = createTarotCatalog(root, () => { gestures = new TarotGestures(); handSelection = selectionX = null })
  function stopCamera() {
    cameraGeneration++
    cancelAnimationFrame(frame)
    stream?.getTracks().forEach(track => track.stop())
    stream = undefined
    video.srcObject = null
    hands?.close(); hands = undefined
    face?.close(); face = undefined
    cursor.hidden = true
    handSelection = selectionX = null
    stage.classList.remove('camera-on')
    cameraButton.disabled = false
    cameraButton.innerHTML = '<span>◉</span> 카메라 켜기'
    cameraButton.setAttribute('aria-pressed', 'false')
    $('.tarot-camera-label').textContent = '카메라 없이 체험 중'
    result.style.removeProperty('left'); result.style.removeProperty('top')
  }
  function videoPoint(x: number, y: number) {
    const scale = Math.max(stage.clientWidth / video.videoWidth, stage.clientHeight / video.videoHeight)
    return {
      x: stage.clientWidth - (x * video.videoWidth * scale - (video.videoWidth * scale - stage.clientWidth) / 2),
      y: y * video.videoHeight * scale - (video.videoHeight * scale - stage.clientHeight) / 2,
    }
  }
  function track(now: number) {
    if (!active || !stream || !hands) return
    frame = requestAnimationFrame(track)
    if (catalog.isOpen) return
    if (now - lastFrame < 80 || video.readyState < 2 || video.currentTime === lastVideoTime) return
    lastFrame = now; lastVideoTime = video.currentTime
    try {
      const landmarks = hands.detectForVideo(video, now).landmarks[0]
      const gesture = gestures.update(landmarks, now)
      cursor.hidden = !landmarks
      if (landmarks) {
        const pointer = videoPoint(landmarks[8]!.x, landmarks[8]!.y)
        cursor.style.left = `${pointer.x}px`; cursor.style.top = `${pointer.y}px`
        cursor.style.setProperty('--progress', `${gesture.progress * 360}deg`)
        if (gesture.action === 'select' && !drawing && !hasResult && !deck.classList.contains('shuffling')) selectByHand(pointer.x)
      }
      if (!drawing && (!hasResult || gesture.progress > 0)) note.textContent = gesture.pose
      if (gesture.action === 'shuffle') shuffle()
      if (gesture.action === 'draw' && handSelection !== null && !deck.classList.contains('shuffling')) void draw(handSelection)
      if (face && now - lastFace > 400) {
        lastFace = now
        const box = face.detectForVideo(video, now).detections[0]?.boundingBox
        if (box) {
          const head = videoPoint((box.originX + box.width / 2) / video.videoWidth, box.originY / video.videoHeight)
          const width = parseFloat(getComputedStyle(result).width)
          const height = width * 940 / 600 + 30
          result.style.left = `${Math.max(12, Math.min(stage.clientWidth - width - 12, head.x - width / 2))}px`
          result.style.top = `${Math.max(42, Math.min(stage.clientHeight * .42, stage.clientHeight - height - 120, head.y - height - 14))}px`
        }
      }
    } catch {
      stopCamera(); note.textContent = '손 인식이 중단됐어요. 카메라를 다시 켜거나 마우스로 체험해주세요.'
    }
  }
  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
      note.textContent = '카메라는 HTTPS 또는 localhost에서 사용할 수 있어요. 지금은 카드를 직접 눌러보세요.'; return
    }
    const token = ++cameraGeneration
    cameraButton.disabled = true
    cameraButton.textContent = '카메라 준비 중…'
    note.textContent = '카메라를 연결하고 손 인식을 준비하고 있어요. 처음에는 잠시 걸릴 수 있어요.'
    let localStream: MediaStream | undefined
    let localHands: HandLandmarker | undefined
    let localFace: FaceDetector | undefined
    try {
      localStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      if (token !== cameraGeneration || !active) { localStream.getTracks().forEach(track => track.stop()); return }
      stream = localStream
      const { FilesetResolver, HandLandmarker, FaceDetector } = await import('@mediapipe/tasks-vision')
      if (token !== cameraGeneration || !active) return
      const vision = await FilesetResolver.forVisionTasks(publicAsset('vision/wasm'))
      if (token !== cameraGeneration || !active) return
      localHands = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: publicAsset('vision/models/hand_landmarker.task') }, runningMode: 'VIDEO', numHands: 1,
        minHandDetectionConfidence: .55, minTrackingConfidence: .55,
      })
      if (token !== cameraGeneration || !active) { localHands.close(); return }
      localFace = await FaceDetector.createFromOptions(vision, {
        baseOptions: { modelAssetPath: publicAsset('vision/models/face_detector.tflite') }, runningMode: 'VIDEO', minDetectionConfidence: .5,
      })
      if (token !== cameraGeneration || !active) { localHands.close(); localFace.close(); return }
      hands = localHands; face = localFace
      video.srcObject = stream!
      await video.play()
      if (token !== cameraGeneration || !active) return
      gestures = new TarotGestures(); lastFrame = lastFace = 0; lastVideoTime = -1
      stage.classList.add('camera-on')
      cameraButton.disabled = false
      cameraButton.innerHTML = '<span>◉</span> 카메라 끄기'
      cameraButton.setAttribute('aria-pressed', 'true')
      $('.tarot-camera-label').textContent = 'LIVE · 손 제스처 인식 중'
      note.textContent = '손바닥으로 섞기 · 검지로 선택 · 엄지와 검지로 집어 뽑기'
      frame = requestAnimationFrame(track)
    } catch (error) {
      if (token !== cameraGeneration) return
      if (localHands && localHands !== hands) localHands.close()
      if (localFace && localFace !== face) localFace.close()
      stopCamera()
      note.textContent = error instanceof DOMException && error.name === 'NotAllowedError'
        ? '카메라 권한을 허용하면 손으로 고를 수 있어요. 지금은 마우스나 터치로 체험해주세요.'
        : '카메라를 준비하지 못했어요. 연결을 확인하거나 마우스·터치로 체험해주세요.'
    }
  }
  cameraButton.addEventListener('click', () => { if (stream) { stopCamera(); note.textContent = '카메라를 껐어요. 카드를 직접 눌러도 뽑을 수 있어요.' } else void startCamera() })
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopCamera() })
  shuffle()
  return {
    setActive(value: boolean) {
      active = value
      root.querySelector('.tarot-page')?.classList.toggle('is-active', value)
      if (!value) {
        catalog.close()
        stopCamera(); drawGeneration++; drawing = false; animation?.cancel()
        if (!hasResult) { result.hidden = true; stage.classList.remove('has-result') }
      }
    },
  }
}
