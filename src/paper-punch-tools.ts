type Point = [number, number]
type PunchSettings = { overlap: boolean; custom: boolean; outline: Point[] }

export const punchEditor = `<dialog class="paper-editor" aria-labelledby="paper-editor-title">
  <header><h2 id="paper-editor-title">나만의 펀칭</h2>
    <button class="paper-editor-close" type="button" aria-label="편집 닫기">×</button></header>
  <p id="paper-draw-hint">손가락이나 마우스로 모양을 한 번에 그려 주세요. 손을 떼면 윤곽이 닫혀요.</p>
  <svg class="paper-drawing" viewBox="0 0 200 200" tabindex="0" role="group" aria-label="펀칭 모양 그리기" aria-describedby="paper-draw-hint paper-key-hint">
    <path fill-rule="evenodd"/><circle class="paper-pen" r="3" cx="100" cy="100"/>
  </svg>
  <p id="paper-key-hint">방향키로 이동 · 스페이스로 점 찍기 · Enter로 마무리</p>
  <div class="paper-editor-line"><span role="status"></span><button class="paper-erase" type="button">다시 그리기</button></div>
  <footer><button class="paper-original" type="button">기본 모양 사용</button>
    <button class="paper-apply" type="button" disabled>내 모양 적용</button></footer>
</dialog>`

const storageKey = 'paper-punch.cuts.v1'
const limit = 384
function readSettings(): PunchSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}')
    const outline = saved.outline
    if (Array.isArray(outline) && outline.length <= limit && outline.every(p => Array.isArray(p) &&
      p.length === 2 && p.every(n => Number.isFinite(n) && n >= 0 && n <= 200))) {
      return { overlap: saved.overlap === true, custom: saved.custom === true && !!makeDie(outline), outline }
    }
  } catch { /* Drawing is also available without local storage. */ }
  return { overlap: false, custom: false, outline: [] }
}
function makeDie(points: Point[]) {
  if (points.length < 3) return null
  const path = new Path2D()
  path.moveTo(...points[0])
  for (const point of points.slice(1)) path.lineTo(...point)
  path.closePath()
  // Locate an interior point even for crescents or crossing strokes. The
  // widest filled square gives the silhouette edge some ink on both sides.
  const sample = document.createElement('canvas'), side = 64
  sample.width = sample.height = side
  const ctx = sample.getContext('2d')!
  ctx.scale(side/200, side/200); ctx.fill(path, 'evenodd')
  const rgba = ctx.getImageData(0,0,side,side).data
  const squares = new Uint8Array(side * side)
  let filled = 0, largest = 0, cx = 0, cy = 0
  for (let y=0, i=0; y<side; y++) for (let x=0; x<side; x++,i++) {
    if (rgba[i*4+3] < 128) continue
    filled++
    const span = 1 + (x && y ? Math.min(squares[i-1], squares[i-side], squares[i-side-1]) : 0)
    squares[i] = span
    if (span > largest) {
      largest = span; cx = (x+1-span/2)*200/side; cy = (y+1-span/2)*200/side
    }
  }
  if (filled < 6) return null
  const radius = Math.max(...points.map(([x,y]) => Math.hypot(x-cx,y-cy)))
  const die = new Path2D()
  die.addPath(path, { a: 1/radius, d: 1/radius, e: -cx/radius, f: -cy/radius })
  return die
}

export function createPunchTools(page: HTMLElement, update: (overlap: boolean, die: Path2D | null, explicit: boolean) => void) {
  const toggle = page.querySelector<HTMLButtonElement>('.paper-placement')!
  const edit = page.querySelector<HTMLButtonElement>('.paper-custom')!
  const dialog = page.querySelector<HTMLDialogElement>('.paper-editor')!
  const pad = dialog.querySelector<SVGSVGElement>('.paper-drawing')!
  const path = pad.querySelector('path')!, pen = pad.querySelector('circle')!
  const apply = dialog.querySelector<HTMLButtonElement>('.paper-apply')!
  const status = dialog.querySelector<HTMLElement>('[role=status]')!
  const settings = readSettings()
  let draft: Point[] = [], previous: Point[] = [], pointer: number | null = null
  let keyboard = false, cursor: Point = [100,100]

  function sync(explicit: boolean) {
    toggle.setAttribute('aria-pressed', String(settings.overlap))
    toggle.querySelector('span')!.textContent = settings.overlap ? '겹침' : '주변'
    toggle.title = settings.overlap ? '겹침 배치 · 누르면 주변 배치' : '주변 배치 · 누르면 겹침 배치'
    edit.dataset.selected = String(settings.custom)
    update(settings.overlap, settings.custom ? makeDie(settings.outline) : null, explicit)
    if (explicit) {
      try { localStorage.setItem(storageKey, JSON.stringify(settings)) } catch { /* Keep the in-memory die. */ }
    }
  }
  toggle.addEventListener('click', () => { settings.overlap = !settings.overlap; sync(true) })

  function render(closed: boolean) {
    const trace = draft.map(([x,y], i) => (i ? 'L' : 'M') + x + ' ' + y).join(' ')
    path.setAttribute('d', trace + (closed && draft.length > 2 ? ' Z' : ''))
    pad.dataset.closed = String(closed)
    apply.disabled = !closed || !makeDie(draft)
  }
  function finish() {
    keyboard = false; pointer = null
    render(true)
    status.textContent = apply.disabled ? '면이 생기도록 조금 더 넓게 그려 주세요.' : ''
  }
  edit.addEventListener('click', () => {
    draft = [...settings.outline]; pointer = null; keyboard = false
    status.textContent = ''; render(true); dialog.showModal()
  })
  dialog.querySelector('.paper-editor-close')!.addEventListener('click', () => dialog.close())
  dialog.querySelector('.paper-erase')!.addEventListener('click', () => {
    draft = []; keyboard = false; status.textContent = ''; render(false); pad.focus()
  })
  dialog.querySelector('.paper-original')!.addEventListener('click', () => {
    settings.custom = false; sync(true); dialog.close()
  })
  apply.addEventListener('click', () => {
    if (apply.disabled) return
    settings.custom = true; settings.outline = [...draft]; sync(true); dialog.close()
  })
  function addPoint(point: Point) {
    const last = draft.at(-1)
    if (last && Math.hypot(point[0]-last[0], point[1]-last[1]) < 1.5) return
    if (draft.length === limit) draft = draft.filter((_, i) => i % 2 === 0)
    draft.push(point)
  }
  function position(event: PointerEvent): Point {
    const rect = pad.getBoundingClientRect()
    const coordinate = (value: number) => Math.round(Math.max(0, Math.min(200, value * 200)))
    return [coordinate((event.clientX-rect.left)/rect.width), coordinate((event.clientY-rect.top)/rect.height)]
  }
  pad.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return
    pointer = event.pointerId; pad.setPointerCapture(pointer); keyboard = false
    previous = draft; draft = [position(event)]; status.textContent = ''; render(false)
  })
  pad.addEventListener('pointermove', event => {
    if (pointer !== event.pointerId) return
    addPoint(position(event)); render(false)
  })
  pad.addEventListener('pointerup', event => {
    if (pointer !== event.pointerId) return
    addPoint(position(event)); finish()
  })
  pad.addEventListener('lostpointercapture', event => {
    if (pointer === event.pointerId) { pointer = null; draft = previous; render(true) }
  })
  pad.addEventListener('keydown', event => {
    if (pointer !== null) return
    const directions: Record<string, Point> = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }
    const dir = directions[event.key]
    if (dir) {
      event.preventDefault()
      const step = event.shiftKey ? 1 : 8
      cursor = [Math.max(0,Math.min(200,cursor[0]+dir[0]*step)), Math.max(0,Math.min(200,cursor[1]+dir[1]*step))]
      pen.setAttribute('cx', String(cursor[0])); pen.setAttribute('cy', String(cursor[1]))
    } else if (event.key === ' ') {
      event.preventDefault()
      if (!keyboard) { draft = []; keyboard = true; status.textContent = '' }
      addPoint(cursor); render(false)
    } else if (event.key === 'Enter' && keyboard) { event.preventDefault(); finish() }
  })
  return { restore: () => sync(false), close: () => { if (dialog.open) dialog.close() } }
}
