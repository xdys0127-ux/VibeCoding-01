import type { MineItem } from './mine-world'
import { mineCookieBite } from './mine-cookie'

type Voxel = { x: number; y: number; color: string; depth: number }
export const mineItems: Record<MineItem, { name: string; cells: Voxel[] }> = {
  sword: { name: '서리 검', cells: [] },
  pick: { name: '맥석 곡괭이', cells: [] },
  cookie: { name: '초코 쿠키', cells: [] },
  bow: { name: '황동 활', cells: [] },
}
export const mineItemOrder = Object.keys(mineItems) as MineItem[]
function pixel(item: MineItem, x: number, y: number, color: string, depth = 1) {
  mineItems[item].cells.push({ x, y, color, depth })
}
// A long stepped mineral blade with a dark ridge, inset facets, and a wrapped grip.
for (let y = 5; y <= 19; y++) {
  const left = y >= 18 ? -1 : -2
  const right = y === 19 ? 0 : y >= 17 ? 1 : 2
  for (let x = left; x <= right; x++) {
    const rim = x === left || x === right || y === 19
    const facet = (y + x * 2) % 4
    const shades = ['#62fbe6', '#159f9e', '#a7ffe5', '#26cbb2']
    const color = rim ? (x < 0 ? '#14615d' : '#0d383b') : shades[facet]!
    pixel('sword', x, y, color, rim ? 1.02 : .78 + (facet % 2) * .17)
  }
}
for (let x = -4; x <= 3; x++) {
  pixel('sword', x, 4 + (Math.abs(x) >= 3 ? 1 : 0), x < 0 ? '#22665f' : '#123c44', 1.62)
  if (Math.abs(x) <= 2) pixel('sword', x, 3, x === 0 ? '#469e8a' : '#173f43', 1.34)
}
for (let y = 1; y <= 2; y++) {
  pixel('sword', 0, y, y % 2 ? '#70503e' : '#9e7251', 1.6)
  pixel('sword', -1, y, '#49362b', 1.11)
}
pixel('sword', 0, 0, '#2b7775', 1.55)
pixel('sword', 1, 0, '#153d4c', 1.1)
for (let y = 0; y < 11; y++) pixel('pick', -2, y, y % 2 ? '#b1784d' : '#744d3e', 1.2)
for (let x = -6; x <= 4; x++) {
  const y = 11 - Math.floor(Math.abs(x + 2) * .55)
  pixel('pick', x, y, x % 2 ? '#317989' : '#6cdbc9', 1.4)
  pixel('pick', x, y - 1, '#224b57', 1.2)
}
for (let y = 1; y < 11; y++) for (let x = -5; x <= 5; x++) {
  const d = x * x + (y - 5.5) ** 2
  if (d > 27) continue
  const color = d > 20 ? '#9d512f' : (x * 13 + y * 7) % 9 === 0 ? '#552e35' : (x + y) % 3 ? '#dc954d' : '#f2bb62'
  pixel('cookie', x, y, color, .75)
}
for (let y = 0; y < 14; y++) {
  const x = 2 - Math.round(Math.sin(y / 13 * Math.PI) * 5)
  pixel('bow', x - 1, y, '#372622', .92)
  pixel('bow', x, y, y % 4 < 2 ? '#906434' : '#755126', 1.12)
  pixel('bow', x + 1, y, y === 6 || y === 7 ? '#beb49b' : '#503722', .83)
}

export function mineIcon(item: MineItem, bites = 0) {
  const icon = document.createElement('canvas')
  icon.width = icon.height = 24
  icon.setAttribute('aria-hidden', 'true')
  const ctx = icon.getContext('2d')!
  const cells = new Map(mineItems[item].cells
    .filter(({ x, y }) => item !== 'cookie' || mineCookieBite(x, y) > bites)
    .map(({ x, y, color }) => [`${x},${y}`, color]))
  if (item === 'bow') for (let y = 0; y < 14; y++) cells.set(`3,${y}`, '#c2b59d')
  const angle = item === 'sword' || item === 'pick' ? .68 : item === 'bow' ? .31 : 0
  const cos = Math.cos(angle), sin = Math.sin(angle)
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const size = item === 'sword' ? 1.11 : 1.25
    const dx = (x - 12) / size, dy = (y - 12) / size
    const center = item === 'sword' ? 9.5 : 6
    const color = cells.get(`${Math.round(cos * dx + sin * dy)},${Math.round(center + sin * dx - cos * dy)}`)
    if (!color) continue
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  }
  return icon
}

export function mineMeterIcon(kind: 'heart' | 'hunger') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 11
  canvas.setAttribute('aria-hidden', 'true')
  const heart = ['...........', '.##...##...', '####.#####.', '#LLR#LRRR#.', '#LRRRRRRR#.', '.#RRRRRR#..', '..#RRRD#...', '...#RD#....', '....##.....']
  const hunger = ['......###..', '.....#LLL#.', '....#LOOO#.', '....#OODD#.', '...#ODDD#..', '..##DDD#...', '.#WW###....', '#WWW#......', '.###.......']
  const palette: Record<string, string> = { '#': '#261e21', L: kind === 'heart' ? '#ff9d88' : '#eed08b', R: '#eb4d58', D: kind === 'heart' ? '#a72543' : '#86532e', O: '#bf8a4a', W: '#e3ded0' }
  const ctx = canvas.getContext('2d')!
  for (const [y, row] of (kind === 'heart' ? heart : hunger).entries()) for (let x = 0; x < row.length; x++) {
    const color = palette[row[x]!]
    if (!color) continue
    ctx.fillStyle = color
    ctx.fillRect(x, y + 1, 1, 1)
  }
  return canvas
}


const uiPatterns = {
  camera: ['...........', '.######....', '.#....#.##.', '.#....###..', '.#....###..', '.#....#.##.', '.######....', '...........'],
  switch: ['...........', '...####.#..', '..##...##..', '.##..####..', '.#.........', '.........#.', '..####..##.', '..##...##..', '..#.####...', '...........'],
} as const

export function mineUiIcon(kind: keyof typeof uiPatterns) {
  const canvas = document.createElement('canvas')
  const rows = uiPatterns[kind]
  canvas.width = 11; canvas.height = 11
  canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e3ead9'
  const top = Math.floor((canvas.height - rows.length) / 2)
  rows.forEach((row, y) => Array.from(row).forEach((cell, x) => {
    if (cell === '#') ctx.fillRect(x, y + top, 1, 1)
  }))
  return canvas
}
