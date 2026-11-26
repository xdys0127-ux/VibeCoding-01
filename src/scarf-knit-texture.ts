import type { ScarfRow } from './scarf-model'
import { scarfFabricBands, scarfWidthPanels, scarfMeasurements, scarfYarnGauge } from './scarf-model'

/** Actual row lengths and recorded yarn gauges, with a uniform cm scale. */
export function paintScarfTexture(canvas: HTMLCanvasElement, rows: ScarfRow[]) {
  const ctx = canvas.getContext('2d')!, measure = scarfMeasurements(rows), logicalWidth = measure.width * 32
  const logicalHeight = Math.max(1, measure.length * 32)
  const resolution = Math.min(1, 16384 / logicalHeight, 4096 / logicalWidth, Math.sqrt(16000000 / (logicalWidth * logicalHeight)))
  canvas.width = Math.max(1, Math.round(logicalWidth * resolution)); canvas.height = Math.max(1, Math.round(logicalHeight * resolution))
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  function thread(path: Path2D, color: string, gauge: number, seed: number) {
    ctx.strokeStyle = '#20180f22'; ctx.lineWidth = gauge + 2; ctx.stroke(path)
    ctx.strokeStyle = color; ctx.lineWidth = gauge; ctx.stroke(path)
    ctx.save(); ctx.translate(-.7, -.65); ctx.strokeStyle = '#ffffff18'; ctx.lineWidth = gauge * .38; ctx.stroke(path); ctx.restore()
    ctx.save(); ctx.translate(.7, .7); ctx.strokeStyle = '#241a1518'; ctx.lineWidth = gauge * .25; ctx.stroke(path); ctx.restore()
    for (let k = 0; k < 3; k++) {
      ctx.save(); ctx.translate((k - 1) * gauge * .22, Math.sin(seed + k) * .45)
      ctx.strokeStyle = k % 2 ? '#1e181518' : '#ffffff14'; ctx.lineWidth = .45; ctx.stroke(path); ctx.restore()
    }
  }
  const sections = [
    ...scarfFabricBands(rows).map(band => ({ ...band, x: -6, width: 12 })),
    ...scarfWidthPanels(rows).map(panel => ({ ...panel, start: 0, length: measure.length })),
  ]
  const mod = (value: number, size: number) => (value % size + size) % size
  for (const { row, start, length: bandLength, x: sectionX, width: sectionWidth } of sections) {
    const cw = 384 / scarfYarnGauge(row.weight).columns, cellScale = cw / 24
    const left = (measure.width / 2 + sectionX) * 32, sectionPixels = sectionWidth * 32
    // Continue the pattern across added columns, including those left of the
    // original fabric. Restarting at column zero would erase ribs and cables.
    const origin = (measure.width / 2 - 6) * 32
    const firstColumn = Math.floor(((sectionX + 6) * 32 + .0001) / cw)
    const lastColumn = Math.ceil(((sectionX + 6 + sectionWidth) * 32 - .0001) / cw)
    const top = start * 32, bandHeight = bandLength * 32, rh = 20 * cellScale
    ctx.save(); ctx.beginPath(); ctx.rect(left, top, sectionPixels, bandHeight); ctx.clip()
    ctx.fillStyle = row.colors[0]!; ctx.fillRect(left, top, sectionPixels, bandHeight)
    ctx.fillStyle = '#211b141c'; ctx.fillRect(left, top, sectionPixels, bandHeight)
    // Anchor the stitch lattice at the original bottom, so adding new bands
    // feeds the existing stitches down instead of redrawing their positions.
    const originalBottom = Math.max(0, logicalHeight - top - bandHeight)
    const first = Math.floor(originalBottom / rh), last = Math.ceil((originalBottom + bandHeight) / rh)
    for (let course = first; course < last; course++) {
      const py = logicalHeight - (course + 1) * rh
      for (let x = firstColumn; x < lastColumn; x++) {
        const rib = row.pattern === 2, cable = row.pattern === 3
        const purl = row.pattern === 1 ? (x + course) % 2 === 0 : rib ? mod(x, 4) >= 2 : row.pattern === 4 ? course % 2 === 0 : row.pattern === 5 ? (Math.floor(x / 2) + Math.floor(course / 2)) % 2 === 0 : cable ? mod(x, 8) < 2 : false
        const shift = cable && mod(x, 8) >= 2 ? Math.sin(course * Math.PI / 8) * (mod(x, 8) < 5 ? 9 : -9) : 0
        ctx.save(); ctx.translate(origin + x * cw + cw / 2, py); ctx.scale(cellScale, cellScale)
        if (rib && purl) { ctx.fillStyle = '#211b1423'; ctx.fillRect(-12, 0, 24, 20) }
        for (let strand = 0; strand < Math.min(3, row.colors.length); strand++) {
          const offset = (strand - (Math.min(3, row.colors.length) - 1) / 2) * 2 + shift
          const color = row.colors[mod(strand + (row.colors.length > 3 ? x + course : 0), row.colors.length)]!
          const path = new Path2D()
          if (purl) {
            path.moveTo(-9 + offset, 12); path.bezierCurveTo(-6 + offset, 5, 6 + offset, 5, 9 + offset, 12)
          } else {
            path.moveTo(-8 + offset, -2); path.bezierCurveTo(-9 + offset, 7, -3 + offset, 14, offset, 18)
            path.bezierCurveTo(4 + offset, 13, 10 + offset, 6, 8 + offset, -2)
          }
          thread(path, color, row.colors.length > 1 ? 6.2 : 9.5, x * 19 + course * 7)
        }
        ctx.strokeStyle = '#ffffff16'; ctx.lineWidth = .45
        ctx.beginPath(); ctx.moveTo(-3, 4); ctx.quadraticCurveTo(-7, 1, -5, -1); ctx.stroke(); ctx.restore()
      }
      if (row.pattern === 3) for (let column = Math.floor((firstColumn - 5) / 8) * 8 + 5; column < lastColumn + 1; column += 8) {
        const order = Math.sin(course * Math.PI / 8) > 0 ? [-1, 1] : [1, -1]
        ctx.save(); ctx.translate(origin + column * cw, py); ctx.scale(cellScale, cellScale)
        for (const side of order) {
          const a = side * Math.cos((course + 1) * Math.PI / 8) * 19, b = side * Math.cos(course * Math.PI / 8) * 19
          for (let strand = -1; strand <= 1; strand++) {
            const path = new Path2D(); path.moveTo(a + strand * 6, 0)
            path.bezierCurveTo(a + strand * 6, 8, b + strand * 6, 12, b + strand * 6, 20)
            thread(path, row.colors[(course + strand + 1) % row.colors.length]!, 7, course + strand)
          }
        }
        ctx.restore()
      }
    }
    ctx.restore()
  }
  ctx.resetTransform()
}
