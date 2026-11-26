import type { VoyageIslandId } from './voyage-world'

function sprite(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  return canvas
}

export function voyageWheel() {
  return sprite(112, 112, ctx => {
    for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) {
      const u = x - 55.5, v = y - 55.5, radius = Math.hypot(u, v)
      const a = Math.atan2(v, u), spoke = Math.abs(Math.sin(a * 4)) * radius
      const sun = (-u - v) / 85
      const grain = Math.sin(radius * 2.2 + Math.sin(a * 19) * 1.3)
      let tint: string | undefined
      if (radius < 13.3) {
        tint = radius > 11.8 ? '#352725' : radius > 8.3 ? (sun > 0 ? '#f7d48a' : '#a96a40') :
          radius > 6.2 ? '#7d4c33' : radius > 3.4 ? '#e9ac58' : '#f6ce7e'
      } else if (radius > 35 && radius < 47) {
        tint = radius < 36.7 || radius > 45.8 ? '#382825' : radius < 39 || radius > 44 ? '#915033' :
          grain + sun > .47 ? '#efad64' : sun > -.26 ? '#c37643' : '#a05b36'
      } else if (radius > 12 && radius < 53.7 && spoke < (radius > 47 ? 3.4 + 1.8 * Math.sin((radius - 46) * .43) : 3.9)) {
        tint = spoke > 2.7 || radius > 52.2 ? '#452d29' : radius > 47 || radius < 17 ? '#d79655' : '#aa603a'
      }
      if (tint) { ctx.fillStyle = tint; ctx.fillRect(x, y, 1, 1) }
    }
    ctx.fillStyle = '#e85f46'
    ctx.fillRect(54, 9, 4, 9)
    ctx.fillStyle = '#ffe4a9'
    ctx.fillRect(54, 10, 2, 3)
    ctx.fillRect(53, 51, 4, 2)
  })
}

export function voyageAccessories() {
  const hat = sprite(64, 34, ctx => {
    const silhouette = [[0, 23], [8, 25], [13, 23], [17, 19], [21, 10], [26, 4], [31, 4], [32, 7], [35, 4], [40, 5],
      [46, 11], [50, 19], [55, 24], [60, 25], [64, 22], [61, 29], [55, 34], [44, 31], [34, 30], [23, 31], [10, 34], [4, 30]]
    function inside(x: number, y: number) {
      let isInside = false
      for (let i = 0, j = silhouette.length - 1; i < silhouette.length; j = i++) {
        const [ax, ay] = silhouette[i], [bx, by] = silhouette[j]
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) isInside = !isInside
      }
      return isInside
    }
    for (let y = 0; y < 34; y++) for (let x = 0; x < 64; x++) {
      if (!inside(x + .5, y + .5)) continue
      const edge = !inside(x + .5, y - .5) || !inside(x + .5, y - 1.5)
      ctx.fillStyle = edge ? '#e8ae59' : !inside(x + .5, y + 1.5) ? '#131d2e' :
        y >= 25 && x % 9 < 5 ? '#293347' : y < 17 ? '#30384b' : '#222a3c'
      ctx.fillRect(x, y, 1, 1)
    }
    ctx.fillStyle = '#ffedc2'
    ctx.fillRect(27, 12, 11, 8)
    ctx.fillRect(29, 11, 7, 10)
    ctx.fillRect(29, 19, 7, 3)
    ctx.fillStyle = '#222a3c'
    ctx.fillRect(29, 15, 2, 2)
    ctx.fillRect(34, 15, 2, 2)
    ctx.fillRect(32, 18, 1, 2)
    ctx.fillStyle = '#ffedc2'
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(27 + i, 23 + Math.floor(i / 2.8), 2, 1)
      ctx.fillRect(38 - i, 23 + Math.floor(i / 2.8), 2, 1)
    }
  })
  const patch = sprite(42, 15, ctx => {
    ctx.fillStyle = '#292330'
    for (let x = 0; x < 42; x++) ctx.fillRect(x, 3 + Math.floor(x / 9), 1, 2)
    for (let y = 0; y < 15; y++) for (let x = 18; x < 35; x++) {
      const r = Math.hypot((x - 26.3) / 8, (y - 7.3) / 6.7)
      if (r > 1) continue
      ctx.fillStyle = r > .78 ? '#171d2b' : y < 5 && x < 27 ? '#515467' : '#2c3143'
      ctx.fillRect(x, y, 1, 1)
    }
  })
  const hook = sprite(33, 44, ctx => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 33; x++) {
      const r = Math.hypot((x - 18) / 1.11, (y - 16) / 1.22)
      const ring = y <= 18 && r > (x > 26 ? 9 : 7) && r < 13
      const stem = x >= 5 && x <= 11 && y >= 16 && y <= 29
      if (!ring && !stem) continue
      ctx.fillStyle = r > 11.6 || (stem && x === 5) ? '#3d5262' :
        x < 17 && (r > 9.6 || stem && x < 8) ? '#edf3df' : '#9aafb4'
      ctx.fillRect(x, y, 1, 1)
    }
    for (let y = 29; y < 44; y++) {
      const offset = Math.abs(y - 36) > 5 ? 2 : 0
      ctx.fillStyle = y === 29 || y > 41 ? '#3b393e' : y < 33 ? '#c18752' : '#694a3c'
      ctx.fillRect(offset, y, 19 - offset * 2, 1)
    }
    ctx.fillStyle = '#e3b157'
    ctx.fillRect(2, 31, 15, 2)
    ctx.fillRect(4, 36, 3, 2)
    ctx.fillRect(12, 36, 3, 2)
  })
  return { hat, patch, hook }
}

const stamps: Record<VoyageIslandId, string[]> = {
  lantern: ['....#....', '...###...', '..#####..', '...#.#...', '...###...', '...###...', '..####...', '..#####..', '.#######.'],
  coral: ['.........', '.#...#.#.', '.#.#.#.#.', '.#.###.#.', '.###.###.', '...###...', '....#....', '...###...', '..#####..'],
  bamboo: ['.....#...', '..#..#.#.', '..##.##..', '.##..#...', '..#..###.', '..#..#...', '..##.#...', '..#..#...', '.######..'],
  embers: ['...##....', '..#.#....', '.....#...', '...###...', '..#####..', '..#..##..', '.##...##.', '.#######.', '#########'],
  frost: ['....#....', '...###...', '.#..#..#.', '..#.#.#..', '#########', '..#.#.#..', '.#..#..#.', '...###...', '....#....'],
  ruins: ['...###...', '..#####..', '.##...##.', '.#.....#.', '.#.....#.', '.##...##.', '.##...##.', '.##...##.', '###...###'],
  palms: ['...###...', '.###.###.', '###...##.', '.##.#..#.', '....#....', '....#....', '...#.....', '...#.....', '.######..'],
}

export function voyageStamp(id: VoyageIslandId, tint: string) {
  return sprite(17, 17, ctx => {
    ctx.fillStyle = tint
    ctx.fillRect(3, 1, 11, 1)
    ctx.fillRect(3, 15, 11, 1)
    ctx.fillRect(1, 3, 1, 11)
    ctx.fillRect(15, 3, 1, 11)
    for (const [x, y] of [[2, 2], [14, 2], [2, 14], [14, 14]]) ctx.fillRect(x, y, 1, 1)
    stamps[id].forEach((line, y) => [...line].forEach((pixel, x) => { if (pixel === '#') ctx.fillRect(x + 4, y + 4, 1, 1) }))
  })
}
