import { decorateScarf, scarfFringe, type ScarfDecoration } from './scarf-decoration'
import { isScarfWidthRow, scarfMeasurements, scarfStyle, scarfYarnGauge } from './scarf-model'
import { paintScarfTexture } from './scarf-knit-texture'
import type { ScarfStyle, ScarfHand, ScarfNeck, ScarfRow } from './scarf-model'

type Scene = {
  rows: ScarfRow[]; colors: string[]; pattern: number; wood: string; hands: ScarfHand[]
  activity: number; stitchTime: number; time: number; live: boolean; finished: boolean
  decoration?: ScarfDecoration; style?: ScarfStyle; neck: ScarfNeck | null; size: number; offset: number
  weight?: number; direction?: 'length' | 'width'
}

/** Procedural yarn and wood: no raster downloads or extra third-party assets. */
export function createScarfRenderer(canvas: HTMLCanvasElement, preview?: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!
  const fabric = document.createElement('canvas')
  let width = 1, height = 1, ratio = 1, cache = '', previewKey = ''
  function texture(scene: Scene) {
    const key = `${scene.rows.length}|${scene.rows[0]?.colors.join()}|${JSON.stringify(scene.rows.at(-1))}|${scene.colors.join()}|${scene.pattern}|${scene.rows.length ? '' : scene.weight}|${JSON.stringify(scene.decoration)}`
    if (key === cache) return
    cache = key
    const rows = scene.rows.length ? scene.rows : Array.from({ length: 1 }, () => ({ colors: scene.colors, pattern: scene.pattern, weight: scene.weight ?? 1 }))
    paintScarfTexture(fabric, rows)
    if (scene.decoration) decorateScarf(fabric, scene.decoration, rows)
  }

  function cloth(x: number, y: number, w: number, h: number, radius = 10, skipCm = 0, physicalWidth = 12, hiddenWidth = 0) {
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip()
    const sourceScale = fabric.width / physicalWidth, sourceX = hiddenWidth * sourceScale / 2, sourceWidth = fabric.width - sourceX * 2
    const sourceY = Math.min(fabric.height - .001, skipCm * sourceScale), sourceHeight = fabric.height - sourceY
    ctx.drawImage(fabric, sourceX, sourceY, sourceWidth, sourceHeight, x, y, w, sourceHeight * w / sourceWidth)
    const shade = ctx.createLinearGradient(x, 0, x + w, 0)
    shade.addColorStop(0, '#00000030'); shade.addColorStop(.13, '#ffffff15'); shade.addColorStop(.45, '#ffffff08'); shade.addColorStop(.9, '#00000018'); shade.addColorStop(1, '#00000035')
    ctx.fillStyle = shade; ctx.fillRect(x, y, w, h); ctx.restore()
  }
  function needle(ax: number, ay: number, bx: number, by: number, wood: string, thickness: number) {
    const length = Math.hypot(bx - ax, by - ay)
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(Math.atan2(by - ay, bx - ax))
    ctx.shadowColor = '#29201940'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4
    ctx.beginPath(); ctx.moveTo(-10, -thickness / 2); ctx.lineTo(length - 27, -thickness / 2); ctx.quadraticCurveTo(length - 5, -2, length, 0); ctx.quadraticCurveTo(length - 5, 2, length - 27, thickness / 2); ctx.lineTo(-10, thickness / 2); ctx.closePath()
    const gradient = ctx.createLinearGradient(0, -thickness / 2, 0, thickness / 2)
    gradient.addColorStop(0, wood); gradient.addColorStop(.3, '#ead2a4'); gradient.addColorStop(.52, wood); gradient.addColorStop(1, '#634d3b')
    ctx.fillStyle = gradient; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip()
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(-10, -thickness / 2 + i * thickness / 4)
      ctx.bezierCurveTo(length * .2, i - 2, length * .7, i * 2 - 3, length, i - 1)
      ctx.strokeStyle = i % 2 ? '#50321d50' : '#fff2ce60'; ctx.lineWidth = .6; ctx.stroke()
    }
    ctx.restore()
    ctx.beginPath(); ctx.arc(ax - Math.cos(Math.atan2(by - ay, bx - ax)) * 10, ay - Math.sin(Math.atan2(by - ay, bx - ax)) * 10, thickness * .78, 0, Math.PI * 2); ctx.fillStyle = wood; ctx.fill()
  }
  function knitting(scene: Scene) {
    const mobile = width < 650, pair = scene.hands.filter(h => h.grip).sort((a, b) => a.center.x - b.center.x)
    const centerX = width / 2
    const measure = scarfMeasurements(scene.rows)
    const last = scene.rows.at(-1), elapsed = scene.time - scene.stitchTime
    const growing = !!last && elapsed >= 0 && elapsed < 280
    const progress = growing ? 1 - (1 - elapsed / 280) ** 3 : 1
    const weight = growing ? last.weight ?? 1 : scene.weight ?? last?.weight ?? 1
    const direction = growing ? isScarfWidthRow(last) ? 'width' : 'length' : scene.direction ?? 'length'
    const gauge = scarfYarnGauge(weight)
    const missingCm = growing && !isScarfWidthRow(last) ? gauge.rowLength * (1 - progress) : 0
    const missingWidth = growing && isScarfWidthRow(last) ? gauge.widthGain * (1 - progress) : 0
    const pixelsPerCm = Math.min(Math.min(mobile ? 128 : 184, width * .26) / 12, width * .72 / measure.width)
    const fabricWidth = (measure.width - missingWidth) * pixelsPerCm
    const centerY = height * .49
    const x = pair.length === 2 ? Math.max(fabricWidth / 2 + 16, Math.min(width - fabricWidth / 2 - 16, (pair[0]!.center.x + pair[1]!.center.x) * width / 2)) : centerX
    const y = pair.length === 2 ? Math.max(Math.min(180, height * .4), Math.min(height * .65, (pair[0]!.center.y + pair[1]!.center.y) * height / 2 - 40)) : centerY
    const pulse = Math.max(0, 1 - (scene.time - scene.stitchTime) / 650)
    const phase = scene.live ? (pulse ? pulse * Math.sin((scene.time - scene.stitchTime) * (.012 + scene.pattern * .003)) * (10 + scene.pattern * 3) : 0) + scene.activity * 6 : Math.sin(scene.time * .0012) * 3
    const available = Math.max(25, height - y - 92)
    const rawLength = Math.max(0, measure.length - missingCm) * pixelsPerCm
    const length = Math.min(available, rawLength)
    // Loose working yarn runs from the piece towards the tray.
    ctx.save(); ctx.strokeStyle = scene.colors[0]!; ctx.lineWidth = gauge.thread; ctx.globalAlpha = .85
    ctx.beginPath(); ctx.moveTo(x + fabricWidth / 2, y + 8); ctx.bezierCurveTo(x + 160, y + 70, x + 150, height - 170, x + 30, height - 140); ctx.stroke(); ctx.restore()
    ctx.save(); ctx.translate(x, y); ctx.rotate(phase * .002)
    ctx.shadowColor = '#47372a30'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 14
    if (length > 0) {
      cloth(-fabricWidth / 2, 0, fabricWidth, length, Math.min(7, length / 2), missingCm, measure.width, missingWidth)
      // The fresh band visibly feeds down from the needles, even when the
      // scarf's older end is already below the screen.
      if (pulse > 0 && direction === 'length') {
        const edge = Math.min(length, gauge.rowLength * progress * pixelsPerCm)
        ctx.strokeStyle = `rgba(255,245,215,${pulse * .9})`; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(-fabricWidth / 2, edge); ctx.lineTo(fabricWidth / 2, edge); ctx.stroke()
      }
      if (pulse > 0 && direction === 'width') {
        ctx.strokeStyle = `rgba(255,240,197,${pulse})`; ctx.lineWidth = 3
        for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * fabricWidth / 2, 0); ctx.lineTo(side * fabricWidth / 2, length); ctx.stroke() }
      }
    }
    ctx.shadowColor = 'transparent'
    if (rawLength <= available && scene.decoration) scarfFringe(ctx, -fabricWidth / 2, length, fabricWidth, scene.decoration.fringe * pixelsPerCm, scene.rows[0]?.colors[0] ?? scene.colors[0]!)
    ctx.restore()
    const span = Math.min(fabricWidth * 1.14, width * .45), thickness = gauge.needle * (mobile ? .75 : 1)
    const packing = direction === 'width' ? -Math.abs(phase) * 1.4 : 0
    const left = pair[0]?.center, right = pair[1]?.center
    needle(left ? left.x * width : x - span, left ? left.y * height : y + 110 + phase, x + fabricWidth * .65 - packing, y - 52 - (direction === 'length' ? phase * 1.7 : phase * .35), scene.wood, thickness)
    // Cast-on loops sit between the crossed wooden needles.
    const columns = gauge.columns + measure.widthRows * 2
    for (let i = 0; i < columns; i++) {
      const t = (i + .5) / columns, cell = fabricWidth / columns
      ctx.beginPath(); ctx.ellipse(x - fabricWidth / 2 + t * fabricWidth, y + 8 - t * 29, cell * .34, cell * .55, -.35, 0, Math.PI * 2)
      ctx.strokeStyle = scene.colors[i % scene.colors.length]!; ctx.lineWidth = gauge.thread * (mobile ? .8 : 1); ctx.stroke()
    }
    needle(right ? right.x * width : x + span, right ? right.y * height : y + 105 - phase, x - fabricWidth * .65 + packing, y - 66 + (direction === 'length' ? phase * 1.7 : phase * .35), scene.wood, thickness)
    ctx.save(); ctx.textAlign = 'center'; ctx.font = `${mobile ? 10 : 13}px sans-serif`
    const message = mobile
      ? pulse > 0 ? direction === 'width' ? `폭 +${gauge.widthGain}cm ↔` : `길이 +${gauge.rowLength}cm ↓` : `${gauge.label} · ${direction === 'width' ? '폭' : '길이'}`
      : pulse > 0 ? direction === 'width' ? `폭 +${gauge.widthGain}cm · 양옆으로 코 늘리는 중` : `길이 +${gauge.rowLength}cm · 한 단 내려가는 중` : `${gauge.label} · ${direction === 'width' ? '폭 넓히기' : '길이 늘리기'}`
    const labelWidth = ctx.measureText(message).width + 24
    const labelX = mobile ? 12 + labelWidth / 2 : x
    ctx.fillStyle = '#fff9efe8'; ctx.beginPath(); ctx.roundRect(labelX - labelWidth / 2, y - 106, labelWidth, 27, 13); ctx.fill()
    ctx.fillStyle = '#80523e'; ctx.fillText(message, labelX, y - 88)
    if (rawLength > available) {
      const noteX = Math.min(width - 104, x + fabricWidth / 2 + 10), noteY = y + Math.min(length * .55, 140)
      ctx.fillStyle = '#fff9efe8'; ctx.beginPath(); ctx.roundRect(noteX, noteY, 94, 42, 9); ctx.fill()
      ctx.textAlign = 'left'; ctx.font = '11px sans-serif'; ctx.fillStyle = '#80523e'
      ctx.fillText(`↓ 전체 ${measure.length}cm`, noteX + 8, noteY + 16)
      ctx.font = '10px sans-serif'; ctx.fillText('아래로 이어져요', noteX + 8, noteY + 32)
    }
    ctx.restore()
  }
  function wearing(scene: Scene) {
    const neck = scene.neck ?? { x: width / 2, y: height * .4, width: Math.min(180, width * .42), angle: 0 }
    const w = neck.width * scene.size, measure = scarfMeasurements(scene.rows), style = scarfStyle(scene.rows, scene.style)
    if (!measure.length) return
    const bulk = Math.min(2.4, measure.loft), pixelsPerCm = w * (.16 + bulk * .075) * 1.12 / 12
    const textileWidth = measure.width * pixelsPerCm, band = textileWidth / 1.12
    const head = (neck.headHeight ?? neck.width * 1.2) * scene.size
    ctx.save(); ctx.translate(neck.x, neck.y + scene.offset * w - w * .055); ctx.rotate(neck.angle)
    ctx.shadowColor = '#241a1738'; ctx.shadowBlur = w * .035; ctx.shadowOffsetY = w * .025
    function surface(path: Path2D, x: number, y: number, pw: number, ph: number, direction = 0, sourceCm = 0, originX = x, sway = 0) {
      ctx.save(); ctx.fillStyle = scene.rows.at(-1)!.colors[0]!; ctx.fill(path, 'evenodd'); ctx.shadowColor = 'transparent'; ctx.clip(path, 'evenodd')
      // Crop a uniformly scaled textile into each fold. Never resize an entire
      // scarf into a tail's bounding box: that flattens hearts, faces and stitches.
      const yarn = ctx.createPattern(fabric, 'repeat')!
      const transform = new DOMMatrix().translate(originX, y - sourceCm * pixelsPerCm)
      if (direction) transform.rotateSelf(90)
      const scale = textileWidth / fabric.width
      ctx.fillStyle = yarn
      if (sway) {
        // Follow a hanging end's gentle curve without clipping the centre motif
        // at its side. Each strip keeps the same X/Y scale, only its origin moves.
        for (let dy = 0; dy < ph; dy += 2) {
          const t = Math.min(1, dy / ph), drift = sway * t * t * (3 - 2 * t)
          yarn.setTransform(transform.translate(drift, 0).scale(scale))
          ctx.fillRect(x, y + dy, pw, Math.min(2, ph - dy))
        }
      } else { yarn.setTransform(transform.scale(scale)); ctx.fillRect(x, y, pw, ph) }
      const shade = ctx.createLinearGradient(x, y, x + (direction ? 0 : pw), y + (direction ? ph : 0))
      shade.addColorStop(0, '#17130f55'); shade.addColorStop(.18, '#ffffff12'); shade.addColorStop(.48, '#ffffff08'); shade.addColorStop(.82, '#21181218'); shade.addColorStop(1, '#17130f55')
      ctx.fillStyle = shade; ctx.fillRect(x, y, pw, ph)
      ctx.strokeStyle = '#18201630'; ctx.lineWidth = w * .018; ctx.stroke(path)
      ctx.strokeStyle = '#e4eddb22'; ctx.lineWidth = w * .005; ctx.stroke(path); ctx.restore()
    }
    function tail(x: number, y: number, length: number, side: number, sourceCm: number) {
      if (length <= 0) return
      const tw = band * 1.12, sway = Math.min(w * .12, length * .06) * side
      const path = new Path2D(); path.moveTo(x - tw / 2, y)
      path.bezierCurveTo(x - tw * .6, y + length * .35, x + sway - tw * .35, y + length * .7, x + sway - tw * .48, y + length)
      path.quadraticCurveTo(x + sway, y + length + tw * .08, x + sway + tw * .48, y + length)
      path.bezierCurveTo(x + sway + tw * .6, y + length * .65, x + tw * .4, y + length * .3, x + tw / 2, y); path.closePath()
      surface(path, x - tw * .75 + Math.min(0, sway), y, tw * 1.5 + Math.abs(sway), length + tw * .08, 0, sourceCm, x - tw / 2, sway)
      if (scene.decoration) scarfFringe(ctx, x + sway - tw * .48, y + length, tw * .96, scene.decoration.fringe * pixelsPerCm, scene.rows[0]!.colors[0]!)
    }
    // Allocate length to folds/head coverage first. Extra length makes the ends longer.
    const reserve = style === 'hood' ? 125 : style === 'loop' ? 80 : 48
    const hangingCm = Math.max(0, measure.length - reserve), hanging = hangingCm * pixelsPerCm
    if (style !== 'neck') {
      const leftShare = style === 'loop' ? .68 : .52
      tail(-w * .24, band * .5, hanging * leftShare, -1, 0)
      tail(w * .24, band * .45, hanging * (1 - leftShare), 1, measure.length - hangingCm * (1 - leftShare))
    }
    if (style === 'hood') {
      // Front-facing hood with a fully transparent face opening, never a neck-back ring.
      const hood = new Path2D()
      hood.moveTo(-w * .66, band * .5)
      hood.bezierCurveTo(-w * .8, -head * .3, -w * .74, -head * .95, -w * .35, -head * 1.08)
      hood.bezierCurveTo(-w * .12, -head * 1.23, w * .3, -head * 1.18, w * .52, -head * .92)
      hood.bezierCurveTo(w * .77, -head * .6, w * .73, -head * .12, w * .62, band * .5); hood.closePath()
      hood.moveTo(-w * .4, band * .25)
      hood.bezierCurveTo(-w * .49, -head * .25, -w * .5, -head * .8, -w * .25, -head * .92)
      hood.bezierCurveTo(0, -head * 1.04, w * .27, -head * .95, w * .36, -head * .77)
      hood.bezierCurveTo(w * .49, -head * .5, w * .46, -head * .1, w * .38, band * .25); hood.closePath()
      surface(hood, -w * .8, -head * 1.23, w * 1.6, head * 1.23 + band * .5)
    }
    const span = Math.min(1, measure.length / 28) * w * .58
    const layers = style === 'neck' ? Math.max(1, Math.ceil(measure.length / 40)) : style === 'loop' || style === 'hood' ? 2 : 1
    const depth = Math.min(band, measure.length * w / 48)
    for (let i = 0; i < layers; i++) {
      const y = i * depth * .28 - (layers > 1 ? depth * .25 : 0), tilt = i % 2 ? w * .04 : -w * .025
      const wrap = new Path2D(); wrap.moveTo(-span, y)
      wrap.bezierCurveTo(-span * .35, y + depth * .22 + tilt, span * .4, y + depth * .3 - tilt, span, y - depth * .08)
      wrap.quadraticCurveTo(span * 1.07, y + depth * .6, span * .82, y + depth * .8)
      wrap.bezierCurveTo(span * .3, y + depth * 1.15, -span * .4, y + depth, -span * .93, y + depth * .65)
      wrap.quadraticCurveTo(-span * 1.07, y + depth * .3, -span, y); wrap.closePath()
      surface(wrap, -span * 1.07, y - depth * .1, span * 2.14, depth * 1.3, 1)
    }
    ctx.restore()
  }

  function overview(scene: Scene) {
    if (!preview) return
    const key = cache + preview.dataset.detail
    if (key === previewKey) return
    previewKey = key
    const g = preview.getContext('2d')!, pw = preview.width
    const fullLength = scarfMeasurements(scene.rows).length + (scene.decoration?.fringe ?? 0)
    preview.height = preview.dataset.detail === 'true' ? Math.min(8192, Math.max(280, Math.ceil(fullLength * 15 + 36))) : 280
    const ph = preview.height
    g.clearRect(0, 0, pw, ph)
    const { length, width: scarfWidth } = scarfMeasurements(scene.rows)
    if (!length) { g.fillStyle = '#947d67'; g.font = '20px sans-serif'; g.textAlign = 'center'; g.fillText('한 단을 뜨면 여기에 보여요', pw / 2, ph / 2); return }
    const fringe = scene.decoration?.fringe ?? 0
    const scale = Math.min((pw - 50) / scarfWidth, (ph - 36) / Math.max(1, length + fringe))
    const fw = scarfWidth * scale, fh = length * scale, x = (pw - fw) / 2
    g.drawImage(fabric, x, 14, fw, fh)
    scarfFringe(g, x, 14 + fh, fw, fringe * scale, scene.rows[0]!.colors[0]!)
  }
  return {
    resize(w: number, h: number) { width = w; height = h; ratio = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio) },
    render(scene: Scene) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.clearRect(0, 0, width, height); texture(scene); overview(scene)
      if (scene.finished) wearing(scene); else knitting(scene)
    },
    invalidate() { cache = ''; previewKey = '' },
  }
}
