export type PaperTurn = { draw(progress: number): void; finish(commit: boolean): void }

// The live spread and the incoming spread share a grid cell to reserve enough
// room for both. Only the animation surfaces paint until the turn settles.
export function foldPaper(stage: HTMLElement, spread: HTMLElement, nextPage: readonly HTMLElement[],
  direction: number, mobile: boolean): PaperTurn {
  const layer = document.createElement('div')
  layer.className = 'fortune-turn-layer'
  layer.inert = true
  layer.setAttribute('aria-hidden', 'true')

  const underneath = spread.cloneNode(false) as HTMLElement
  underneath.classList.add('fortune-underneath')
  underneath.append(...nextPage)
  layer.append(underneath)

  const outgoing = Array.from(spread.children)
  const rightToLeft = direction > 0
  const movingSide = rightToLeft ? 1 : 0
  const leaf = document.createElement('div')
  leaf.className = 'fortune-leaf'
  leaf.dataset.side = mobile ? 'single' : rightToLeft ? 'right' : 'left'

  function surface(name: string, contents: readonly Element[]) {
    const face = document.createElement('div')
    face.className = 'fortune-paper-face ' + name
    face.append(...contents.map(node => node.cloneNode(true)))
    return face
  }

  const front = surface('fortune-front', mobile
    ? (rightToLeft ? outgoing : nextPage) : [outgoing[movingSide]])
  const reverse = surface('fortune-reverse', mobile ? [] : [nextPage[1 - movingSide]])
  if (!mobile || !rightToLeft) {
    const fixed = surface('fortune-stationary', mobile ? outgoing : [outgoing[1 - movingSide]])
    fixed.dataset.side = mobile ? 'single' : rightToLeft ? 'left' : 'right'
    layer.append(fixed)
  }
  leaf.append(front, reverse)
  layer.append(leaf)
  stage.append(layer)

  function draw(progress: number) {
    const p = Math.max(0, Math.min(1, progress))
    // In portrait the neighboring half of the book is off-screen. Turn the
    // visible face into its binding; rewind the same motion to go backwards.
    const angle = mobile ? -90 * (rightToLeft ? p : 1 - p) : -direction * 180 * p
    leaf.style.transform = `rotateY(${angle}deg)`
    front.style.visibility = Math.abs(angle) < 90 ? 'visible' : 'hidden'
    reverse.style.visibility = !mobile && Math.abs(angle) >= 90 ? 'visible' : 'hidden'
    leaf.style.setProperty('--turn-shadow', String(.22 * Math.sin(Math.abs(angle) * Math.PI / 180)))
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
