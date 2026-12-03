import type { Flower } from './guestbook-api'

const species = ['데이지', '양귀비', '제비꽃', '해바라기', '코스모스', '물망초', '튤립', '미나리아재비', '카네이션', '초롱꽃']
const asset = (state: string, kind: number) => `${import.meta.env.BASE_URL}guestbook/${state}-${kind}.webp`
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))

export function createGarden(scene: HTMLElement) {
  const plants = scene.querySelector<HTMLElement>('.garden-plants')!
  const stories = scene.querySelector<HTMLElement>('.garden-stories')!
  const stems = scene.querySelector<SVGSVGElement>('.garden-leaders')!
  const opened = new Map<HTMLButtonElement, HTMLElement>()

  function positionStories() {
    const sceneBox = scene.getBoundingClientRect()
    if (!sceneBox.width || !opened.size) return
    const occupied: DOMRect[] = []
    const flowerHeads = Array.from(plants.querySelectorAll('button'), plant => {
      const r = plant.getBoundingClientRect()
      return new DOMRect(r.left - sceneBox.left, r.top - sceneBox.top, r.width, r.height * .8)
    })
    stems.replaceChildren()
    const nearestSky = [...opened].sort(([a], [b]) => a.offsetTop - b.offsetTop)
    const heading = scene.querySelector('header')!.getBoundingClientRect()
    const minTop = Math.max(8, heading.bottom - sceneBox.top + 8)
    for (const [button, card] of nearestSky) {
      const plant = button.getBoundingClientRect()
      const x = plant.left - sceneBox.left + plant.width / 2
      const y = plant.top - sceneBox.top + plant.height * .13
      const { offsetWidth: w, offsetHeight: h } = card
      const preferred = clamp(x - w / 2, 8, sceneBox.width - w - 8)
      let best: { left: number; top: number; score: number } | undefined
      for (let top = clamp(y - h - 12, 8, sceneBox.height - h - 8); top >= 4; top -= 8) {
        for (const left of [preferred, 8, sceneBox.width - w - 8, ...occupied.flatMap(r => [r.left - w - 8, r.right + 8])]) {
          if (left < 4 || left + w > sceneBox.width - 4) continue
          let cost = Math.abs(left - preferred) + 1.4 * Math.abs(y - h - 12 - top)
          cost += Math.max(0, minTop - top) * 120
          if (top < 68 && left + w > sceneBox.width - 72) cost += 50000
          for (const rect of [...occupied, ...flowerHeads]) {
            const overlapW = Math.max(0, Math.min(left + w + 5, rect.right) - Math.max(left - 5, rect.left))
            const overlapH = Math.max(0, Math.min(top + h + 5, rect.bottom) - Math.max(top - 5, rect.top))
            cost += overlapW * overlapH * (occupied.includes(rect) ? 100 : 1)
          }
          if (!best || cost < best.score) best = { left, top, score: cost }
        }
      }
      const left = best?.left ?? preferred, top = best?.top ?? 8
      card.style.left = left + 'px'
      card.style.top = top + 'px'
      occupied.push(new DOMRect(left, top, w, h))
      const tail = clamp(x, left + 16, left + w - 16)
      card.style.setProperty('--tail', (tail - left) + 'px')
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
      for (const [attr, value] of Object.entries({ x1: tail, y1: top + h, x2: x, y2: y })) line.setAttribute(attr, String(value))
      stems.append(line)
    }
  }

  function close(button: HTMLButtonElement) {
    opened.get(button)?.remove()
    opened.delete(button)
    scene.classList.toggle('is-reading', opened.size > 0)
    button.setAttribute('aria-expanded', 'false')
    button.removeAttribute('aria-controls')
  }
  function clear() {
    for (const button of opened.keys()) close(button)
    stems.replaceChildren()
  }
  function open(button: HTMLButtonElement, row: Flower) {
    if (opened.size === 3) close(opened.keys().next().value!)
    const card = document.createElement('article')
    card.className = 'garden-story'
    card.id = `story-${row.id}`
    const name = document.createElement('strong')
    const message = document.createElement('p')
    name.textContent = row.name
    message.textContent = row.message
    card.append(name, message)
    stories.append(card)
    opened.set(button, card)
    scene.classList.add('is-reading')
    button.setAttribute('aria-expanded', 'true')
    button.setAttribute('aria-controls', card.id)
    positionStories()
  }
  scene.addEventListener('click', event => {
    if (event.target instanceof Element && !event.target.closest('button, a, .garden-story, nav')) clear()
  })
  scene.addEventListener('keydown', event => { if (event.key === 'Escape') clear() })
  new ResizeObserver(positionStories).observe(scene)
  void document.fonts.ready.then(positionStories)

  return {
    clear,
    render(rows: Flower[], freshlyPlanted?: string) {
      clear()
      plants.replaceChildren()
      // Allocate nearest free patch first to older flowers, with stable jitter from the database.
      const patches = [0, 1, 2, 3, 4, 5]
      let fresh: HTMLButtonElement | undefined
      for (const row of [...rows].reverse()) {
        const distance = (p: number) => (row.x - (p % 3 + .5) / 3) ** 2 + (row.y - (Math.floor(p / 3) + .5) / 2) ** 2
        patches.sort((a, b) => distance(a) - distance(b))
        const patch = patches.shift()!
        const x = 17 + (patch % 3) * 32 + (row.x - .5) * 12
        const depth = Math.floor(patch / 3)
        const y = 62 + depth * 29 + (row.y - .5) * 8
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'garden-flower'
        button.style.left = x + '%'
        button.style.top = y + '%'
        button.style.setProperty('--depth', String(.76 + depth * .24))
        button.style.setProperty('--delay', `${-row.x * 6}s`)
        button.style.setProperty('--wind', `${4 + row.y * 2}s`)
        button.style.zIndex = String(Math.round(y))
        button.setAttribute('aria-label', `${row.name}의 ${species[row.flower]} 방명록`)
        button.setAttribute('aria-expanded', 'false')
        const sway = document.createElement('span')
        sway.className = 'garden-sway'
        for (const state of ['flower', 'bud']) {
          const img = new Image()
          img.src = asset(state, row.flower)
          img.alt = ''
          img.className = `garden-${state}-image`
          img.draggable = false
          sway.append(img)
        }
        button.append(sway)
        button.addEventListener('click', () => {
          if (opened.has(button)) { close(button); positionStories() }
          else open(button, row)
        })
        plants.append(button)
        if (row.id === freshlyPlanted) {
          button.classList.add('is-planted')
          fresh = button
        }
      }
      if (fresh) open(fresh, rows.find(row => row.id === freshlyPlanted)!)
    },
  }
}
