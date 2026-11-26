export type AkashicPoint = { x: number; y: number }
export type AkashicTreeBounds = { apex: AkashicPoint; left: AkashicPoint; right: AkashicPoint }

/** A fixed, centered composition, independent of hand positions. */
export function akashicTreeFrame(aspect: number): AkashicTreeBounds {
  const safeAspect = Math.max(.1, aspect), proportion = 1.05
  const height = Math.min(.7, .82 * safeAspect / proportion)
  const half = height * proportion / (2 * safeAspect), top = .12 + (.7 - height) / 2
  return { apex: { x: .5, y: top }, left: { x: .5 - half, y: top + height }, right: { x: .5 + half, y: top + height } }
}
export const AKASHIC_BUILD_DURATION = 7000

/** Deliberate assembly: finish one layer before beginning the next. */
export function akashicBuild(progress: number) {
  const part = (start: number, end: number) => Math.max(0, Math.min(1, (progress - start) / (end - start)))
  return {
    foliage: part(0, .4), ribbon: part(.4, .6), ornaments: part(.6, .79), star: part(.79, .86),
    gifts: [0, 1, 2, 3].map(i => part(.86 + i * .025, .925 + i * .025)),
    phase: progress < .4 ? 'foliage' : progress < .6 ? 'ribbon' : progress < .79 ? 'ornaments' : progress < .86 ? 'star' : progress < 1 ? 'gifts' : 'complete',
  } as const
}

/** Each gift grows past its settled size, lifts, then lands in its own place. */
export function akashicGiftPose(progress: number, reduced = false) {
  const p = Math.max(0, Math.min(1, progress))
  if (reduced || p === 1) return { scale: 1, lift: 0, tilt: 0, alpha: p, burst: 0 }
  const back = p - 1
  return {
    scale: p === 0 ? 0 : 1 + 2.7 * back ** 3 + 1.7 * back ** 2,
    lift: Math.sin(p * Math.PI) * .09,
    tilt: Math.sin(p * Math.PI * 2) * .1 * (1 - p),
    alpha: Math.min(1, p * 5), burst: Math.sin(p * Math.PI) * (1 - p),
  }
}

/** y=1 is the base: lower branches always appear before the crown. */
export function akashicReveal(progress: number, yFromTop: number) {
  return Math.max(0, Math.min(1, (progress * 1.24 - (1 - yFromTop)) / .24))
}
