export type PaperTurn = { draw(progress: number): void; finish(commit: boolean): void }

// The right page sits under the closed cover. Its left edge and both
// faces of the cover travel together until they reach the open book's spine.
export function openCover(stage: HTMLElement, cover: HTMLElement, spread: HTMLElement, mobile: boolean): PaperTurn {
  const closed = cover.getBoundingClientRect()
  const closedLeft = closed.left - stage.getBoundingClientRect().left
  stage.dataset.turning = 'cover'
  spread.hidden = false
  const opened = spread.getBoundingClientRect()
  const spine = mobile ? 0 : opened.width / 2
  const pageWidth = opened.width - spine
  const lining = document.createElement('div')
  lining.className = 'fortune-cover-lining'
  lining.setAttribute('aria-hidden', 'true')
  if (!mobile) {
    lining.append(spread.firstElementChild!.cloneNode(true))
    lining.style.width = pageWidth + 'px'
    lining.style.height = opened.height + 'px'
    stage.append(lining)
  }

  return {
    draw(p) {
      const t = mobile ? 1 - Math.cos(Math.PI * p / 2) : (1 - Math.cos(Math.PI * p)) / 2
      const x = closedLeft + (spine - closedLeft) * t
      const w = closed.width + (pageWidth - closed.width) * t
      const h = closed.height + (opened.height - closed.height) * t
      const angle = -(mobile ? 90 : 180) * p
      stage.style.height = h + 'px'
      stage.style.perspectiveOrigin = x + 'px ' + h / 2 + 'px'
      spread.style.transform = `translateX(${x - spine}px) scale(${w / pageWidth}, ${h / opened.height})`
      cover.style.transform = `translateX(${x}px) scale(${w / closed.width}, ${h / closed.height}) rotateY(${angle}deg)`
      cover.style.visibility = angle > -90 ? 'visible' : 'hidden'
      if (!mobile) {
        lining.style.transform = `translateX(${x}px) scale(${w / pageWidth}, ${h / opened.height}) rotateY(${angle}deg)`
        lining.style.visibility = angle <= -90 ? 'visible' : 'hidden'
      }
    },
    finish(commit) {
      cover.hidden = commit
      spread.hidden = !commit
      lining.remove()
      stage.style.removeProperty('height')
      stage.style.removeProperty('perspective-origin')
      cover.style.removeProperty('visibility')
      cover.style.removeProperty('transform')
      spread.style.removeProperty('transform')
    },
  }
}

// Keep both layouts at their natural size while the book changes height.
// Only the animation surfaces paint until the turn settles.
export function foldPaper(stage: HTMLElement, spread: HTMLElement, nextPage: readonly HTMLElement[],
  direction: number, mobile: boolean): PaperTurn {
  const oldHeight = spread.getBoundingClientRect().height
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
    fixed.style.height = oldHeight - 2 + 'px'
    layer.append(fixed)
  }
  leaf.append(front, reverse)
  layer.append(leaf)
  stage.append(layer)

  const newHeight = underneath.getBoundingClientRect().height
  layer.style.minHeight = Math.max(oldHeight, newHeight) + 'px'
  function draw(progress: number) {
    const p = Math.max(0, Math.min(1, progress))
    // In portrait the neighboring half of the book is off-screen. Turn the
    // visible face into its binding; rewind the same motion to go backwards.
    const t = (1 - Math.cos(Math.PI * p)) / 2
    const height = oldHeight + (newHeight - oldHeight) * t
    stage.style.height = height + 'px'
    leaf.style.height = height - 2 + 'px'
    const angle = mobile ? -90 * (rightToLeft ? p : 1 - p) : -direction * 180 * p
    leaf.style.transform = `rotateY(${angle}deg)`
    front.style.visibility = Math.abs(angle) < 90 ? 'visible' : 'hidden'
    reverse.style.visibility = !mobile && Math.abs(angle) >= 90 ? 'visible' : 'hidden'
    leaf.style.setProperty('--turn-shadow', String(Math.sin(Math.PI * p)))
  }
  draw(0)
  return {
    draw,
    finish(commit) {
      if (commit) spread.replaceChildren(...nextPage)
      layer.remove()
      stage.style.removeProperty('height')
    },
  }
}
