import { CONSTELLATIONS, constellationSteps } from './constellations'
import './constellation-drawing.css'

type Point = { x: number; y: number }

// SVG keeps the drawing crisp on touch screens without another rendering loop.
export function createConstellationDrawing(container: HTMLElement, send: (message: object) => void, onClose: () => void) {
  const dialog = document.createElement('dialog')
  dialog.className = 'constellation-dialog'
  dialog.setAttribute('aria-labelledby', 'constellation-title')
  dialog.innerHTML = `<button type="button" class="constellation-close" aria-label="별자리 그리기 닫기">×</button>
    <header class="constellation-header"><span>CONNECT YOUR LITTLE STARS</span><h2 id="constellation-title">나의 별자리 그리기</h2><p>별자리를 고르고, 빛나는 별을 순서대로 이어요.</p></header>
    <div class="constellation-layout"><nav class="constellation-choices" aria-label="그릴 별자리 선택"></nav>
      <section class="constellation-workspace" aria-label="별자리 도안">
        <div class="constellation-heading"><div><strong></strong><small></small></div><span class="constellation-count"></span></div>
        <div class="constellation-board" aria-label="빛나는 별을 클릭하거나 손가락으로 이어 그리세요"></div>
        <p class="constellation-status" role="status" aria-live="polite"></p>
        <div class="constellation-footer"><button type="button" class="constellation-reset">처음부터 그리기</button><button type="button" class="constellation-done">잠시 닫기</button></div>
      </section>
    </div>`
  container.append(dialog)
  const get = <T extends HTMLElement>(selector: string) => dialog.querySelector<T>(selector)!
  const choices = get('.constellation-choices'), board = get('.constellation-board')
  const reset = get<HTMLButtonElement>('.constellation-reset'), done = get<HTMLButtonElement>('.constellation-done')
  let value = 0, step = 0, confirmed = 0, complete = false, selecting = false
  let pointer: number | null = null, previous: Point | null = null

  function pathFor(indices: number[], selected: number) {
    const stars = CONSTELLATIONS[selected]!.stars
    return indices.map((index, i) => `${i ? 'L' : 'M'}${stars[index]![0]} ${stars[index]![1]}`).join(' ')
  }
  function miniature(selected: number) {
    const constellation = CONSTELLATIONS[selected]!
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.5">${constellation.strokes.map(stroke => `<path d="${pathFor(stroke, selected)}"/>`).join('')}</g><g fill="currentColor">${constellation.stars.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.3"/>`).join('')}</g></svg>`
  }
  for (let index = 0; index < CONSTELLATIONS.length; index++) {
    const button = document.createElement('button')
    button.type = 'button'; button.dataset.value = String(index)
    button.innerHTML = `${miniature(index)}<span>${CONSTELLATIONS[index]!.name}</span>`
    button.setAttribute('aria-pressed', 'false')
    button.addEventListener('click', () => select(index))
    choices.append(button)
  }

  function stopPointer() {
    const current = pointer; pointer = null; previous = null
    if (current !== null && board.hasPointerCapture(current)) board.releasePointerCapture(current)
  }
  function select(next: number) {
    if (selecting) return
    stopPointer(); selecting = true; render()
    send({ type: 'constellation-select', value: next })
  }
  function render() {
    const constellation = CONSTELLATIONS[value]!, steps = constellationSteps(value), next = steps[step]
    const keyboardFocus = board.contains(document.activeElement)
    const visited = new Set(steps.slice(0, step).map(target => target.star))
    const segments = steps.slice(0, step).filter(target => target.from !== null).map(target => {
      const a = constellation.stars[target.from!]!, b = constellation.stars[target.star]!
      return `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}"/>`
    }).join('')
    const nextPoint = next && constellation.stars[next.star]
    board.dataset.value = String(value); board.dataset.step = String(step); board.dataset.complete = String(complete)
    board.classList.toggle('is-complete', complete)
    board.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="constellation-guide">${constellation.strokes.map(stroke => `<path d="${pathFor(stroke, value)}"/>`).join('')}</g>
      <g class="constellation-ink">${segments}</g>
      ${constellation.stars.map(([x, y], index) => `<circle class="constellation-star${visited.has(index) ? ' is-drawn' : ''}" cx="${x}" cy="${y}" r="${visited.has(index) ? 1.15 : .8}"/>`).join('')}
      ${nextPoint ? `<circle class="constellation-next-ring" cx="${nextPoint[0]}" cy="${nextPoint[1]}" r="3.2"/><circle class="constellation-next-dot" cx="${nextPoint[0]}" cy="${nextPoint[1]}" r="1.5"/><text class="constellation-next-number" x="${Math.min(95, nextPoint[0] + 5)}" y="${Math.max(6, nextPoint[1] - 4)}">${step + 1}</text>` : ''}
    </svg>`
    // Real buttons make the same drawing possible with Tab and Enter, without
    // exposing a second, automatic-completion path.
    constellation.stars.forEach(([x, y], index) => {
      const button = document.createElement('button')
      button.type = 'button'; button.className = 'constellation-star-hit'; button.dataset.star = String(index)
      button.style.left = `${x}%`; button.style.top = `${y}%`
      button.tabIndex = next?.star === index && !selecting ? 0 : -1
      button.setAttribute('aria-label', next?.star === index ? `${step + 1}번째 별 잇기` : `도안의 ${index + 1}번 별`)
      button.setAttribute('aria-disabled', String(next?.star !== index || selecting))
      button.addEventListener('click', event => {
        if (event.detail !== 0) return
        if (next?.star === index) advance()
      })
      board.append(button)
    })
    get('.constellation-heading strong').textContent = constellation.name
    get('.constellation-heading small').textContent = constellation.english
    get('.constellation-count').textContent = `${Math.min(step, steps.length)} / ${steps.length}`
    get('.constellation-status').textContent = selecting ? '새 도안을 펼치고 있어요…' : complete ? `${constellation.name} 완성! 닉네임 위에 1분 동안 떠올라요.` : !next ? '완성한 별자리를 담고 있어요…' : next.from === null && step > 0 ? `${step + 1}번 별에서 새 선을 시작해요.` : `${step + 1}번 별을 눌러요. 드래그로 이어도 좋아요.`
    for (const button of choices.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.value) === value)); button.disabled = selecting
    }
    reset.disabled = selecting || (!step && !complete)
    done.textContent = complete ? '내 별자리 보러 가기' : '잠시 닫기'
    if (keyboardFocus && next && !selecting) board.querySelector<HTMLButtonElement>(`[data-star="${next.star}"]`)?.focus({ preventScroll: true })
  }
  function advance() {
    if (selecting || complete || !dialog.open) return false
    const target = constellationSteps(value)[step]
    if (!target) return false
    send({ type: 'constellation-step', value, step, star: target.star })
    step++; render(); return true
  }
  function localPoint(event: PointerEvent): Point {
    const rect = board.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / rect.width * 100, y: (event.clientY - rect.top) / rect.height * 100 }
  }
  function hitAlong(start: Point, end: Point, radius: number) {
    // Examine intersections in travel order. A long pointer move may cross
    // several consecutive stars, but never accepts a point behind the cursor.
    let consumed = 0
    const dx = end.x - start.x, dy = end.y - start.y, length2 = dx * dx + dy * dy
    for (let guard = 0; guard < 40; guard++) {
      const next = constellationSteps(value)[step]
      if (!next || selecting || complete) break
      const [x, y] = CONSTELLATIONS[value]!.stars[next.star]!
      const projection = length2 ? ((x - start.x) * dx + (y - start.y) * dy) / length2 : 0
      const t = Math.min(1, Math.max(consumed, projection))
      if (Math.hypot(start.x + dx * t - x, start.y + dy * t - y) > radius) break
      if (!advance()) break
      consumed = t
      // A stationary click is exactly one deliberate star, even at a junction.
      if (!length2) break
    }
  }
  board.addEventListener('pointerdown', event => {
    if (selecting || complete || pointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return
    event.preventDefault(); pointer = event.pointerId; board.setPointerCapture(pointer)
    previous = localPoint(event)
    hitAlong(previous, previous, Math.min(6, Math.max(3, (event.pointerType === 'touch' ? 16 : 12) / board.clientWidth * 100)))
  })
  board.addEventListener('pointermove', event => {
    if (event.pointerId !== pointer || !previous) return
    event.preventDefault()
    const current = localPoint(event)
    hitAlong(previous, current, Math.min(6, Math.max(3, (event.pointerType === 'touch' ? 16 : 12) / board.clientWidth * 100)))
    previous = current
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) board.addEventListener(name, stopPointer)
  const close = () => { stopPointer(); if (dialog.open) dialog.close() }
  get('.constellation-close').addEventListener('click', close)
  done.addEventListener('click', close)
  reset.addEventListener('click', () => select(value))
  dialog.addEventListener('close', () => { stopPointer(); onClose() })
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const rect = dialog.getBoundingClientRect()
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close()
  })
  return {
    dialog, close,
    open(nextValue: number, nextStep: number) {
      if (!Number.isInteger(nextValue) || !CONSTELLATIONS[nextValue]) return
      stopPointer(); value = nextValue; step = confirmed = Math.max(0, Math.min(constellationSteps(value).length, nextStep))
      complete = step === constellationSteps(value).length; selecting = false; render()
      if (!dialog.open) dialog.showModal()
    },
    progress(nextValue: number, nextStep: number, finished = false) {
      if (nextValue !== value || selecting || nextStep < confirmed) return
      confirmed = nextStep; step = Math.max(step, nextStep)
      if (finished) { complete = true; stopPointer() }
      render()
    },
  }
}
