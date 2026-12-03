// Fold one sheet about the perpendicular bisector between its corner and the
// dragged corner. The clipped reverse side reflects about that same line.
type Point = { x: number; y: number }
export type PaperTurn = { draw(progress: number, dragY?: number): void; finish(commit: boolean): void }

export function foldPaper(stage: HTMLElement, spread: HTMLElement, nextPage: readonly HTMLElement[],
  direction: number, mobile: boolean, fromTop: boolean): PaperTurn {
  const layer = document.createElement('div')
  layer.className = 'fortune-turn-layer'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')
  const underneath = spread.cloneNode(false) as HTMLElement
  underneath.classList.add('fortune-underneath')
  underneath.append(...nextPage)
  layer.append(underneath)

  const front = document.createElement('div')
  front.className = 'fortune-leaf'
  const back = document.createElement('div')
  back.className = 'fortune-paper-back'
  const ink = document.createElement('div')
  ink.className = 'fortune-paper-ink'
  const stationary = document.createElement('div')
  stationary.className = 'fortune-stationary'
  const side = direction > 0 ? 1 : 0
  const setup = (element: HTMLElement, left: boolean) => {
    element.style.left = left || mobile ? '0' : '50%'
    element.style.width = mobile ? '100%' : '50%'
  }
  if (mobile) {
    front.append(...Array.from(spread.children, el => el.cloneNode(true)))
  } else {
    stationary.append(spread.children[1 - side].cloneNode(true))
    setup(stationary, side === 1)
    layer.append(stationary)
    front.append(spread.children[side].cloneNode(true))
    ink.append(nextPage[1 - side].cloneNode(true))
  }
  setup(front, side === 0)
  setup(back, side === 0)
  back.append(ink)
  layer.append(front, back)
  stage.append(layer)
  const w = stage.clientWidth * (mobile ? 1 : .5)
  const h = stage.clientHeight
  const corners = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]
  const cx = direction > 0 ? w : 0
  const cy = fromTop ? 0 : h
  let verticalPull = 0
  function draw(progress: number, dragY?: number) {
    const p = Math.max(.0001, Math.min(1, progress))
    const dx = direction * 2 * w * p
    if (dragY !== undefined) verticalPull = Math.min(h * .45, Math.max(-h * .45, dragY))
    const bend = (fromTop ? -1 : 1) * Math.min(w * .32, h * .22) - verticalPull
    const dy = bend * Math.sin(Math.PI * p)
    const length = Math.hypot(dx, dy)
    const nx = dx / length, ny = dy / length
    const offset = (cx - dx / 2) * nx + (cy - dy / 2) * ny
    const distance = (v: Point) => nx * v.x + ny * v.y - offset
    const still: Point[] = [], lifted: Point[] = []
    corners.forEach((v, i) => {
      const end = corners[(i + 1) % 4]
      const d = distance(v), e = distance(end)
      if (d >= 0) lifted.push(v)
      if (d <= 0) still.push(v)
      if (d * e < 0) {
        const t = d / (d - e)
        const edge = { x: v.x + (end.x - v.x) * t, y: v.y + (end.y - v.y) * t }
        still.push(edge)
        lifted.push(edge)
      }
    })
    const polygon = (points: Point[]) => points.length < 3 ? 'polygon(0 0,0 0,0 0)' :
      'polygon(' + points.map(v => v.x + 'px ' + v.y + 'px').join(',') + ')'
    front.style.clipPath = polygon(still)
    back.style.clipPath = polygon(lifted)
    const cross = -2 * nx * ny
    back.style.transform = `matrix(${1 - 2 * nx * nx},${cross},${cross},${1 - 2 * ny * ny},${2 * offset * nx},${2 * offset * ny})`
    const line = offset - Math.min(0, nx * w) - Math.min(0, ny * h)
    layer.style.setProperty('--fold-angle', Math.atan2(nx, -ny) + 'rad')
    layer.style.setProperty('--fold-line', line + 'px')
    layer.style.setProperty('--fold-shade', String(.7 * Math.sin(Math.PI * p)))
  }
  draw(0)
  return {
    draw,
    finish(commit) {
      if (commit) spread.replaceChildren(...nextPage)
      layer.remove()
    },
  }
}
