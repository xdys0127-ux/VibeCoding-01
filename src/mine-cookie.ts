import type { MinePoint } from './mine-world'

export type MineMouthAnchor = { point: MinePoint; span: number; angle: number }
export const MINE_BITE_TIMES = [390, 595, 800] as const
export const MINE_EAT_DURATION = 1100
export const MINE_CRUMBS_DURATION = 3000

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

export function mineCookieFrame(elapsed: number) {
  const bites = MINE_BITE_TIMES.filter(time => elapsed >= time).length
  const reach = smooth(elapsed / 360) * (1 - smooth((elapsed - 855) / (MINE_EAT_DURATION - 855)))
  const lastBite = bites ? MINE_BITE_TIMES[bites - 1]! : -Infinity
  const chew = Math.max(0, 1 - (elapsed - lastBite) / 135)
  return { bites, reach, chew }
}

export type MineCookieFrame = ReturnType<typeof mineCookieFrame> & { mouth: MineMouthAnchor }

export function mineCookieBite(x: number, y: number) {
  if ((x - 1.8) ** 2 + (y - 9) ** 2 < 16) return 1
  if ((x + 1.8) ** 2 + (y - 5) ** 2 < 20 || y >= 8) return 2
  return 3
}

const crumbs = [
  [[-.60, .14, 2], [.56, .16, 2], [-.49, .32, 1], [.70, .29, 1]],
  [[-.67, .33, 2], [.55, .40, 2], [.19, .52, 1], [-.54, -.11, 1]],
  [[-.33, .44, 2], [.38, .48, 1], [.72, .07, 1], [-.82, .16, 1]],
] as const
const crumbColors = ['#ad6736', '#e4a253', '#73462d', '#f6c47a']

/** Square crumbs use the top-level frame only for their brief puff. Their resting positions stay on the lips. */
export function paintMineCrumbs(ctx: CanvasRenderingContext2D, mouth: MineMouthAnchor, width: number, height: number,
  biteTimes: number[], now: number, reduced: boolean) {
  const span = Math.min(165, Math.max(22, mouth.span * width))
  const pixel = Math.max(2, Math.min(7, Math.round(span / 17)))
  const x = mouth.point.x * width, y = mouth.point.y * height
  const cos = Math.cos(mouth.angle), sin = Math.sin(mouth.angle)
  for (const [bite, group] of crumbs.entries()) {
    const age = now - biteTimes[bite]!
    if (age < 0 || age >= MINE_CRUMBS_DURATION) continue
    const opacity = Math.min(1, (MINE_CRUMBS_DURATION - age) / 430)
    for (const [i, [dx, dy, blocks]] of group.entries()) {
      const px = x + (dx * cos - dy * sin) * span
      const py = y + (dx * sin + dy * cos) * span
      const left = Math.round(px / pixel) * pixel
      const top = Math.round(py / pixel) * pixel
      ctx.globalAlpha = opacity
      ctx.fillStyle = crumbColors[(i + bite) % crumbColors.length]!
      ctx.fillRect(left, top, pixel * blocks, pixel)
      if (blocks === 2) {
        ctx.fillStyle = '#5d3a26'
        ctx.fillRect(left + pixel, top + pixel, pixel, pixel)
      }
      if (!reduced && age < 190) {
        const puff = age / 190
        ctx.globalAlpha = (1 - puff) * opacity
        ctx.fillStyle = '#f2b86c'
        ctx.fillRect(Math.round((px + dx * span * puff * .45) / pixel) * pixel,
          Math.round((py - span * puff * .46) / pixel) * pixel, pixel, pixel)
      }
    }
  }
  ctx.globalAlpha = 1
}
