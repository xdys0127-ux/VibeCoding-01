import { makePaper, paperRandom } from './paper-stock'
import { createPaperCutMask, paperCutMargin } from './paper-cut-mask'
import { createPaperGroupCut, type MaskGrid, type PaperMask } from './paper-group-cut'
import { createPunchPlacement } from './paper-punch-placement'

type Region = { left: number; right: number; top: number; bottom: number; x: number; y: number }
type Punch = { cluster: number; angle: number; size: number; twist: number; kind: number; clearance: number }

function canvas() { return document.createElement('canvas') }
function size(c: HTMLCanvasElement, w: number, h: number) {
  if (c.width !== w) c.width = w
  if (c.height !== h) c.height = h
}

// The coarse components locate groups. The actual cut uses the full-resolution mask.
function regions(mask: MaskGrid, faces = false): Region[] {
  const w = Math.min(64, mask.width), h = Math.min(64, mask.height)
  const cells = new Uint8Array(w * h), queue = new Int32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const mx = Math.floor((x + .5) * mask.width / w), my = Math.floor((y + .5) * mask.height / h)
    cells[y * w + x] = Number(mask.data[my * mask.width + mx] > 148)
  }
  const found: Region[] = []
  const minArea = faces ? 4 : Math.max(5, w * h * .004)
  const minHeight = faces ? 1 : h * .07
  for (let i = 0; i < cells.length; i++) {
    if (!cells[i]) continue
    let end = 1, left = w, right = 0, top = h, bottom = 0, sumX = 0, sumY = 0
    queue[0] = i; cells[i] = 0
    const add = (p: number) => { if (cells[p]) { cells[p] = 0; queue[end++] = p } }
    for (let k = 0; k < end; k++) {
      const p = queue[k], x = p % w, y = Math.floor(p / w)
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      sumX += x + .5; sumY += y + .5
      if (x > 0) add(p - 1)
      if (x + 1 < w) add(p + 1)
      if (y > 0) add(p - w)
      if (y + 1 < h) add(p + w)
    }
    if (end >= minArea && bottom - top > minHeight) {
      found.push({ left: left / w, right: (right + 1) / w, top: top / h, bottom: (bottom + 1) / h, x: sumX / end / w, y: sumY / end / h })
    }
  }
  return found.sort((a, b) => a.x - b.x)
}

export function paperPunches(seed: number, requireShapes = false) {
  const random = paperRandom(seed ^ 0x5ea7a1)
  const draw = random()
  const mode = draw < .18 && !requireShapes ? 'none' : draw < .58 ? 'single' : 'mixed'
  const shapes: Punch[] = []
  if (mode === 'none') return { mode, shapes }
  const between = (min: number, max: number) => min + (max - min) * random()
  const count = 6 + Math.floor(random() * 6), single = Math.floor(random() * 6)
  const kinds = Array.from({ length: count }, (_, i) => i % 6)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[kinds[i], kinds[j]] = [kinds[j], kinds[i]]
  }
  const start = random() * 2 * Math.PI, direction = random() < .5 ? -1 : 1
  const mainCount = Math.min(5, Math.round(count * .4) + Math.floor(random() * 2))
  const secondCount = Math.ceil((count - mainCount) / 2)
  // Three unequal arcs leave open paper between a main accent, a shorter
  // answering cluster, and a few isolated marks. All choices belong to the sheet.
  const clusters = [
    { angle: start, count: mainCount, accent: between(.105, .145) },
    { angle: start + direction * between(1.2, 1.85), count: secondCount, accent: between(.068, .091) },
    { angle: start + direction * between(3.55, 4.45), count: count-mainCount-secondCount, accent: between(.043, .062) },
  ]
  for (const [cluster, arc] of clusters.entries()) {
    let angle = arc.angle
    const sweep = random() < .5 ? -1 : 1
    for (let i = 0; i < arc.count; i++) {
      let size = arc.accent, clearance = between(.012, .045)
      if (i > 0) {
        angle += sweep * between(.15, .43)
        size = i % 2 ? between(.014, .024) : between(.032, .055)
        clearance = i % 2 ? between(.075, .115) : between(0, .024)
      }
      shapes.push({ cluster, angle, size, clearance, twist: between(-.68, .68),
        kind: mode === 'single' ? single : kinds[shapes.length] })
    }
  }
  // Reserve enough space for large cuts before fitting their smaller companions.
  shapes.sort((a,b) => b.size - a.size)
  return { mode, shapes }
}

function die(kind: number) {
  const path = new Path2D()
  if (kind === 1) {
    path.moveTo(0, .91); path.bezierCurveTo(-.25, .56, -1.1, .05, -.95, -.53)
    path.bezierCurveTo(-.79, -1.14, -.24, -1, 0, -.6)
    path.bezierCurveTo(.35, -1.12, .96, -.95, .97, -.45); path.bezierCurveTo(.98, .02, .44, .55, 0, .91)
  } else if (kind === 2) {
    path.rect(-.76, -.76, 1.52, 1.52)
  } else if (kind === 3) {
    path.moveTo(-.09, -1); path.lineTo(.94, .72); path.lineTo(-.92, .79)
  } else {
    const tips = kind === 4 ? 4 : kind === 5 ? 8 : 5
    for (let i = 0; i < tips * 2; i++) {
      const theta = i * Math.PI / tips - Math.PI / 2
      const r = i % 2 ? (tips === 4 ? .24 : .42) : (tips === 8 && i % 4 ? .71 : 1)
      const x = Math.cos(theta) * r, y = Math.sin(theta) * r
      if (i === 0) path.moveTo(x, y); else path.lineTo(x, y)
    }
  }
  path.closePath()
  return path
}

export function createPaperPunchRenderer(surface: HTMLCanvasElement, seed: number) {
  const out = surface.getContext('2d', { alpha: false })!
  const snapshot = canvas(), body = canvas(), frame = canvas(), stencil = canvas(), cutout = canvas(), printed = canvas()
  const photo = frame.getContext('2d')!, maskCtx = stencil.getContext('2d')!, cut = cutout.getContext('2d')!
  const bodyCtx = body.getContext('2d')!
  const groupCut = createPaperGroupCut()
  const placement = createPunchPlacement()
  let overlap = false, customDie: Path2D | null = null
  const dies = [0, 1, 4, 2, 5, 3].map(die)
  // Sample each cutting die on the same rays. Interpolating their radii gives
  // one continuous outline, including the notch of the heart and tips of a star.
  const rays = Array.from({ length: 80 }, (_, i) => {
    const theta = (i / 80 - .25) * Math.PI * 2
    return { x: Math.cos(theta), y: Math.sin(theta) }
  })
  const radii = dies.map(path => rays.map(ray => {
    let low = 0, high = 1.5
    for (let k = 0; k < 9; k++) {
      const mid = (low + high) / 2
      if (maskCtx.isPointInPath(path, ray.x * mid, ray.y * mid)) low = mid
      else high = mid
    }
    return low
  }))
  function stampPath(index: number, phase: number) {
    const pos = index + phase
    const base = Math.floor(pos), a = ((base % dies.length) + dies.length) % dies.length, b = (a + 1) % dies.length
    const t = Math.max(0, Math.min(1, (pos - base - .40) * 5))
    if (t === 0 || t === 1) return dies[t === 0 ? a : b]
    const blend = t * t * (3 - 2 * t)
    const path = new Path2D()
    for (let i = 0; i < rays.length; i++) {
      const r = radii[a][i] * (1 - blend) + radii[b][i] * blend
      if (i === 0) path.moveTo(rays[i].x * r, rays[i].y * r)
      else path.lineTo(rays[i].x * r, rays[i].y * r)
    }
    path.closePath()
    return path
  }
  let bodyCut: ReturnType<typeof createPaperCutMask> | undefined, groups: Region[] = [], sourceReady = false
  let stock = makePaper(seed), punching = paperPunches(seed)
  let sideBySide = false, centerX = .5, centerY = .5
  let w = 0, h = 0, flipped = false, preview = false, panX = 0, panY = 0

  function printStock() {
    if (!w || !h) return
    size(printed, w, h)
    const scale = Math.max(w/stock.width,h/stock.height)
    const pw = stock.width*scale, ph = stock.height*scale
    printed.getContext('2d')!.drawImage(stock,(w-pw)/2,(h-ph)/2,pw,ph)
  }
  function setMask(mask?: PaperMask) {
    groups = mask ? regions(mask) : []
    if (!mask) { groupCut.clear(); bodyCtx.clearRect(0, 0, body.width, body.height); return }
    size(body, mask.width, mask.height)
    if (!bodyCut || bodyCut.width !== body.width || bodyCut.height !== body.height) bodyCut = createPaperCutMask(body.width, body.height)
    bodyCtx.putImageData(bodyCut.update(mask.data), 0, 0)
    groupCut.draw(bodyCtx, mask, groups, mask.faces ? regions(mask.faces, true) : [])
  }
  function draw() {
    if (!w || !h) return
    const cutEdges = overlap && punching.shapes.length && groups.length ? new Path2D() : null
    photo.drawImage(printed, 0, 0)
    maskCtx.clearRect(0, 0, w, h)
    if (sourceReady) {
      const sw = snapshot.width, sh = snapshot.height
      const zoom = preview ? 1 + .13 * Math.max(Math.abs(panX), Math.abs(panY)) : 1
      const scale = Math.max(w / sw, h / sh) * zoom
      const dw = sw * scale, dh = sh * scale
      const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
      function center(previous: number, start: 'left' | 'top', end: 'right' | 'bottom', span: number, margin: number) {
        if (span >= 1) return .5
        let next = previous * .9 + .05
        if (groups.length) {
          const lo = Math.max(0, Math.min(...groups.map(group => group[start])) - margin)
          const hi = Math.min(1, Math.max(...groups.map(group => group[end])) + margin)
          // Keep everyone in the crop when possible; balance the edges for a wider group.
          next = hi - lo > span ? (hi + lo) / 2 : clamp(next, hi - span/2, lo + span/2)
        }
        return clamp(next, span/2, 1 - span/2)
      }
      const allowance = paperCutMargin(sw, sh)
      centerX = center(centerX, 'left', 'right', w / dw, allowance / sw)
      centerY = center(centerY, 'top', 'bottom', h / dh, allowance / sh)
      const dx = clamp(w/2 - centerX * dw + (preview ? panX * (dw - w) * .10 : 0), w - dw, 0)
      const dy = clamp(h/2 - centerY * dh + (preview ? panY * (dh - h) * .10 : 0), h - dh, 0)
      for (const [ctx, image] of [[photo, snapshot], [maskCtx, body]] as const) {
        ctx.save()
        if (flipped) { ctx.translate(w, 0); ctx.scale(-1, 1) }
        ctx.drawImage(image, dx, dy, dw, dh)
        ctx.restore()
      }
      maskCtx.fillStyle = '#000'
      if (punching.shapes.length && groups.length) placement.measure(stencil)
      const clusterOwners = Math.min(groups.length, 3)
      const short = Math.min(w,h), footprint = customDie ? 1 : 1.2
      for (const [index, group] of groups.entries()) {
        const gx = flipped ? 1 - group.x : group.x
        const x = flipped ? w - (dx + group.x * dw) : dx + group.x * dw
        const y = dy + group.y * dh
        const halfW = (group.right - group.left) * dw / 2, halfH = (group.bottom - group.top) * dh / 2
        const lean = (group.x - (group.left + group.right) / 2) * (flipped ? -1 : 1)
        const pose = preview ? panX * 1.8 + panY * .9
          : (x / w - .5) * 3.8 + (y / h - .5) * 1.9 + lean * 2.6 + (halfH / h - .4) * .8
        for (let i = 0; i < punching.shapes.length; i++) {
          const punch = punching.shapes[i]
          if (punch.cluster % clusterOwners !== index % clusterOwners) continue
          const theta = punch.angle + (gx - .5) * .32 + lean * 1.9
          const clearance = short * punch.clearance
          const beat = 1 + .08 * Math.sin(pose*2 + punch.angle)
          const radius = footprint * short * punch.size * (.66 + Math.min(.5, halfH / h)) * beat
          const offset = overlap ? 0 : radius + clearance
          const targetX = x + Math.cos(theta) * (halfW + offset), targetY = y + Math.sin(theta) * (halfH + offset)
          const minRadius = punch.size >= .068 ? radius * .52 : radius
          const stamp = placement.place(targetX, targetY, radius, overlap, clearance, minRadius)
          if (!stamp) continue
          maskCtx.save(); maskCtx.translate(stamp.x, stamp.y)
          // Exchange photo and paper across the entire die when it crosses a silhouette.
          if (overlap) maskCtx.globalCompositeOperation = 'xor'
          maskCtx.rotate(punch.twist + (gx - .5) * 1.3 + lean * 2)
          maskCtx.scale(stamp.radius / footprint, stamp.radius / footprint)
          const path = customDie ?? stampPath(punch.kind, punching.mode === 'mixed' && i % 3 !== 1 ? pose : 0)
          maskCtx.fill(path, 'evenodd')
          cutEdges?.addPath(path, maskCtx.getTransform())
          maskCtx.restore()
        }
      }
    }
    // The same photo, paper and stencil are used for both halves of the print.
    out.drawImage(printed, 0, 0)
    const secondX = sideBySide ? w : 0, secondY = sideBySide ? 0 : h
    out.drawImage(frame, secondX, secondY)
    function overlay(ink: HTMLCanvasElement, x: number, y: number) {
      cut.globalCompositeOperation = 'copy'; cut.drawImage(stencil, 0, 0)
      cut.globalCompositeOperation = 'source-in'; cut.drawImage(ink, 0, 0, w, h)
      out.drawImage(cutout, x, y)
    }
    overlay(frame, 0, 0); overlay(printed, secondX, secondY)
    if (cutEdges) {
      // A fine cut line keeps the whole shape legible where similar tones meet.
      out.save()
      out.strokeStyle = '#4c392c99'; out.lineWidth = Math.max(.85, Math.min(w, h) * .002)
      out.lineJoin = 'round'; out.stroke(cutEdges)
      out.translate(secondX, secondY); out.stroke(cutEdges)
      out.restore()
    }
  }

  return {
    resize(width: number, height: number, horizontal: boolean) {
      if (w === width && h === height && horizontal === sideBySide) return
      w = width; h = height; sideBySide = horizontal
      size(surface, horizontal ? w*2 : w, horizontal ? h : h*2)
      for (const c of [frame, stencil, cutout]) size(c, w, h)
      printStock(); draw()
    },
    capture(image: CanvasImageSource, width: number, height: number, mask?: PaperMask, mirror = false, isPreview = false) {
      size(snapshot, width, height); snapshot.getContext('2d')!.drawImage(image, 0, 0, width, height)
      flipped = mirror; preview = isPreview; sourceReady = true
      setMask(mask); draw()
    },
    clear() { sourceReady = false; centerX = centerY = .5; setMask(); draw() },
    move(x: number, y: number) { panX = x; panY = y; if (preview) draw() },
    setPunchStyle(crossEdge: boolean, shape: Path2D | null, explicit = true) {
      overlap = crossEdge; customDie = shape
      punching = paperPunches(seed, explicit || !!shape); draw()
    },
    reset(next: number) {
      seed = next; stock = makePaper(seed); punching = paperPunches(seed, !!customDie); printStock(); draw()
    },
  }
}
