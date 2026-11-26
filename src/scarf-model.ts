import { type WaterFrame, type WaterPoint } from './water-touch-tracking.ts'

export type ScarfRow = { colors: string[]; pattern: number; weight?: number; kind?: 'length' | 'width' | 'thickness' }
// Read older projects without discarding their recorded colours and patterns.
export const isScarfWidthRow = (row: ScarfRow) => row.kind === 'width' || row.kind === 'thickness'
export type ScarfHand = { center: WaterPoint; pointer: WaterPoint | null; grip: boolean }
export type ScarfFace = { chin: WaterPoint; left: WaterPoint; right: WaterPoint; forehead: WaterPoint }
export type ScarfNeck = { x: number; y: number; width: number; angle: number; headHeight?: number }
export const SCARF_YARNS = [
  { name: '로즈', color: '#bb6170' }, { name: '살구', color: '#d78d65' },
  { name: '버터', color: '#d6b85f' }, { name: '크림', color: '#e4dcc8' },
  { name: '세이지', color: '#809483' }, { name: '호수', color: '#668fa9' },
  { name: '라일락', color: '#a18bb3' }, { name: '자두', color: '#70455f' },
]
export const SCARF_WOODS = ['#ba8656', '#9c6447', '#c39b72', '#856d61', '#b98479', '#829481']

export function scarfYarnGauge(weight = 1) {
  const fine = weight < .8, chunky = weight > 1.3
  const columns = fine ? 24 : chunky ? 10 : 16
  return { columns, widthGain: 24 / columns, thread: fine ? 1.8 : chunky ? 5.5 : 3,
    needle: fine ? 6 : chunky ? 13 : 9, label: fine ? '가는 실' : chunky ? '굵은 실' : '보통 실', rowLength: 2 * weight }
}

/** Width additions never redistribute the existing length bands. */
export function scarfFabricBands(rows: ScarfRow[]) {
  let start = 0
  return rows.filter(row => !isScarfWidthRow(row)).toReversed().map(row => {
    const length = 2 * (row.weight ?? 1), band = { row, start, length }
    start += length
    return band
  })
}

export function scarfWidthPanels(rows: ScarfRow[]) {
  let edge = 6
  return rows.filter(isScarfWidthRow).flatMap(row => {
    const width = scarfYarnGauge(row.weight).widthGain / 2
    const panels = [{ row, x: -edge - width, width }, { row, x: edge, width }]
    edge += width
    return panels
  })
}
const valid = (p: WaterPoint) => p && Number.isFinite(p.x) && Number.isFinite(p.y)

export type ScarfFrame = WaterFrame & { zoom?: number; viewHeight?: number; offsetX?: number; offsetY?: number }
/** Match centred contain-fit video, mirrored and zoomed around its centre. */
export function scarfVideoPoint(point: WaterPoint, frame: ScarfFrame): WaterPoint {
  const scale = Math.min(frame.width / frame.videoWidth, (frame.viewHeight ?? frame.height) / frame.videoHeight) * (frame.zoom ?? 1)
  return {
    x: .5 + (((frame.mirror ? 1 - point.x : point.x) - .5) * frame.videoWidth * scale + (frame.offsetX ?? 0)) / frame.width,
    y: ((frame.viewHeight ?? frame.height) / 2 + (point.y - .5) * frame.videoHeight * scale + (frame.offsetY ?? 0)) / frame.height,
  }
}

/** One transform for the camera rectangle, tracked neck and saved photograph.
 * Pose tracking stays in the unscaled frame so moving the video cannot feed back
 * into the next detected position or accidentally count as a knitting stroke. */
export function scarfCameraLayout(frame: ScarfFrame, options: {
  zoom: number; size?: number; neck?: ScarfNeck | null; target?: WaterPoint | null; offset?: number
}) {
  const zoom = options.zoom * (options.size ?? 1), center = { x: frame.width / 2, y: frame.height / 2 }
  const anchor = options.neck ?? center, target = options.target ?? anchor
  const offsetX = target.x - (center.x + (anchor.x - center.x) * zoom)
  const offsetY = target.y - (center.y + (anchor.y - center.y) * zoom) + (options.offset ?? 0) * (options.neck?.width ?? 0) * zoom
  const scale = Math.min(frame.width / frame.videoWidth, frame.height / frame.videoHeight) * zoom
  const width = frame.videoWidth * scale, height = frame.videoHeight * scale
  const neck = options.neck ? {
    ...options.neck, x: target.x, y: target.y + (options.offset ?? 0) * options.neck.width * zoom,
    width: options.neck.width * zoom,
    headHeight: options.neck.headHeight === undefined ? undefined : options.neck.headHeight * zoom,
  } : null
  return { x: (frame.width - width) / 2 + offsetX, y: (frame.height - height) / 2 + offsetY, width, height, zoom, offsetX, offsetY, neck }
}

/** Finger geometry is rotation-independent and measured in source-video pixels. */
export function scarfHand(points: WaterPoint[], frame: ScarfFrame): ScarfHand | null {
  if (points.length < 21 || !points.every(valid)) return null
  const distance = (a: WaterPoint, b: WaterPoint) => Math.hypot((a.x - b.x) * frame.videoWidth, (a.y - b.y) * frame.videoHeight)
  const wrist = points[0]!, scale = distance(wrist, points[9]!)
  if (scale < 8) return null
  const extended = [8, 12, 16, 20].map(tip => distance(points[tip]!, wrist) > distance(points[tip - 2]!, wrist) * 1.15 && distance(points[tip]!, points[tip - 3]!) > scale * .55)
  const folded = [8, 12, 16, 20].map((tip, i) => !extended[i] && (distance(points[tip]!, wrist) < distance(points[tip - 2]!, wrist) || distance(points[tip]!, points[tip - 3]!) < scale * .85))
  const point = extended[0] && folded.slice(1).every(Boolean)
  const pinch = distance(points[4]!, points[8]!) < scale * .6
  const grip = !point && (folded.filter(Boolean).length >= 2 || (pinch && folded.slice(1).filter(Boolean).length >= 2))
  const center = scarfVideoPoint({ x: (wrist.x + points[5]!.x + points[9]!.x + points[17]!.x) / 4, y: (wrist.y + points[9]!.y) / 2 }, frame)
  return { center, grip, pointer: point ? { x: frame.mirror ? 1 - points[8]!.x : points[8]!.x, y: points[8]!.y } : null }
}

/** A small movement of either relaxed fist is enough; stationary hands never grow fabric. */
export function createScarfMotion() {
  let last: WaterPoint[] = [], travel = 0, seen = -Infinity, stitched = -Infinity
  function reset() { last = []; travel = 0; seen = -Infinity }
  return { reset, update(hands: ScarfHand[], now: number) {
    const points = hands.filter(h => h.grip).map(h => h.center).sort((a, b) => a.x - b.x)
    if (!points.length) { reset(); return { stitch: false, activity: 0 } }
    if (points.length !== last.length || now - seen > 450) { last = points; seen = now; travel = 0; return { stitch: false, activity: 0 } }
    const movement = Math.max(...points.map((p, i) => Math.hypot(p.x - last[i]!.x, p.y - last[i]!.y)))
    last = points; seen = now
    if (movement > .2) { travel = 0; return { stitch: false, activity: 0 } }
    // Ignore subpixel noise; permit any direction, without a synchronized reversal.
    if (movement > .004) travel += movement
    const activity = Math.min(1, travel / .018)
    if (travel >= .018 && now - stitched >= 180) { travel = 0; stitched = now; return { stitch: true, activity: 1 } }
    return { stitch: false, activity }
  } }
}

export function scarfMeasurements(rows: ScarfRow[]) {
  let length = 0, width = 12, widthRows = 0, weightSum = 0, lengthRows = 0
  for (const row of rows) {
    const weight = row.weight ?? 1
    if (isScarfWidthRow(row)) { widthRows++; width += scarfYarnGauge(weight).widthGain }
    else { length += 2 * weight; weightSum += weight; lengthRows++ }
  }
  return { length: Math.round(length * 10) / 10, width: Math.round(width * 10) / 10, widthRows, loft: lengthRows ? weightSum / lengthRows : 1 }
}

/** Yarn sets stitch size; a wider fabric has room for more motif detail. */
export function scarfMotifGauge(rows: ScarfRow[]) {
  const { loft, width } = scarfMeasurements(rows), detail = loft / Math.sqrt(width / 12)
  const step = detail < .8 ? 2 : detail < 1.25 ? 3 : detail < 1.8 ? 4 : detail < 2.6 ? 6 : 8
  return { step, columns: 96 / step, label: step <= 2 ? '가는 코 · 섬세한 무늬' : step <= 3 ? '보통 코 · 선명한 무늬' : step <= 4 ? '도톰한 코 · 간결한 무늬' : '굵은 코 · 단순한 무늬' }
}

export type ScarfStyle = 'auto' | 'neck' | 'drape' | 'loop' | 'hood'
export function scarfStyleOptions(rows: ScarfRow[]) {
  const { length, width, loft } = scarfMeasurements(rows)
  const hood = length >= 170 && (width >= 24 || loft >= 1.5)
  const available: ScarfStyle[] = length <= 100 ? ['neck'] : hood ? ['loop', 'drape', 'hood'] : ['loop', 'drape']
  return { available, hood, recommended: (length <= 100 ? 'neck' : hood ? 'hood' : width >= 18 || loft >= 1.5 ? 'loop' : 'drape') as ScarfStyle }
}
export function scarfStyle(rows: ScarfRow[], requested: ScarfStyle = 'auto') {
  const options = scarfStyleOptions(rows)
  return options.available.includes(requested) ? requested : options.recommended
}

/** Total visible length is conserved between the front drape and both ends. */
export function scarfWearDimensions(rows: ScarfRow[], neckWidth: number) {
  const measure = scarfMeasurements(rows), total = measure.length * neckWidth / 24
  const front = Math.min(neckWidth, total), remaining = Math.max(0, total - front)
  return { total, front, left: remaining * .55, right: remaining * .45, depth: Math.min(neckWidth * .75, neckWidth * .16 * measure.loft * measure.width / 12, total * .5) }
}

export function scarfNeck(face: ScarfFace | null, frame: ScarfFrame): ScarfNeck | null {
  if (!face || !Object.values(face).every(valid)) return null
  const map = (p: WaterPoint) => { const q = scarfVideoPoint(p, frame); return { x: q.x * frame.width, y: q.y * frame.height } }
  const chin = map(face.chin), forehead = map(face.forehead)
  const cheeks = [map(face.left), map(face.right)].sort((a, b) => a.x - b.x)
  const width = Math.hypot(cheeks[1]!.x - cheeks[0]!.x, cheeks[1]!.y - cheeks[0]!.y)
  if (width < 18 || width > frame.width * 1.8) return null
  const dx = chin.x - forehead.x, dy = chin.y - forehead.y, height = Math.max(1, Math.hypot(dx, dy))
  return { x: chin.x + dx / height * width * .16, y: chin.y + dy / height * width * .16, width: width * 1.3, headHeight: height + width * .28, angle: Math.max(-.7, Math.min(.7, Math.atan2(cheeks[1]!.y - cheeks[0]!.y, cheeks[1]!.x - cheeks[0]!.x))) }
}

export function createScarfProject() {
  const rows: ScarfRow[] = []
  let finished = false
  return {
    rows,
    get finished() { return finished },
    // Length is an illustrative scale, never a physical measurement.
    get length() { return scarfMeasurements(rows).length },
    stitch(colors: string[], pattern: number, weight = 1, kind: 'length' | 'width' | 'thickness' = 'length') {
      if (kind === 'thickness') kind = 'width'
      if (finished || !colors.length || (kind === 'width' && !rows.some(r => !isScarfWidthRow(r)))) return false
      rows.push({ weight: Math.max(.5, Math.min(2, weight)), kind, colors: [...colors], pattern: Math.max(0, Math.min(5, Math.floor(pattern))) }); return true
    },
    finish() { if (!rows.length) return false; finished = true; return true },
    resume() { finished = false },
    reset() { rows.length = 0; finished = false },
  }
}

/** One activation per contact; leaving the target is required to press again. */
export function createScarfDwell(duration = 650) {
  let target = '', since = 0, fired = false
  return {
    reset() { target = ''; fired = false },
    update(next: string, now: number) {
      if (next !== target) { target = next; since = now; fired = false }
      const progress = target ? Math.min(1, (now - since) / duration) : 0
      const activate = !!target && progress === 1 && !fired
      if (activate) fired = true
      return { activate, progress }
    },
  }
}
