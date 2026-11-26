import { characters } from './characters'
import { scarfMotifGauge, type ScarfRow } from './scarf-model'
export type ScarfDecoration = { motifs: string[]; color: string; spacing: number; layout: 'rows' | 'alternate'; fringe: number }
export const scarfMotifs = [{ id: 'clover', name: '네잎클로버' }, { id: 'heart', name: '하트' }, { id: 'star', name: '별' }, ...characters.map((c, i) => ({ id: `character-${i}`, name: c.name }))]
const masks = new Map<string, HTMLCanvasElement>()
function mask(id: string) {
  if (masks.has(id)) return masks.get(id)!
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d')!
  g.fillStyle = '#000'; g.strokeStyle = '#000'
  if (id.startsWith('character-')) {
    const character = characters[Number(id.slice(10))]
    for (const p of character?.points ?? []) { g.beginPath(); g.arc(48 + p.x * 40, 48 + p.y * 40, Math.max(.8, Math.min(1.7, p.weight)), 0, Math.PI * 2); g.fill() }
  } else if (id === 'heart') {
    g.beginPath(); g.moveTo(48, 80); g.bezierCurveTo(-15, 40, 25, -7, 48, 28); g.bezierCurveTo(71, -7, 111, 40, 48, 80); g.fill()
  } else if (id === 'star') {
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 18 : 40; g.lineTo(48 + Math.cos(a) * r, 48 + Math.sin(a) * r) } g.closePath(); g.fill()
  } else {
    for (const [x, y] of [[32, 30], [63, 30], [32, 60], [63, 60]]) { g.beginPath(); g.ellipse(x!, y!, 20, 19, 0, 0, Math.PI * 2); g.fill() }
    g.lineWidth = 6; g.beginPath(); g.moveTo(48, 58); g.quadraticCurveTo(57, 77, 44, 88); g.stroke()
  }
  masks.set(id, c); return c
}
/** Same original black-point coordinates as fireworks, sampled into coloured knit stitches. */
export function decorateScarf(canvas: HTMLCanvasElement, design: ScarfDecoration, rows: ScarfRow[] = []) {
  if (!design.motifs.length) return
  const ctx = canvas.getContext('2d')!, { step } = scarfMotifGauge(rows), motifSize = canvas.width * .68
  const gap = motifSize * design.spacing
  for (let row = 0, cy = motifSize * .6; cy < canvas.height; row++, cy += gap) {
    const source = mask(design.motifs[row % design.motifs.length]!)
    const pixels = source.getContext('2d')!.getImageData(0, 0, 96, 96).data
    const cx = canvas.width / 2 + (design.layout === 'alternate' ? (row % 2 ? 1 : -1) * canvas.width * .08 : 0)
    for (let y = 0; y < 96; y += step) for (let x = 0; x < 96; x += step) {
      // Include thin original linework if any pixel in the sample contains ink.
      let ink = false
      for (let dy = 0; dy < step && !ink; dy++) for (let dx = 0; dx < step; dx++) if (pixels[((y + dy) * 96 + x + dx) * 4 + 3]! > 80) { ink = true; break }
      if (!ink) continue
      const px = cx + ((x + step / 2) / 96 - .5) * motifSize, py = cy + ((y + step / 2) / 96 - .5) * motifSize, size = motifSize * step / 96
      ctx.beginPath(); ctx.moveTo(px - size * .3, py); ctx.lineTo(px, py + size * .7); ctx.lineTo(px + size * .3, py)
      ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = design.color; ctx.lineWidth = size * .42; ctx.stroke()
      ctx.strokeStyle = '#ffffff20'; ctx.lineWidth = .55; ctx.stroke()
    }
  }
}

export function scarfFringe(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, length: number, color: string) {
  if (length <= 0) return
  ctx.save(); ctx.lineCap = 'round'
  for (let i = 0; i < 16; i++) {
    const px = x + (i + .5) * width / 16
    for (let strand = -1; strand <= 1; strand++) {
      ctx.beginPath(); ctx.moveTo(px + strand, y - 1); ctx.bezierCurveTo(px + strand, y + length * .35, px + Math.sin(i) * 3, y + length * .75, px + Math.sin(i * 2) * 4 + strand, y + length * (1 - (i % 3) * .04))
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(.7, width / 120); ctx.stroke()
    }
  }
  ctx.restore()
}
