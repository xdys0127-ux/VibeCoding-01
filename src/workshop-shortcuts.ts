const layoutKey = 'workshop.shortcuts.v1'
const clamp = (value: number) => Math.min(1, Math.max(0, value))
type Position = { x: number; y: number }

function readPositions(links: HTMLAnchorElement[]) {
  const positions = new Map<HTMLAnchorElement, Position>()
  try {
    const saved = JSON.parse(localStorage.getItem(layoutKey) ?? '{}')
    for (const link of links) {
      const point = saved?.[link.hash.slice(1)]
      if (Number.isFinite(point?.x) && Number.isFinite(point?.y)) {
        positions.set(link, { x: clamp(point.x), y: clamp(point.y) })
      }
    }
  } catch { /* A blocked or invalid storage record leaves the default layout available. */ }
  return positions
}

export function mountWorkshopShortcuts(desktop: HTMLElement, links: HTMLAnchorElement[]) {
  const mouse = matchMedia('(hover: hover) and (pointer: fine)')
  let positions = readPositions(links)
  let selected: HTMLAnchorElement | null = null, precedingClick: HTMLAnchorElement | null = null
  let skippedClick: HTMLAnchorElement | null = null, touch = false
  let drag: {
    link: HTMLAnchorElement; id: number; from: Position; grip: Position; point?: Position
  } | null = null
  const targetShortcut = (target: EventTarget | null) =>
    target instanceof Element ? target.closest<HTMLAnchorElement>('.workshop-example') : null
  const range = (link: HTMLAnchorElement) => ({
    x: Math.max(0, desktop.clientWidth - link.offsetWidth),
    y: Math.max(0, desktop.clientHeight - link.offsetHeight),
  })

  function place(link: HTMLAnchorElement, point?: Position) {
    if (!point || !mouse.matches) { link.style.translate = ''; return }
    const bounds = range(link)
    // Translations keep the original cell occupied when an icon moves away.
    link.style.translate = `${point.x * bounds.x - link.offsetLeft}px ${point.y * bounds.y - link.offsetTop}px`
  }

  function refresh() {
    desktop.toggleAttribute('data-shortcut-desktop', mouse.matches)
    if (!desktop.clientWidth) return
    for (const link of links) place(link, drag?.link === link && drag.point ? drag.point : positions.get(link))
  }

  function select(link: HTMLAnchorElement | null) {
    selected?.removeAttribute('data-shortcut-selected')
    selected = link
    selected?.setAttribute('data-shortcut-selected', '')
  }

  function finishDrag(save: boolean) {
    if (!drag) return
    const { link, point } = drag
    drag = null
    link.removeAttribute('data-shortcut-dragging')
    if (!point) return
    skippedClick = link
    precedingClick = null
    if (save) {
      positions.set(link, point)
      try {
        const latest = readPositions(links)
        latest.set(link, point)
        localStorage.setItem(layoutKey, JSON.stringify(Object.fromEntries(
          Array.from(latest, ([shortcut, position]) => [shortcut.hash.slice(1), position]),
        )))
        positions = latest
      } catch { /* The move can still be used until the page is closed. */ }
    }
    refresh()
  }

  desktop.addEventListener('pointerdown', event => {
    touch = event.pointerType === 'touch'
    if (!mouse.matches || touch || event.button !== 0 || drag) return
    skippedClick = null
    const link = targetShortcut(event.target)
    select(link)
    if (!link) { precedingClick = null; return }
    const box = link.getBoundingClientRect()
    drag = {
      link, id: event.pointerId,
      from: { x: event.clientX, y: event.clientY },
      grip: { x: event.clientX - box.left, y: event.clientY - box.top },
    }
    link.setPointerCapture(event.pointerId)
  })

  desktop.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || !desktop.clientWidth) return
    if (!drag.point && Math.hypot(event.clientX - drag.from.x, event.clientY - drag.from.y) < 5) return
    const { link, grip } = drag
    const surface = desktop.getBoundingClientRect(), bounds = range(link)
    drag.point = {
      x: clamp((event.clientX - surface.left - desktop.clientLeft - grip.x) / Math.max(1, bounds.x)),
      y: clamp((event.clientY - surface.top - desktop.clientTop - grip.y) / Math.max(1, bounds.y)),
    }
    link.setAttribute('data-shortcut-dragging', '')
    place(link, drag.point)
  })
  desktop.addEventListener('pointerup', event => { if (drag?.id === event.pointerId) finishDrag(true) })
  desktop.addEventListener('pointercancel', event => { if (drag?.id === event.pointerId) finishDrag(false) })
  desktop.addEventListener('lostpointercapture', event => { if (drag?.id === event.pointerId) finishDrag(false) })
  desktop.addEventListener('dragstart', event => { if (mouse.matches && !touch && targetShortcut(event.target)) event.preventDefault() })
  desktop.addEventListener('auxclick', event => { if (mouse.matches && !touch && targetShortcut(event.target)) event.preventDefault() })
  desktop.addEventListener('click', event => {
    const link = targetShortcut(event.target)
    if (!link || !mouse.matches || touch || event.detail === 0) return
    event.preventDefault()
    if (link === skippedClick) { skippedClick = null; return }
    if (event.detail === 2 && precedingClick === link) {
      precedingClick = null
      location.hash = link.hash
    } else {
      precedingClick = event.detail === 1 ? link : null
      select(link)
    }
  })

  desktop.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return
    finishDrag(false)
    select(null)
  })
  new ResizeObserver(refresh).observe(desktop)
  mouse.addEventListener('change', () => { finishDrag(false); select(null); refresh() })
  window.addEventListener('storage', event => {
    if (event.key !== layoutKey && event.key !== null) return
    positions = readPositions(links)
    refresh()
  })

  const directions: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  }
  return {
    refresh,
    clearActivation() { finishDrag(false); precedingClick = skippedClick = null },
    focusNeighbor(link: HTMLAnchorElement, key: string) {
      if (!mouse.matches || !positions.size || !directions[key]) return false
      const [dx, dy] = directions[key]
      const from = link.getBoundingClientRect()
      let nearest: HTMLAnchorElement | null = null, score = Infinity
      for (const candidate of links) {
        if (candidate === link) continue
        const box = candidate.getBoundingClientRect()
        const x = box.left + box.width / 2 - from.left - from.width / 2
        const y = box.top + box.height / 2 - from.top - from.height / 2
        const forward = x * dx + y * dy
        const cost = forward + Math.abs(x * dy - y * dx) * 2
        if (forward > 1 && cost < score) { nearest = candidate; score = cost }
      }
      nearest?.focus()
      return true
    },
  }
}
