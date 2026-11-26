import { HEART_OUTLINE, heartSeam, heartCrease, heartPopRing, heartDomes } from './heart-bubble'
import { createHeartFilm } from './heart-film'
import type { FilmPocket } from './heart-film'

const soundOnIcon = '<path d="m11 4-5 4H3v8h3l5 4V4Z"/><path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>'
const soundOffIcon = '<path d="m11 4-5 4H3v8h3l5 4V4Z"/><path d="m16 9 6 6m0-6-6 6"/>'
const svg = (paths: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`

type Motion = { start: number; press: number; collapse: number; wait: number; refill: number; rest: number }

type Cell = { film: FilmPocket; motion?: Motion; button: HTMLButtonElement; x: number; y: number; size: number; popped: boolean;  }
type Position = { x: number; y: number }

/** Three short, distinct plastic pops, cached once per audio context. */
function createPopSounds(context: AudioContext) {
  return [.09, .14, .115].map((duration, variant) => {
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let index = 0; index < data.length; index++) {
      const t = index / context.sampleRate
      const noise = Math.random() * 2 - 1
      const attack = Math.min(1, t / .0007)
      let sample: number
      if (variant === 0) {
        // Bright, dry plastic crack.
        sample = noise * Math.exp(-t * 95) * .85 + Math.sin(2 * Math.PI * (650 * t - 2300 * t * t)) * Math.exp(-t * 65) * .4
      } else if (variant === 1) {
        // Round, lower-pitched air pop.
        const phase = 2 * Math.PI * (120 * t + 320 * .018 * (1 - Math.exp(-t / .018)))
        sample = Math.sin(phase) * Math.exp(-t * 35) * .9 + noise * Math.exp(-t * 110) * .28
      } else {
        // A crisp double crackle with a small air tail.
        const crackle = Math.exp(-t * 120) + (t > .022 ? .65 * Math.exp(-(t - .022) * 150) : 0)
        sample = noise * crackle * .75 + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 60) * .3
      }
      data[index] = Math.max(-1, Math.min(1, sample * attack))
    }
    return buffer
  })
}

export function createBubbleWrapExample(root: HTMLElement) {
  root.innerHTML = `
    <main class="bubble-page" aria-label="다시 부푸는 투명 하트 뽁뽁이 놀이터">
      <svg width="0" height="0" class="film-clip-defs" aria-hidden="true"><defs><clipPath id="heart-film-clip" clipPathUnits="objectBoundingBox"><path d="${HEART_OUTLINE}" transform="scale(.0083333333 .0092592593)"/></clipPath></defs></svg>
      <div id="bubble-sheet" class="bubble-sheet" role="group" aria-label="클릭, 터치하거나 누른 채 드래그해 뽁뽁이를 터뜨리세요"></div>
      <div class="bubble-top-shade" aria-hidden="true"></div>
      <header class="bubble-header">
        <div><div class="bubble-eyebrow"><span></span> LITTLE JOYS, ONE POP AT A TIME</div><h1>마음껏, 뽁뽁<span>.</span></h1><p>생각은 잠깐 내려놓고, 손끝으로 톡.</p></div>
        <div class="bubble-actions"><button id="bubble-sound" class="bubble-sound" aria-label="뽁뽁이 소리 끄기" aria-pressed="true" title="소리 끄기">${svg(soundOnIcon)}<span>소리 켜짐</span></button><button id="bubble-reset" class="bubble-reset">${svg('<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>')}<span>다시 빵빵하게</span></button></div>
      </header>
      <div class="bubble-bottom-shade" aria-hidden="true"></div>
      <footer class="bubble-footer">
        <span class="bubble-footer-note">작고 확실한 즐거움, 무한 리필.</span>
        <div class="bubble-dock"><div class="bubble-counter"><span class="bubble-counter-icon">${svg('<circle cx="8" cy="8" r="4"/><circle cx="16" cy="16" r="4"/><path d="m16 3 .6 2.4L19 6l-2.4.6L16 9l-.6-2.4L13 6l2.4-.6L16 3Z"/>')}</span><div><span>오늘의 작은 해방</span><strong><span id="bubble-count">000</span><small> POPS</small></strong></div></div><span class="bubble-dock-divider"></span><div class="bubble-tip">${svg('<path d="M8 3H6a3 3 0 0 0-3 3v2m13-5h2a3 3 0 0 1 3 3v2M3 16v2a3 3 0 0 0 3 3h2m8 0h2a3 3 0 0 0 3-3v-2"/><path d="m9 12 2 2 4-4"/>')}<span>톡 누르거나, 쓱 드래그</span></div><span class="bubble-dock-divider"></span><div class="bubble-refill-note"><span class="refill-indicator"></span><span>잠시 후 다시 부풀어요</span></div></div>
        <span class="bubble-footer-label">BUBBLE THERAPY CLUB</span>
      </footer>
      <p id="bubble-announcement" class="sr-only" role="status"></p>
    </main>
  `
  const sheet = root.querySelector<HTMLElement>('#bubble-sheet')!
  const film = createHeartFilm()
  sheet.classList.toggle('has-film', Boolean(film))
  film?.canvas.addEventListener('webglcontextlost', () => sheet.classList.remove('has-film'))
  const moving = new Set<Cell>()
  let motionFrame = 0
  root.style.setProperty('--heart-seam', heartSeam)
  root.style.setProperty('--heart-crease', heartCrease)
  root.style.setProperty('--heart-pop-ring', heartPopRing)
  const heartPath = new Path2D(HEART_OUTLINE)
  const hitContext = document.createElement('canvas').getContext('2d')!
  const counter = root.querySelector<HTMLElement>('#bubble-count')!
  const soundButton = root.querySelector<HTMLButtonElement>('#bubble-sound')!
  const announcement = root.querySelector<HTMLElement>('#bubble-announcement')!
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  const pointers = new Map<number, Position>()
  let cells: Cell[] = []
  let columns = 0
  let rows = 0
  let pitch = 82
  let rowPitch = 74
  let active = false
  let count = 0
  let sound = true
  let context: AudioContext | undefined
  let sounds: AudioBuffer[] = []
  let output: DynamicsCompressorNode | undefined
  const voices = new Set<AudioBufferSourceNode>()
  let fieldWidth = 0
  let fieldHeight = 0
  let resizeFrame = 0

  function playPop() {
    if (!sound) return
    try {
      if (!context) {
        context = new AudioContext()
        sounds = createPopSounds(context)
        output = context.createDynamicsCompressor()
        output.threshold.value = -14
        output.ratio.value = 8
        const master = context.createGain()
        master.gain.value = .65
        output.connect(master).connect(context.destination)
      }
      if (context.state === 'suspended') void context.resume().catch(() => { announcement.textContent = '소리를 재생하려면 소리 버튼을 다시 눌러주세요.' })
      if (voices.size >= 20) voices.values().next().value?.stop()
      const source = context.createBufferSource()
      source.buffer = sounds[Math.floor(Math.random() * sounds.length)]!
      source.connect(output!)
      voices.add(source)
      source.onended = () => { voices.delete(source); source.disconnect() }
      source.start()
    } catch {
      announcement.textContent = '이 브라우저에서는 소리를 재생할 수 없어요. 뽁뽁이는 계속 즐길 수 있어요.'
    }
  }

  function renderFilm() {
    film?.render(cells.map(cell => cell.film), fieldWidth, fieldHeight)
  }

  function updateFallback(cell: Cell) {
    const pressure = cell.film.pressure
    cell.button.style.setProperty('--air-pressure', String(pressure))
    cell.button.style.setProperty('--press-dent', String(cell.film.dent))
    cell.button.dataset.pressure = pressure.toFixed(3)
  }

  function ready(cell: Cell) {
    cell.motion = undefined
    moving.delete(cell)
    cell.film.pressure = 1
    cell.film.dent = cell.film.ripple = 0
    cell.popped = false
    cell.button.dataset.state = 'ready'
    cell.button.dataset.phase = 'full'
    cell.button.setAttribute('aria-pressed', 'false')
    cell.button.removeAttribute('aria-disabled')
    cell.button.setAttribute('aria-label', `하트 뽁뽁이 ${cells.indexOf(cell) + 1}, 터뜨리기`)
    updateFallback(cell)
  }

  function tick(now: number) {
    motionFrame = 0
    if (!active) return
    let dirty = false
    for (const cell of moving) {
      const previous = [cell.film.pressure, cell.film.dent, cell.film.ripple]
      const motion = cell.motion!
      const age = Math.max(0, now - motion.start)
      const refillStart = motion.press + motion.collapse + motion.wait
      if (age < motion.press) {
        const t = age / motion.press
        cell.button.dataset.phase = 'pressing'
        cell.film.pressure = 1 - .06 * t
        cell.film.dent = Math.sin(t * Math.PI * .6) * .8
      } else if (age < motion.press + motion.collapse) {
        const t = (age - motion.press) / motion.collapse
        cell.button.dataset.phase = 'rupturing'
        cell.film.pressure = motion.rest + (.94 - motion.rest) * Math.exp(-t * 5.5)
        cell.film.dent = (1 - t) * .65
        cell.film.ripple = Math.sin(t * 19) * Math.exp(-t * 3) * .65
      } else if (age < refillStart) {
        cell.button.dataset.phase = 'flat'
        cell.film.pressure = motion.rest
        cell.film.dent = cell.film.ripple = 0
      } else if (age < refillStart + motion.refill) {
        const t = (age - refillStart) / motion.refill
        cell.button.dataset.state = 'refilling'
        cell.button.dataset.phase = 'inflating'
        cell.button.setAttribute('aria-label', '주름이 펴지며 다시 부푸는 하트 뽁뽁이')
        const pressure = t * t * (3 - 2 * t)
        cell.film.pressure = motion.rest + (1 - motion.rest) * pressure
        cell.film.dent = 0
        cell.film.ripple = Math.sin(t * 8) * Math.sin(t * Math.PI) * .045
      } else {
        ready(cell)
      }
      updateFallback(cell)
      if (Math.abs(previous[0]! - cell.film.pressure) + Math.abs(previous[1]! - cell.film.dent) + Math.abs(previous[2]! - cell.film.ripple) > .00001) dirty = true
    }
    if (dirty) renderFilm()
    if (moving.size) motionFrame = requestAnimationFrame(tick)
  }

  function pop(cell: Cell, impact: Position = { x: .5, y: .5 }) {
    if (!active || cell.popped) return
    cell.popped = true
    const mode = (cell.film.mode + 1 + Math.floor(Math.random() * 5)) % 6
    cell.film.mode = mode
    cell.film.seed = Math.random() * 100
    cell.film.angle = Math.random() * Math.PI * 2
    cell.film.impactX = impact.x
    cell.film.impactY = impact.y
    cell.button.dataset.popPattern = String(mode)
    cell.button.style.setProperty('--crumple-angle', `${cell.film.angle}rad`)
    cell.button.style.setProperty('--fold-shift', `${(Math.random() - .5) * 12}%`)
    cell.motion = {
      start: performance.now(), press: reducedMotion ? 1 : 55 + Math.random() * 30,
      collapse: reducedMotion ? 1 : 100 + Math.random() * 100,
      wait: 850 + Math.random() * 650, refill: 2400 + Math.random() * 1300,
      rest: .02 + Math.random() * .055,
    }
    cell.button.dataset.state = 'popped'
    cell.button.dataset.phase = 'pressing'
    cell.button.setAttribute('aria-pressed', 'true')
    cell.button.setAttribute('aria-disabled', 'true')
    cell.button.setAttribute('aria-label', '터진 뽁뽁이, 잠시 후 다시 부풀어요')
    count++
    counter.textContent = String(count).padStart(3, '0')
    playPop()
    if (navigator.vibrate) navigator.vibrate(6)
    moving.add(cell)
    if (!motionFrame) motionFrame = requestAnimationFrame(tick)
  }

  function buildSheet() {
    if (!active) return
    const width = sheet.clientWidth
    const height = sheet.clientHeight
    if (!width || !height || (width === fieldWidth && height === fieldHeight)) return
    fieldWidth = width
    fieldHeight = height
    cells = []
    moving.clear()
    cancelAnimationFrame(motionFrame)
    motionFrame = 0
    pointers.clear()
    pitch = width < 600 ? 84 : 112
    rowPitch = pitch * .84
    columns = Math.ceil(width / pitch) + 1
    rows = Math.ceil(height / rowPitch) + 1
    const fragment = document.createDocumentFragment()
    for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
      const x = column * pitch + (row % 2) * pitch / 2
      const y = row * rowPitch
      const size = pitch * 1.08
      const height = size * .9
      const button = document.createElement('button')
      button.className = 'bubble'
      button.type = 'button'
      button.tabIndex = row === 3 && column === 1 ? 0 : -1
      button.dataset.state = 'ready'
      button.setAttribute('aria-label', `하트 뽁뽁이 ${cells.length + 1}, 터뜨리기`)
      button.setAttribute('aria-pressed', 'false')
      button.style.cssText = `left:${x - size / 2}px;top:${y - height / 2}px;width:${size}px;height:${height}px;--heart-dome:${heartDomes[(row * 7 + column * 11) % heartDomes.length]};--reflection-opacity:${.72 + ((row * 17 + column * 13) % 29) / 100}`
      button.innerHTML = '<span class="bubble-rim"></span><span class="bubble-crease"></span><span class="bubble-dome"></span><span class="bubble-pop-ring"></span>'
      const cell: Cell = { film: { x, y, size, pressure: 1, dent: 0, ripple: 0, seed: Math.random() * 100, impactX: .5, impactY: .5, angle: Math.random() * Math.PI * 2, mode: (row + column) % 6 }, button, x, y, size, popped: false }
      button.addEventListener('click', event => { if (event.detail === 0) pop(cell) })
      button.addEventListener('keydown', event => {
        const index = cells.indexOf(cell)
        let target = index
        if (event.key === 'ArrowRight') target++
        else if (event.key === 'ArrowLeft') target--
        else if (event.key === 'ArrowDown') target += columns
        else if (event.key === 'ArrowUp') target -= columns
        else if (event.key === 'Home') target = 0
        else if (event.key === 'End') target = cells.length - 1
        else return
        event.preventDefault()
        target = Math.max(0, Math.min(cells.length - 1, target))
        cell.button.tabIndex = -1
        cells[target]!.button.tabIndex = 0
        cells[target]!.button.focus({ preventScroll: true })
      })
      cells.push(cell)
      fragment.append(button)
    }
    if (film) sheet.replaceChildren(film.canvas, fragment)
    else sheet.replaceChildren(fragment)
    renderFilm()
  }

  function popAt(position: Position) {
    if (position.x < 0 || position.y < 0 || position.x > fieldWidth || position.y > fieldHeight) return
    const row = Math.round(position.y / rowPitch)
    if (row < 0 || row >= rows) return
    const column = Math.round((position.x - (row % 2) * pitch / 2) / pitch)
    if (column < 0 || column >= columns) return
    const cell = cells[row * columns + column]
    if (cell) {
      const x = (position.x - cell.x) / cell.size * 120 + 60
      const y = (position.y - cell.y) / (cell.size * .9) * 108 + 54
      if (hitContext.isPointInPath(heartPath, x, y)) pop(cell, { x: x / 120, y: y / 108 })
    }
  }

  function point(event: PointerEvent): Position {
    const rect = sheet.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function popAlong(from: Position, to: Position) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8))
    for (let step = 1; step <= steps; step++) {
      popAt({ x: from.x + (to.x - from.x) * step / steps, y: from.y + (to.y - from.y) * step / steps })
    }
  }

  sheet.addEventListener('pointerdown', event => {
    if (!active || event.button !== 0) return
    event.preventDefault()
    const position = point(event)
    pointers.set(event.pointerId, position)
    sheet.setPointerCapture(event.pointerId)
    popAt(position)
  })
  sheet.addEventListener('pointermove', event => {
    const previous = pointers.get(event.pointerId)
    if (!previous) return
    const current = point(event)
    popAlong(previous, current)
    pointers.set(event.pointerId, current)
  })
  sheet.addEventListener('pointerup', event => {
    const previous = pointers.get(event.pointerId)
    if (previous) popAlong(previous, point(event))
    pointers.delete(event.pointerId)
    if (sheet.hasPointerCapture(event.pointerId)) sheet.releasePointerCapture(event.pointerId)
  })
  for (const type of ['pointercancel', 'lostpointercapture'] as const) sheet.addEventListener(type, event => pointers.delete(event.pointerId))
  sheet.addEventListener('contextmenu', event => event.preventDefault())
  window.addEventListener('blur', () => pointers.clear())
  soundButton.addEventListener('click', () => {
    sound = !sound
    soundButton.setAttribute('aria-pressed', String(sound))
    soundButton.setAttribute('aria-label', sound ? '뽁뽁이 소리 끄기' : '뽁뽁이 소리 켜기')
    soundButton.title = sound ? '소리 끄기' : '소리 켜기'
    soundButton.innerHTML = `${svg(sound ? soundOnIcon : soundOffIcon)}<span>${sound ? '소리 켜짐' : '소리 꺼짐'}</span>`
    if (!sound) voices.forEach(voice => { try { voice.stop() } catch { /* Already finished. */ } })
  })
  root.querySelector('#bubble-reset')!.addEventListener('click', () => {
    cells.forEach(ready)
    renderFilm()
    announcement.textContent = '모든 뽁뽁이가 다시 빵빵해졌어요.'
  })
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame)
    resizeFrame = requestAnimationFrame(buildSheet)
  })
  observer.observe(sheet)

  return {
    setActive(value: boolean) {
      active = value
      pointers.clear()
      if (value) { buildSheet(); tick(performance.now()) }
      else { cancelAnimationFrame(motionFrame); motionFrame = 0 }
      if (!value) voices.forEach(voice => { try { voice.stop() } catch { /* Already finished. */ } })
    },
  }
}
