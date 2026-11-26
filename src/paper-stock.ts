// Artwork is generated once per sheet, in paper coordinates rather than camera coordinates.
const stocks = [
  { rgb: [252, 209, 94], ink: '#a47725', motif: 'grid' },
  { rgb: [176, 220, 234], ink: '#f6f1de', motif: 'cloud' },
  { rgb: [241, 171, 179], ink: '#a64f60', motif: 'fold' },
  { rgb: [180, 201, 159], ink: '#527459', motif: 'gingham' },
  { rgb: [246, 150, 96], ink: '#a24e3b', motif: 'dot' },
  { rgb: [197, 184, 224], ink: '#766386', motif: 'rule' },
]
export function paperRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function newPaperSeed(previous?: number) {
  let seed = Math.floor(Math.random() * 0x7fffffff)
  if (previous !== undefined && seed % stocks.length === previous % stocks.length) seed++
  return seed
}

export function makePaper(seed: number) {
  const random = paperRandom(seed)
  const { rgb, ink, motif } = stocks[seed % stocks.length]
  const sheet = document.createElement('canvas')
  sheet.width = 840
  sheet.height = 620
  const ctx = sheet.getContext('2d')!
  const { width, height } = sheet
  const image = ctx.createImageData(width, height)
  // Overlapping scales of pulp mottling keep the texture non-repeating.
  function pulp(step: number) {
    const cols = Math.ceil(width / step) + 1
    const field = Float32Array.from({ length: cols * (Math.ceil(height / step) + 1) }, () => random() - .5)
    return (x: number, y: number) => {
      const gx = x / step, gy = y / step
      const i = Math.floor(gy) * cols + Math.floor(gx), fx = gx % 1, fy = gy % 1
      const top = field[i] * (1 - fx) + field[i + 1] * fx
      return top * (1 - fy) + (field[i + cols] * (1 - fx) + field[i + cols + 1] * fx) * fy
    }
  }
  const broad = pulp(66), fine = pulp(9)
  for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
    const clouds = broad(x, y), fibers = fine(x, y)
    const noise = (random() - .5) * 14 + fibers * 8 + clouds * 12
    const wash = motif === 'cloud' ? Math.max(0, Math.min(.8, (clouds + fibers * .16 - .03) * 2.7)) : 0
    for (let c = 0; c < 3; c++) image.data[i + c] = rgb[c] + (250 - rgb[c]) * wash + noise
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  ctx.strokeStyle = ctx.fillStyle = ink
  const spacing = 42 + Math.round(random() * 18), offset = random() * spacing
  if (motif === 'grid' || motif === 'rule' || motif === 'gingham') {
    ctx.globalAlpha = motif === 'gingham' ? .14 : .30
    ctx.lineWidth = motif === 'gingham' ? spacing * .4 : 1
    ctx.beginPath()
    if (motif !== 'rule') for (let x = offset; x < width; x += spacing) { ctx.moveTo(x, 0); ctx.lineTo(x, height) }
    ctx.stroke()
    ctx.beginPath()
    for (let y = offset; y < height; y += spacing) { ctx.moveTo(0, y); ctx.lineTo(width, y) }
    ctx.stroke()
    if (motif === 'rule') { ctx.fillRect(width * .13, 0, 1.6, height); ctx.fillRect(width * .137, 0, .9, height) }
  } else if (motif === 'dot') {
    ctx.globalAlpha = .32
    for (let row = 0; row * 16 < height; row++) for (let x = row % 2 * 8; x < width; x += 16) {
      ctx.beginPath(); ctx.arc(x, row * 16, 1.35, 0, 2 * Math.PI); ctx.fill()
    }
  }
  // A few irregular pressed creases and short fibers, fixed in the printed sheet.
  for (let fold = 0; fold < (motif === 'fold' ? 13 : 3); fold++) {
    let x = random() * width, y = random() * height
    const angle = random() * Math.PI * 2
    ctx.beginPath(); ctx.moveTo(x, y)
    for (let n = 0; n < 7; n++) {
      x += Math.cos(angle) * 24 + (random() - .5) * 13
      y += Math.sin(angle) * 24 + (random() - .5) * 13
      ctx.lineTo(x, y)
    }
    ctx.lineWidth = 1; ctx.strokeStyle = '#534938'; ctx.globalAlpha = .17; ctx.stroke()
    ctx.save(); ctx.translate(0, 1.3); ctx.strokeStyle = '#fff'; ctx.globalAlpha = .46; ctx.stroke(); ctx.restore()
  }
  ctx.strokeStyle = '#fff9e5'; ctx.lineWidth = .65; ctx.globalAlpha = .48
  ctx.beginPath()
  for (let n = 0; n < 2800; n++) {
    const x = random() * width, y = random() * height
    ctx.moveTo(x, y); ctx.lineTo(x + 1 + random() * 3.5, y + random() * 1.8 - .9)
  }
  ctx.stroke()
  return sheet
}
