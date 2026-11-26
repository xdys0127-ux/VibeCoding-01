import { CHARACTER_HOLD_MS, chooseCharacter, getCharacterPoints } from './characters'
import { createFireworkRenderer } from './firework-renderer'
import { createFireworkDrawing } from './firework-drawing'

const icons = {
  spark: '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z"/><path d="m20 2 .6 1.4L22 4l-1.4.6L20 6l-.6-1.4L18 4l1.4-.6L20 2Z"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 2v7"/>',
  hold: '<circle cx="12" cy="12" r="8" stroke-dasharray="2 3"/><circle cx="12" cy="12" r="3"/>',
  path: '<path d="M4 18c0-9 16-3 16-12M4 18l-2-3m2 3 3-1M20 6l-3 1m3-1 2 3"/><circle cx="4" cy="18" r="1"/>',
  volume: '<path d="m11 4-5 4H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m11 4-5 4H3v8h3l5 4V4Z"/><path d="m16 9 6 6m0-6-6 6"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .6-1.5 1-1.5 2M12 16h.01"/>',
}
const icon = (name: keyof typeof icons, className = '') => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`

const FULL_CHARGE_MS = 1200
const CHARACTER_TIME_SCALE = .5
const CHARACTER_REVEAL_FRAMES = 22

export function createFireworksExample(root: HTMLElement) {
root.innerHTML = `
  <main class="night" aria-label="인터랙티브 밤하늘 폭죽 놀이터">
    <canvas id="fireworks" tabindex="0" aria-label="클릭하거나 길게 누르세요. 드래그 후 놓으면 경로를 따라 폭죽이 터집니다. ${(CHARACTER_HOLD_MS / 1000).toFixed(1)}초 이상 누르면 가끔 캐릭터 얼굴 폭죽이 나타납니다. 스페이스 키로도 폭죽을 터뜨릴 수 있습니다."></canvas>

    <header class="header">
      <a class="brand" href="./" aria-label="밤의 아틀리에 홈"><span class="brand-mark">${icon('spark')}</span><span>밤의 아틀리에<small>A LITTLE NIGHT MAGIC</small></span></a>
      <div class="header-right"><span class="live"><i></i> 지금, 이 순간의 밤하늘</span><button id="help" class="icon-button help-button" aria-label="사용 방법 보기">${icon('help')}</button></div>
    </header>

    <div class="bottom-area">
      <div class="invitation"><span class="invitation-dot"></span><span id="invitation-text">빈 하늘을 톡 눌러, 첫 불꽃을 피워보세요</span></div>
      <section class="interaction-guide" aria-label="폭죽 사용 방법">
        <div class="guide-item"><span class="guide-icon">${icon('mouse')}</span><div><strong>가볍게 클릭</strong><span>뜻밖의 색, 새로운 불꽃</span></div></div>
        <span class="guide-separator"></span>
        <div class="guide-item"><span class="guide-icon">${icon('hold')}</span><div><strong>꾹 누르기</strong><span>가끔 찾아오는 캐릭터 불꽃</span></div></div>
        <span class="guide-separator"></span>
        <div class="guide-item"><span class="guide-icon">${icon('path')}</span><div><strong>드래그하고 놓기</strong><span>손끝을 따라 이어지는 반짝임</span></div></div>
      </section>
      <footer class="footer">
        <div class="spark-count">${icon('spark')}<span>오늘 밤 피어난 불꽃 <strong id="count">000</strong></span></div>
        <div class="controls"><button id="auto" class="auto-button" aria-pressed="false"><span class="toggle-track"><span></span></span>자동 재생</button><span class="control-divider"></span><button id="sound" class="icon-button" aria-label="소리 켜기" aria-pressed="false" title="소리 켜기">${icon('mute')}</button><button id="fullscreen" class="icon-button" aria-label="전체 화면" title="전체 화면">${icon('expand')}</button></div>
      </footer>
    </div>
    <div id="toast" class="toast" role="status"></div>
    <dialog id="help-dialog"><div class="dialog-top"><span class="dialog-eyebrow">A LITTLE GUIDE</span><button id="close-help" class="icon-button" aria-label="도움말 닫기">${icon('close')}</button></div><span class="dialog-spark">✧</span><h2>당신의 밤하늘을 그려보세요</h2><p>하늘 어디든 클릭하거나 터치하면<br>랜덤한 빛깔과 모양의 불꽃이 피어납니다.</p><div class="help-steps"><p>${icon('mouse')}<span><strong>가볍게 톡</strong>클릭하거나 터치해 불꽃을 피워보세요.</span></p><p>${icon('hold')}<span><strong>조금 더 오래, 꾹</strong>모을수록 더 크게! ${(CHARACTER_HOLD_MS / 1000).toFixed(1)}초 이상 누르면 40% 확률로<br>아홉 친구 중 하나가 랜덤한 빛깔로 찾아와요.</span></p><p>${icon('path')}<span><strong>마음 가는 대로 드래그</strong>손을 놓으면 그린 길을 따라 불꽃이 이어져요.</span></p></div><p class="keyboard-note"><kbd>Space</kbd> 랜덤 불꽃 <span>·</span> 소리와 자동 재생은 아래에서 켤 수 있어요.</p><button id="start" class="start-button">나만의 불꽃 피우기 ${icon('spark')}</button></dialog>
  </main>
`

const originalCanvas = root.querySelector<HTMLCanvasElement>('#fireworks')!
const gpuCanvas = originalCanvas.cloneNode(false) as HTMLCanvasElement
const renderer = createFireworkRenderer(gpuCanvas)
const canvas = renderer ? gpuCanvas : originalCanvas
if (renderer) originalCanvas.replaceWith(canvas)
const overlay = document.createElement('canvas')
overlay.className = 'firework-interaction'
overlay.setAttribute('aria-hidden', 'true')
if (renderer) canvas.after(overlay)
const ctx = (renderer ? overlay : canvas).getContext('2d')!
const countElement = root.querySelector<HTMLElement>('#count')!
const invitationText = root.querySelector<HTMLElement>('#invitation-text')!
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
let width = root.clientWidth
let height = root.clientHeight
let pixelRatio = Math.min(devicePixelRatio || 1, 2)
let count = 0
let auto = false
let sound = false
let lastAuto = 0
let audioContext: AudioContext | undefined
let burstNoise: AudioBuffer | undefined
let lastFrame = 0
let animationId = 0
let particleLayerDirty = false
let overlayDirty = false
let active = true
let suspendedAt: number | null = null
let toastTimer = 0
const palette = [38, 170, 205, 275, 325, 12, 48]

type Point = { x: number; y: number }
type Particle = { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; invLife: number; hue: number; size: number; friction: number; gravity: number; sparkle: boolean; character: boolean; trail: number; scatterX: number; scatterY: number; strokeColor: string; coreColor: string; haloColor: string }
type Flash = { x: number; y: number; hue: number; radius: number; life: number; maxLife: number }
type PendingBurst = { x: number; y: number; scale: number; time: number; hue?: number; shape?: number; quiet?: boolean; character?: number }
const particles: Particle[] = []
const particlePool: Particle[] = []
const flashes: Flash[] = []
const pending: PendingBurst[] = []
let gesture: { id: number; start: number; points: Point[]; current: Point } | null = null

function resize() {
  width = root.clientWidth
  height = root.clientHeight
  pixelRatio = Math.min(devicePixelRatio || 1, 2)
  if (!width || !height) return
  renderer?.resize(width, height, pixelRatio)
  for (const surface of renderer ? [overlay] : [canvas]) {
    surface.width = width * pixelRatio
    surface.height = height * pixelRatio
    surface.style.width = `${width}px`
    surface.style.height = `${height}px`
    surface.getContext('2d')!.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  }
  particleLayerDirty = true
  overlayDirty = true
  drawing.resize(width, height, pixelRatio)
}

function addParticle(x: number, y: number, vx: number, vy: number, life: number, hue: number, size: number, friction: number, gravity: number, sparkle: boolean, character = false, trail = 2.2, scatterX = 0, scatterY = 0) {
  const particle = particlePool.pop() ?? {
    x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, invLife: 0, hue: 0, size: 0, friction: 0, gravity: 0,
    sparkle: false, character: false, trail: 0, scatterX: 0, scatterY: 0, strokeColor: '', coreColor: '', haloColor: '',
  }
  particle.x = x; particle.y = y; particle.vx = vx; particle.vy = vy
  particle.life = life; particle.maxLife = life; particle.invLife = 1 / life
  particle.hue = hue; particle.size = size; particle.friction = friction; particle.gravity = gravity
  particle.sparkle = sparkle; particle.character = character; particle.trail = trail
  particle.scatterX = scatterX; particle.scatterY = scatterY
  if (!renderer) {
    particle.strokeColor = `hsl(${hue},${character ? 95 : 80}%,${character ? 66 : 74}%)`
    particle.coreColor = `hsl(${hue},90%,87%)`
    particle.haloColor = `hsl(${hue},90%,65%)`
  }
  particles.push(particle)
}

function playBurst(scale: number) {
  if (!sound || !audioContext) return
  const duration = .6 + scale * .15
  if (!burstNoise) {
    burstNoise = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * 1.1), audioContext.sampleRate)
    const samples = burstNoise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  }
  const source = audioContext.createBufferSource()
  source.buffer = burstNoise
  source.playbackRate.value = burstNoise.duration / duration
  const filter = audioContext.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1300, audioContext.currentTime)
  filter.frequency.exponentialRampToValueAtTime(90, audioContext.currentTime + duration)
  const gain = audioContext.createGain()
  const level = Math.min(.13, .04 * scale)
  const curve = new Float32Array(48)
  for (let i = 0; i < curve.length; i++) curve[i] = level * (1 - i / (curve.length - 1)) ** 4
  gain.gain.setValueCurveAtTime(curve, audioContext.currentTime, duration)
  source.connect(filter).connect(gain).connect(audioContext.destination)
  source.start()
}

function burst(x: number, y: number, scale = 1, chosenHue?: number, chosenShape?: number, quiet = false, character?: number, size = 1) {
  const hue = chosenHue ?? (character === undefined ? palette[Math.floor(Math.random() * palette.length)]! : Math.random() * 360)
  if (character !== undefined) {
    burstCharacter(x, y, scale, hue, character, size)
  } else {
    const shape = chosenShape ?? Math.floor(Math.random() * 6)
    const amount = Math.floor((reducedMotion ? 50 : 100) * Math.min(scale, 2))
    const rotation = Math.random() * Math.PI * 2
    const smallScreen = (width < 600 ? .75 : 1) * size
    for (let i = 0; i < amount; i++) {
      const angle = i / amount * Math.PI * 2
      let vx: number
      let vy: number
      let velocity = (2.1 + Math.random() * 1.2) * scale * smallScreen
      if (shape === 1) {
        velocity = (2.7 + Math.random() * .3) * scale * smallScreen
        vx = Math.cos(angle) * velocity
        vy = Math.sin(angle) * velocity
      } else if (shape === 2) {
        const t = angle
        vx = 16 * Math.sin(t) ** 3 * .21 * scale * smallScreen
        vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * .21 * scale * smallScreen
      } else if (shape === 3) {
        const ray = Math.floor(i / amount * 10) / 10 * Math.PI * 2 + rotation
        velocity *= .35 + Math.random() * .8
        vx = Math.cos(ray) * velocity
        vy = Math.sin(ray) * velocity
      } else if (shape === 4) {
        velocity *= .65 + .45 * Math.cos(angle * 5)
        vx = Math.cos(angle + rotation) * velocity
        vy = Math.sin(angle + rotation) * velocity
      } else {
        velocity *= Math.sqrt(Math.random())
        vx = Math.cos(angle) * velocity
        vy = Math.sin(angle) * velocity * (shape === 5 ? .7 : 1)
      }
      const life = (shape === 5 ? 120 : 77) + Math.random() * 45
      addParticle(x, y, vx, vy, life, hue + (Math.random() - .5) * 20, (.6 + Math.random() * .9) * Math.sqrt(size), shape === 5 ? .99 : .984, shape === 5 ? .034 : .015, Math.random() > .55)
    }
  }
  if (particles.length > 8500) particlePool.push(...particles.splice(0, particles.length - 8500))
  if (!quiet) {
    count++
    countElement.textContent = String(count).padStart(3, '0')
    invitationText.textContent = character !== undefined ? '반가워요! 밤하늘에 깜짝 친구가 찾아왔어요 ✧' : count === 1 ? '아름다운 시작이에요. 이번엔 길게 눌러볼까요?' : '지금 이 순간, 당신만의 밤하늘'
    playBurst(scale)
  }
}

function burstCharacter(x: number, y: number, scale: number, hue: number, character: number, size = 1) {
  const radius = Math.min((78 + 42 * scale) * (width < 600 ? .75 : 1), width * .4, height * .3) * size
  const points = getCharacterPoints(character)
  const friction = reducedMotion ? .975 : .99
  // Reveal the original face during the initial burst, then keep expanding it
  // as individual sparks spread out and burn away. There is no fixed-size phase.
  const revealFrames = reducedMotion ? 24 : CHARACTER_REVEAL_FRAMES
  const travel = friction * (1 - friction ** revealFrames) / (1 - friction)
  const velocity = radius / travel
  if (!reducedMotion) flashes.push({ x, y, hue, radius: (42 + scale * 8) * size, life: 8, maxLife: 8 })
  for (let index = 0; index < points.length; index += reducedMotion ? 2 : 1) {
    const point = points[index]!
    const life = (reducedMotion ? 44 : 52) + Math.random() * (reducedMotion ? 16 : 26)
    const scatterAngle = Math.random() * Math.PI * 2
    const scatter = (reducedMotion ? .035 : .22) * (.6 + Math.random() * .8) * Math.sqrt(scale) * size
    addParticle(x, y, point.x * velocity, point.y * velocity, life, hue + (Math.random() - .5) * 10,
      (.45 + point.weight * .6) * (.85 + Math.random() * .3) * Math.sqrt(size), friction, .03, true, true,
      1.2, (point.x * .25 + Math.cos(scatterAngle)) * scatter,
      (point.y * .25 + Math.sin(scatterAngle)) * scatter)
  }
  // Fleeting loose embers add the scatter and falling tails of a real burst.
  for (let index = 0; index < (reducedMotion ? 12 : 45); index++) {
    const angle = Math.random() * Math.PI * 2
    const speed = velocity * (.3 + Math.random() * .9)
    const life = 18 + Math.random() * 32
    addParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, life,
      hue + (Math.random() - .5) * 18, .6 + Math.random() * .5, .965, .055, true)
  }
}

function renderGesture(now: number) {
  if (!gesture) return
  const charge = Math.min((now - gesture.start) / FULL_CHARGE_MS, 1)
  const { x, y } = gesture.current
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  if (gesture.points.length > 1) {
    ctx.strokeStyle = 'rgba(233,212,171,.35)'
    ctx.lineWidth = 1
    ctx.setLineDash([2, 7])
    ctx.beginPath()
    gesture.points.forEach((point, index) => index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y))
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.setLineDash([])
    for (const point of gesture.points) {
      ctx.fillStyle = 'rgba(245,219,164,.65)'
      ctx.beginPath()
      ctx.arc(point.x, point.y, 1.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const radius = 15 + charge * 24
  ctx.strokeStyle = 'rgba(232,212,172,.2)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,224,164,.9)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge)
  ctx.stroke()
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 1.8)
  glow.addColorStop(0, `rgba(255,217,146,${.2 + charge * .3})`)
  glow.addColorStop(1, 'rgba(255,217,146,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2)
  ctx.fill()
  if (now - gesture.start > 300) {
    ctx.fillStyle = 'rgba(244,230,205,.8)'
    ctx.font = '11px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText(charge === 1 ? '준비됐어요. 손을 놓아보세요 ✧' : '빛을 모으는 중…', Math.min(width - 95, Math.max(95, x)), Math.max(20, y - radius - 16))
  }
  ctx.restore()
}

function frame(now: number) {
  animationId = 0
  if (!active || document.hidden) return
  const step = Math.min((now - lastFrame) / 16.667 || 1, 2)
  lastFrame = now
  drawing.tick(now)
  if (drawing.paused) return
  const drawParticles = particles.length > 0
  if (overlayDirty || (!renderer && (drawParticles || particleLayerDirty))) ctx.clearRect(0, 0, width, height)
  overlayDirty = flashes.length > 0 || Boolean(gesture)
  ctx.globalCompositeOperation = 'lighter'
  renderer?.begin()
  for (let index = flashes.length - 1; index >= 0; index--) {
    const flash = flashes[index]!
    flash.life -= step
    if (flash.life <= 0) { flashes.splice(index, 1); continue }
    const alpha = flash.life / flash.maxLife
    const radius = flash.radius * (1.4 - alpha * .4)
    const glow = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, radius)
    glow.addColorStop(0, `hsla(${flash.hue},70%,95%,${alpha * .85})`)
    glow.addColorStop(.12, `hsla(${flash.hue},90%,75%,${alpha * .45})`)
    glow.addColorStop(1, `hsla(${flash.hue},90%,65%,0)`)
    ctx.fillStyle = glow
    ctx.fillRect(flash.x - radius, flash.y - radius, radius * 2, radius * 2)
  }
  // One exponent per drag coefficient, not two per particle.
  const standardDrag = .984 ** step, willowDrag = .99 ** step
  const emberDrag = .965 ** step, reducedDrag = .975 ** step
  // Stretch the entire character burst in time, so its face stays visible while
  // continuously expanding instead of surviving longer outside the viewport.
  const characterStep = step * CHARACTER_TIME_SCALE
  const characterDrag = (reducedMotion ? .975 : .99) ** characterStep
  let alive = 0
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i]!
    const particleStep = p.character ? characterStep : step
    p.life -= particleStep
    if (p.life <= 0) { particlePool.push(p); continue }
    particles[alive++] = p
    const remaining = p.life * p.invLife
    if (p.character) {
      // Keep the original black-pixel silhouette under one uniform expansion
      // while it unfolds. Random lifetimes must not warp individual features
      // before the face has formed; scatter starts after that shared phase.
      const revealFrames = reducedMotion ? 24 : CHARACTER_REVEAL_FRAMES
      const scatterAge = Math.max(0, p.maxLife - p.life - revealFrames)
      const spread = Math.min(1, scatterAge / 38) ** 2
      p.vx += p.scatterX * spread * particleStep
      p.vy += p.scatterY * spread * particleStep
    }
    const drag = p.character ? characterDrag : p.friction === .984 ? standardDrag : p.friction === .99 ? willowDrag : p.friction === .965 ? emberDrag : reducedDrag
    p.vx *= drag
    p.vy = p.vy * drag + p.gravity * particleStep
    p.x += p.vx * particleStep
    p.y += p.vy * particleStep
    const fade = p.character ? remaining ** .95 : Math.min(1, remaining * 1.7)
    const alpha = fade * (p.sparkle && remaining < .55 ? .35 + Math.random() * .65 : 1)
    const lineWidth = p.size * (remaining * .5 + .5)
    const tip = p.character ? p.size * 1.2 : 1.3
    const halo = remaining > .7 ? alpha * (p.character ? .025 : .06) : 0
    if (renderer) {
      renderer.add(p.x, p.y, p.vx * p.trail, p.vy * p.trail, alpha, lineWidth, tip, halo, p.hue, p.character)
    } else {
      // The compatible 2D path also caches colors and recycles all particles.
      ctx.globalAlpha = alpha
      ctx.strokeStyle = p.strokeColor
      ctx.lineWidth = lineWidth
      ctx.beginPath()
      ctx.moveTo(p.x - p.vx * p.trail, p.y - p.vy * p.trail)
      ctx.lineTo(p.x, p.y)
      ctx.stroke()
      ctx.globalAlpha = alpha * .9
      ctx.fillStyle = p.coreColor
      ctx.fillRect(p.x - tip / 2, p.y - tip / 2, tip, tip)
      if (halo) {
        ctx.globalAlpha = halo
        ctx.fillStyle = p.haloColor
        ctx.beginPath()
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  particles.length = alive
  if (renderer && (drawParticles || particleLayerDirty)) renderer.flush()
  particleLayerDirty = drawParticles
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  for (let i = pending.length - 1; i >= 0; i--) {
    const b = pending[i]!
    if (now >= b.time) { burst(b.x, b.y, b.scale, b.hue, b.shape, b.quiet, b.character); pending.splice(i, 1) }
  }
  renderGesture(now)
  if (auto && !drawing.enabled && !document.hidden && now - lastAuto > 1600) {
    burst(width * (.12 + Math.random() * .76), height * (.2 + Math.random() * .45), .8 + Math.random() * .6)
    lastAuto = now
  }
  animationId = requestAnimationFrame(frame)
}

function localPoint(event: PointerEvent): Point {
  const rect = canvas.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

canvas.addEventListener('pointerdown', (event) => {
  if (drawing.enabled || event.button !== 0 || gesture) return
  canvas.setPointerCapture(event.pointerId)
  canvas.focus({ preventScroll: true })
  const point = localPoint(event)
  gesture = { id: event.pointerId, start: performance.now(), points: [point], current: point }
})
canvas.addEventListener('pointermove', (event) => {
  if (!gesture || gesture.id !== event.pointerId) return
  gesture.current = localPoint(event)
  const last = gesture.points[gesture.points.length - 1]!
  if (Math.hypot(last.x - gesture.current.x, last.y - gesture.current.y) > 14) gesture.points.push(gesture.current)
})
canvas.addEventListener('pointerup', (event) => {
  if (!gesture || gesture.id !== event.pointerId) return
  const point = localPoint(event)
  const heldMs = performance.now() - gesture.start
  const scale = .8 + Math.min(heldMs / FULL_CHARGE_MS, 1) * 1.9
  const character = chooseCharacter(heldMs)
  const path = [...gesture.points, point]
  const distance = path.reduce((total, point, i) => i ? total + Math.hypot(point.x - path[i - 1]!.x, point.y - path[i - 1]!.y) : 0, 0)
  if (distance > 35) {
    const stride = Math.max(1, Math.ceil(path.length / 26))
    const sequence = path.filter((_, i) => i % stride === 0)
    const end = path[path.length - 1]!
    if (sequence[sequence.length - 1] !== end) sequence.push(end)
    const characterIndex = character === undefined ? -1 : Math.floor(Math.random() * sequence.length)
    sequence.forEach((point, index) => pending.push({ ...point, scale: scale * .75, time: performance.now() + index * 95, character: index === characterIndex ? character : undefined }))
  } else {
    burst(point.x, point.y, scale, undefined, undefined, false, character)
  }
  gesture = null
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
})
const cancelGesture = () => { gesture = null }
canvas.addEventListener('pointercancel', cancelGesture)
canvas.addEventListener('lostpointercapture', cancelGesture)
window.addEventListener('blur', cancelGesture)
canvas.addEventListener('contextmenu', (event) => event.preventDefault())

function toast(message: string) {
  const element = root.querySelector<HTMLElement>('#toast')!
  element.textContent = message
  element.classList.add('visible')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => element.classList.remove('visible'), 2500)
}

const autoButton = root.querySelector<HTMLButtonElement>('#auto')!
autoButton.addEventListener('click', () => {
  auto = !auto
  autoButton.setAttribute('aria-pressed', String(auto))
  lastAuto = 0
  toast(auto ? '밤하늘이 스스로 반짝이기 시작해요' : '이제 당신의 손끝으로 밤하늘을 채워보세요')
})
const soundButton = root.querySelector<HTMLButtonElement>('#sound')!
soundButton.addEventListener('click', async () => {
  try {
    if (!sound) {
      audioContext ??= new AudioContext()
      await audioContext.resume()
    }
    sound = !sound
    soundButton.innerHTML = icon(sound ? 'volume' : 'mute')
    soundButton.setAttribute('aria-pressed', String(sound))
    soundButton.setAttribute('aria-label', sound ? '소리 끄기' : '소리 켜기')
    soundButton.title = sound ? '소리 끄기' : '소리 켜기'
    toast(sound ? '불꽃 소리가 켜졌어요' : '고요한 밤을 즐겨보세요')
  } catch { toast('이 브라우저에서는 소리를 재생할 수 없어요') }
})
root.querySelector('#fullscreen')!.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
    else toast('이 브라우저는 전체 화면을 지원하지 않아요')
  } catch { toast('전체 화면으로 전환할 수 없어요') }
})
document.addEventListener('fullscreenchange', () => {
  root.querySelector('#fullscreen')!.setAttribute('aria-label', document.fullscreenElement ? '전체 화면 종료' : '전체 화면')
})
const dialog = root.querySelector<HTMLDialogElement>('#help-dialog')!
root.querySelector('#help')!.addEventListener('click', () => dialog.showModal())
root.querySelector('#close-help')!.addEventListener('click', () => dialog.close())
root.querySelector('#start')!.addEventListener('click', () => {
  dialog.close()
  canvas.focus()
  burst(width * .5, height * .53, 1.2, 38)
})
dialog.addEventListener('click', (event) => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close() } })
window.addEventListener('keydown', (event) => {
  if (active && !drawing.enabled && event.code === 'Space' && !event.repeat && !dialog.open && (event.target === canvas || event.target === document.body)) {
    event.preventDefault()
    burst(width * (.15 + Math.random() * .7), height * (.25 + Math.random() * .35), 1 + Math.random())
  }
})
window.addEventListener('resize', () => { if (active && !document.hidden) resize() })
function resumeFrames() {
  if (active && !document.hidden && !animationId) {
    lastFrame = performance.now()
    animationId = requestAnimationFrame(frame)
  }
}
document.addEventListener('visibilitychange', () => {
  cancelGesture()
  drawing.setActive(active && !document.hidden)
  if (document.hidden) {
    suspendedAt = performance.now()
    cancelAnimationFrame(animationId); animationId = 0
  } else {
    const now = performance.now()
    if (suspendedAt !== null) for (const burst of pending) burst.time += now - suspendedAt
    suspendedAt = null
    lastAuto = now
    resumeFrames()
  }
})
function clearScene() {
    particlePool.push(...particles); particles.length = 0
    flashes.length = 0; pending.length = 0
    renderer?.begin(); renderer?.flush(); ctx.clearRect(0, 0, width, height)
    particleLayerDirty = overlayDirty = false
}
const drawing = createFireworkDrawing(root, {
  emit(event) { burst(event.x, event.y, event.scale, event.hue, event.shape, false, event.character, event.size) },
  onModeChange(enabled) {
    gesture = null
    clearScene()
    autoButton.disabled = enabled
    lastAuto = performance.now()
  },
  onPlay(restart) {
    if (restart) clearScene()
    if (sound && audioContext?.state === 'suspended') void audioContext.resume().catch(() => {})
  },
  onEdit: clearScene,
  wake: resumeFrames,
})
resize()
resumeFrames()
if (!reducedMotion) {
  const now = performance.now()
  pending.push(
    { x: width * .21, y: height * .48, scale: 1.05, time: now + 250, hue: 38, shape: 5, quiet: true },
    { x: width * .79, y: height * .37, scale: 1.15, time: now + 650, hue: 175, shape: 0, quiet: true },
    { x: width * .65, y: height * .61, scale: .6, time: now + 1050, hue: 38, shape: 1, quiet: true },
  )
}

  return {
    setActive(value: boolean) {
      active = value
      gesture = null
      drawing.setActive(value && !document.hidden)
      if (value) { resize(); lastAuto = performance.now(); resumeFrames() }
      else {
        cancelAnimationFrame(animationId); animationId = 0
        particlePool.push(...particles); particles.length = 0
        flashes.length = 0; pending.length = 0; dialog.close()
        renderer?.begin(); renderer?.flush(); ctx.clearRect(0, 0, width, height)
        particleLayerDirty = overlayDirty = false
      }
    },
  }
}
