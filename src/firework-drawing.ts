import { characters, getCharacterPoints } from './characters'

type Point = { x: number; y: number }
type Effect = { shape?: number; character?: number }
export type DrawingStroke = Effect & { points: Point[]; hue: number; size?: number; colorSeed?: number }
export type DrawingEvent = Effect & { x: number; y: number; hue: number; scale: number; size: number; time: number }
const hues = [12, 38, 170, 205, 275, 325]

/** A stroke keeps its random palette on pause, replay, resize and unrelated edits. */
function pathColors(stroke: DrawingStroke, count: number): number[] {
  let state = (stroke.colorSeed ?? Math.round(stroke.hue * 1000)) >>> 0
  let previous = -1
  return Array.from({ length: count }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    let index = Math.floor(state / 4294967296 * (previous < 0 ? hues.length : hues.length - 1))
    if (previous >= 0 && index >= previous) index++
    previous = index
    return hues[index]!
  })
}

/** Sample distance, not pointer event frequency, so touch and mouse play alike. */
export function buildDrawingTimeline(strokes: DrawingStroke[], width: number, height: number): DrawingEvent[] {
  const events: DrawingEvent[] = []
  let time = 0
  for (const stroke of strokes) {
    if (!stroke.points.length) continue
    const first = stroke.points[0]!
    const samples = [first]
    if (stroke.character === undefined) {
      const length = stroke.points.reduce((total, point, i) => i ? total + Math.hypot((point.x - stroke.points[i - 1]!.x) * width, (point.y - stroke.points[i - 1]!.y) * height) : 0, 0)
      const spacing = Math.max(44, length / 88)
      let remaining = spacing
      for (let i = 1; i < stroke.points.length; i++) {
        let start = stroke.points[i - 1]!
        const end = stroke.points[i]!
        let length = Math.hypot((end.x - start.x) * width, (end.y - start.y) * height)
        while (length >= remaining && samples.length < 89) {
          const ratio = remaining / length
          start = { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio }
          samples.push(start)
          length -= remaining
          remaining = spacing
        }
        remaining -= length
      }
      const end = stroke.points[stroke.points.length - 1]!
      const last = samples[samples.length - 1]!
      if (samples.length < 90 && Math.hypot((end.x - last.x) * width, (end.y - last.y) * height) > 1) samples.push(end)
    }
    const colors = stroke.character === undefined && samples.length > 1 ? pathColors(stroke, samples.length) : [stroke.hue]
    for (let i = 0; i < samples.length; i++) {
      const point = samples[i]!
      events.push({ x: point.x * width, y: point.y * height, hue: colors[i] ?? stroke.hue,
        shape: stroke.shape, character: stroke.character,
        scale: stroke.character !== undefined ? 1 : samples.length > 1 ? .55 : 1, size: stroke.size ?? 1, time })
      time += stroke.character !== undefined ? 900 : 95
    }
    time += 240
  }
  return events
}

const svg = (path: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
const shapes = [
  { name: '기본', path: '<path d="M12 3v5m0 8v5M3 12h5m8 0h5M5 5l4 4m6 6 4 4M5 19l4-4m6-6 4-4"/>' },
  { name: '링', path: '<circle cx="12" cy="12" r="8" stroke-dasharray="1 3"/>' },
  { name: '하트', path: '<path d="M12 20S2 14 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 6-10 12-10 12Z"/>' },
  { name: '스파크', path: '<path d="m12 2 1 7 6-5-4 6 7 2-7 1 4 6-6-4-1 7-2-7-6 4 5-6-7-1 7-2-5-6 6 5 2-7Z"/>' },
  { name: '별', path: '<path d="m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1 3-7Z"/>' },
  { name: '버들', path: '<path d="M12 4v16M12 4C3 5 2 12 3 18m9-14c9 1 10 8 9 14M12 4C7 7 6 14 7 20m5-16c5 3 6 10 5 16"/>' },
]

export function createFireworkDrawing(root: HTMLElement, options: {
  emit: (event: DrawingEvent) => void
  onModeChange: (enabled: boolean) => void
  onPlay: (restart: boolean) => void
  onEdit: () => void
  wake: () => void
}) {
  const page = root.querySelector<HTMLElement>('.night')!
  const toggle = document.createElement('button')
  toggle.id = 'firework-drawing-toggle'
  toggle.type = 'button'
  toggle.setAttribute('aria-pressed', 'false')
  toggle.setAttribute('aria-controls', 'firework-drawing-tools')
  toggle.innerHTML = `${svg('<path d="m4 17-1 4 4-1L20 7l-3-3L4 17Zm10-10 3 3"/>')}<span>그리기 모드</span>`
  root.querySelector('.controls')!.prepend(toggle)
  const preview = document.createElement('canvas')
  preview.id = 'firework-drawing-canvas'
  preview.hidden = true
  preview.tabIndex = 0
  preview.setAttribute('aria-label', '불꽃 그리기. 드래그해 경로를 그리고, 캐릭터를 고른 뒤 클릭해 배치하세요.')
  const context = preview.getContext('2d')!
  const tools = document.createElement('section')
  tools.id = 'firework-drawing-tools'
  tools.hidden = true
  tools.setAttribute('aria-label', '불꽃 그리기 도구')
  tools.innerHTML = `
    <div class="drawing-tool-top"><div class="drawing-kinds" role="group" aria-label="불꽃 종류"><button type="button" data-kind="shapes" aria-pressed="true">불꽃</button><button type="button" data-kind="characters" aria-pressed="false">캐릭터</button></div><output class="drawing-count" aria-label="배치한 항목 수">0개</output></div>
    <div class="drawing-palette" role="group" aria-label="불꽃 선택"></div>
    <div class="drawing-size"><label for="firework-drawing-size">크기</label><input id="firework-drawing-size" type="range" min="0.5" max="2" step="0.1" value="1" aria-label="불꽃과 캐릭터 크기" aria-valuetext="100%" title="다음에 그릴 불꽃과 배치할 캐릭터의 크기"><output for="firework-drawing-size">100%</output></div>
    <div class="drawing-object-row" hidden><span>번호로 삭제</span><div class="drawing-objects" role="group" aria-label="번호를 눌러 해당 오브제 삭제"></div></div>
    <div class="drawing-actions"><button class="drawing-clear" type="button" aria-label="그린 내용 모두 지우기">${svg('<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>')}</button><output class="drawing-time">0:00</output><button class="drawing-pause" type="button" aria-pressed="true">${svg('<path d="M8 5v14M16 5v14"/>')}멈춤</button><button class="drawing-play" type="button">${svg('<path d="m8 4 12 8-12 8V4Z"/>')}플레이</button></div>
    <progress class="drawing-progress" max="1" value="0" aria-label="그린 불꽃 재생 진행률"></progress>`
  page.append(preview, tools)
  const $ = <T extends HTMLElement>(selector: string) => tools.querySelector<T>(selector)!
  const sprites = new Map<number, HTMLCanvasElement>()
  let enabled = false
  let active = true
  let playing = false
  let finished = false
  let dirty = true
  let kind = 'shapes'
  let selected: Effect = { shape: 0 }
  let brushSize = 1
  const sizeInput = $<HTMLInputElement>('#firework-drawing-size')
  let width = 1, height = 1, ratio = 1
  const strokes: DrawingStroke[] = []
  let current: (DrawingStroke & { pointer: number }) | null = null
  let events: DrawingEvent[] = []
  let next = 0, elapsed = 0, lastTick = 0, lastUI = -Infinity
  let duration = 0

  function markerPosition(stroke: DrawingStroke): Point {
    const first = stroke.points[0]!
    const radius = stroke.character === undefined ? 0 : Math.min(120 * (width < 600 ? .75 : 1), width * .4, height * .3) * (stroke.size ?? 1)
    return { x: Math.max(12, Math.min(width - 12, first.x * width)), y: Math.max(12, Math.min(height - 12, first.y * height - (radius ? radius + 12 : 0))) }
  }
  function markerAt(point: Point, radius: number) {
    for (let i = strokes.length - 1; i >= 0; i--) {
      const marker = markerPosition(strokes[i]!)
      if (Math.hypot(point.x * width - marker.x, point.y * height - marker.y) <= radius) return i
    }
    return -1
  }

  function sizePreview() {
    const w = enabled ? Math.round(width * ratio) : 1
    const h = enabled ? Math.round(height * ratio) : 1
    if (preview.width !== w || preview.height !== h) {
      preview.width = w; preview.height = h
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  function sprite(index: number) {
    let canvas = sprites.get(index)
    if (!canvas) {
      canvas = document.createElement('canvas'); canvas.width = canvas.height = 320
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#504237'
      for (const point of getCharacterPoints(index)) {
        const size = .8 + point.weight * .9
        ctx.fillRect(160 + point.x * 145, 160 + point.y * 145, size, size)
      }
      sprites.set(index, canvas)
    }
    return canvas
  }
  function drawPreview() {
    context.clearRect(0, 0, width, height)
    if (!enabled || playing) return
    const all = current ? [...strokes, current] : strokes
    all.forEach((stroke, index) => {
      const first = stroke.points[0]!
      const x = first.x * width, y = first.y * height
      if (stroke.character !== undefined) {
        const radius = Math.min(120 * (width < 600 ? .75 : 1), width * .4, height * .3) * (stroke.size ?? 1)
        context.globalAlpha = .82
        context.drawImage(sprite(stroke.character), x - radius, y - radius, radius * 2, radius * 2)
        context.globalAlpha = 1
      } else {
        context.strokeStyle = `hsl(${stroke.hue},55%,36%)`
        let minX = first.x, minY = first.y, maxX = first.x, maxY = first.y
        for (const point of stroke.points) {
          minX = Math.min(minX, point.x); minY = Math.min(minY, point.y)
          maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y)
        }
        if (maxX > minX || maxY > minY) {
          const gradient = context.createLinearGradient(minX * width, minY * height, maxX * width, maxY * height)
          pathColors(stroke, 6).forEach((hue, i) => gradient.addColorStop(i / 5, `hsl(${hue},65%,40%)`))
          context.strokeStyle = gradient
        }
        const size = stroke.size ?? 1
        context.lineWidth = 2 * size
        context.setLineDash([3 * size, 5 * size])
        context.beginPath()
        stroke.points.forEach((point, i) => i ? context.lineTo(point.x * width, point.y * height) : context.moveTo(point.x * width, point.y * height))
        context.stroke(); context.setLineDash([])
        context.globalAlpha = .35
        context.lineWidth = 1
        context.beginPath(); context.arc(x, y, 18 * size, 0, Math.PI * 2); context.stroke()
        context.globalAlpha = 1
      }
      context.fillStyle = '#f8fff0e6'
      context.strokeStyle = '#53634980'
      context.lineWidth = 1
      const marker = markerPosition(stroke)
      context.beginPath(); context.arc(marker.x, marker.y, 10, 0, Math.PI * 2); context.fill(); context.stroke()
      context.fillStyle = '#34443b'; context.font = '9px system-ui'; context.textAlign = 'center'; context.textBaseline = 'middle'
      context.fillText(String(index + 1), marker.x, marker.y)
    })
  }
  function sync() {
    page.dataset.drawingMode = String(enabled)
    page.dataset.drawingState = playing ? 'playing' : finished ? 'finished' : 'paused'
    toggle.setAttribute('aria-pressed', String(enabled))
    preview.hidden = tools.hidden = !enabled
    preview.style.pointerEvents = playing ? 'none' : 'auto'
    tools.classList.toggle('is-playing', playing)
    $('.drawing-count').textContent = strokes.length === 40 ? '40개 · 가득 참' : `${strokes.length}개`
    $<HTMLButtonElement>('.drawing-play').disabled = strokes.length === 0 || playing
    $<HTMLButtonElement>('.drawing-pause').setAttribute('aria-pressed', String(!playing))
    $<HTMLButtonElement>('.drawing-clear').disabled = strokes.length === 0 || playing
    tools.querySelectorAll<HTMLButtonElement>('.drawing-palette button,.drawing-kinds button,.drawing-objects button').forEach(button => { button.disabled = playing })
    sizeInput.disabled = playing
    const seconds = Math.floor(elapsed / 1000)
    $('.drawing-time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
    const progress = $<HTMLProgressElement>('.drawing-progress')
    progress.max = Math.max(1, duration); progress.value = elapsed
  }
  function palette() {
    const target = $('.drawing-palette')
    target.classList.toggle('is-characters', kind === 'characters')
    target.innerHTML = kind === 'shapes'
      ? shapes.map((shape, i) => `<button type="button" data-shape="${i}" aria-label="${shape.name} 불꽃" aria-pressed="${selected.shape === i}">${svg(shape.path)}<span>${shape.name}</span></button>`).join('')
      : characters.map((character, i) => `<button type="button" data-character="${i}" aria-label="${character.name} 캐릭터 불꽃" aria-pressed="${selected.character === i}" title="${character.name}"><img src="${character.source}" alt="" width="36" height="36" draggable="false" loading="lazy"></button>`).join('')
  }
  function edited() {
    dirty = true; finished = false; elapsed = 0; duration = 0
    $('.drawing-object-row').hidden = strokes.length === 0
    $('.drawing-objects').innerHTML = strokes.map((stroke, i) => {
      const name = stroke.character === undefined ? `${shapes[stroke.shape ?? 0]!.name} 불꽃` : characters[stroke.character]!.name
      return `<button type="button" data-delete-index="${i}" aria-label="${i + 1}번 ${name} 삭제" title="${i + 1}번 ${name} 삭제">${i + 1}</button>`
    }).join('')
    options.onEdit()
    sync(); drawPreview()
  }
  function pause() {
    if (!playing) return
    playing = false
    sync(); drawPreview()
  }
  function cancelCurrent() {
    if (!current) return
    const pointer = current.pointer
    current = null
    if (preview.hasPointerCapture(pointer)) preview.releasePointerCapture(pointer)
    drawPreview()
  }
  function removeStroke(index: number) {
    if (!enabled || !active || playing || !strokes[index]) return
    cancelCurrent()
    strokes.splice(index, 1)
    edited()
  }
  function setMode(value: boolean) {
    pause(); cancelCurrent()
    enabled = value
    sizePreview()
    options.onModeChange(value)
    sync(); drawPreview(); options.wake()
  }
  toggle.addEventListener('click', () => setMode(!enabled))
  tools.querySelectorAll<HTMLButtonElement>('[data-kind]').forEach(button => button.addEventListener('click', () => {
    kind = button.dataset.kind!
    if (kind === 'characters' && selected.character === undefined) selected = { character: 0 }
    if (kind === 'shapes' && selected.shape === undefined) selected = { shape: 0 }
    tools.querySelectorAll('[data-kind]').forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)))
    palette(); sync()
  }))
  $('.drawing-palette').addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
    if (!button || playing) return
    selected = button.dataset.character === undefined ? { shape: Number(button.dataset.shape) } : { character: Number(button.dataset.character) }
    palette(); sync()
  })
  sizeInput.addEventListener('input', () => {
    brushSize = Number(sizeInput.value)
    const label = `${Math.round(brushSize * 100)}%`
    $('.drawing-size output').textContent = label
    sizeInput.setAttribute('aria-valuetext', label)
    if (current) { current.size = brushSize; drawPreview() }
  })
  $('.drawing-objects').addEventListener('click', event => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-delete-index]')
    if (!button) return
    const index = Number(button.dataset.deleteIndex)
    removeStroke(index)
    const next = $('.drawing-objects').querySelector<HTMLButtonElement>(`[data-delete-index="${Math.min(index, strokes.length - 1)}"]`)
    ;(next ?? preview).focus({ preventScroll: true })
  })
  $('.drawing-clear').addEventListener('click', () => { if (!playing) { cancelCurrent(); strokes.length = 0; edited() } })
  $('.drawing-pause').addEventListener('click', pause)
  $('.drawing-play').addEventListener('click', () => {
    if (!enabled || !active || !strokes.length || playing) return
    const restart = dirty || finished
    if (restart) {
      events = buildDrawingTimeline(strokes, width, height)
      next = 0; elapsed = 0; duration = (events[events.length - 1]?.time ?? 0) + 5000
      dirty = finished = false
    }
    playing = true; lastTick = performance.now(); lastUI = -Infinity
    options.onPlay(restart)
    sync(); drawPreview(); options.wake()
  })
  const point = (event: PointerEvent): Point => {
    const rect = preview.getBoundingClientRect()
    return { x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)), y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)) }
  }
  preview.addEventListener('pointerdown', event => {
    if (!enabled || !active || playing || current || event.button !== 0) return
    const hit = markerAt(point(event), event.pointerType === 'touch' ? 20 : 13)
    if (hit !== -1) { removeStroke(hit); return }
    if (strokes.length >= 40) return
    preview.setPointerCapture(event.pointerId)
    current = { ...selected, points: [point(event)], hue: hues[Math.floor(Math.random() * hues.length)]!, size: brushSize, colorSeed: Math.floor(Math.random() * 4294967296), pointer: event.pointerId }
    drawPreview()
  })
  preview.addEventListener('pointermove', event => {
    if (!current) {
      if (enabled && !playing) preview.style.cursor = markerAt(point(event), 13) !== -1 ? 'pointer' : 'crosshair'
      return
    }
    if (current.pointer !== event.pointerId) return
    const next = point(event)
    if (current.character !== undefined) current.points[0] = next
    else {
      const last = current.points[current.points.length - 1]!
      if (Math.hypot((next.x - last.x) * width, (next.y - last.y) * height) >= 5) {
        if (current.points.length >= 1200) current.points = current.points.filter((_, i) => i % 2 === 0)
        current.points.push(next)
      }
    }
    drawPreview()
  })
  preview.addEventListener('pointerup', event => {
    if (!current || current.pointer !== event.pointerId) return
    if (current.character !== undefined) current.points[0] = point(event)
    else current.points.push(point(event))
    strokes.push({ shape: current.shape, character: current.character, points: current.points, hue: current.hue, size: current.size, colorSeed: current.colorSeed })
    current = null
    if (preview.hasPointerCapture(event.pointerId)) preview.releasePointerCapture(event.pointerId)
    edited()
  })
  preview.addEventListener('pointercancel', cancelCurrent)
  preview.addEventListener('lostpointercapture', cancelCurrent)
  window.addEventListener('blur', cancelCurrent)
  preview.addEventListener('contextmenu', event => event.preventDefault())
  palette(); sync()
  return {
    get enabled() { return enabled },
    get paused() { return enabled && !playing },
    resize(w: number, h: number, pixelRatio: number) {
      if (width === w && height === h && ratio === pixelRatio) return
      if (playing) pause()
      width = w; height = h; ratio = pixelRatio; dirty = true
      sizePreview()
      drawPreview()
    },
    tick(now: number) {
      if (!enabled || !playing || !active) return
      elapsed += Math.max(0, now - lastTick); lastTick = now
      // A slow frame never releases the whole sequence at once.
      let emitted = 0
      while (next < events.length && events[next]!.time <= elapsed && emitted < 3) {
        options.emit(events[next++]!); emitted++
      }
      if (next === events.length && elapsed >= duration) { playing = false; finished = true; sync(); drawPreview() }
      else if (now - lastUI >= 100) { lastUI = now; sync() }
    },
    setActive(value: boolean) { active = value; if (!value) { pause(); cancelCurrent() } },
  }
}
