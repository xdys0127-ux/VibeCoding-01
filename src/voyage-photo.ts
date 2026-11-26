import { voyageFist, voyagePalm } from './voyage-gestures'
import { voyageAccessories } from './voyage-pixels'
import { limitVoyage, voyageAngle } from './voyage-world'
import type { WaterPoint } from './water-touch-tracking'

type Anchor = { x: number; y: number; width: number; angle: number }
type Pose = { hat: Anchor; patch: Anchor; hook: (Anchor & { flip: boolean }) | null }
type Hand = WaterPoint[]

export function createVoyagePhoto(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!, assets = voyageAccessories()
  let pose: Pose | null = null, last = -Infinity
  let face: WaterPoint[] | null = null, hands: Hand[] = []
  function position(width: number, height: number, vWidth: number, vHeight: number) {
    const scale = Math.max(width / vWidth, height / vHeight)
    const w = vWidth * scale, h = vHeight * scale
    return { x: (width - w) / 2, y: (height - h) / 2, w, h }
  }

  function drawAccessory(image: HTMLCanvasElement, anchor: Anchor, dy: number, flip = false, center = .5) {
    ctx.save()
    ctx.translate(Math.round(anchor.x), Math.round(anchor.y))
    ctx.rotate(anchor.angle)
    if (flip) ctx.scale(-1, 1)
    const height = anchor.width * image.height / image.width
    ctx.drawImage(image, -anchor.width * center, -height * dy, anchor.width, height)
    ctx.restore()
  }

  function drawFrame() {
    const { width: w, height: h } = canvas, margin = Math.round(Math.min(w, h) * .027)
    ctx.fillStyle = '#162534'
    ctx.fillRect(0, 0, w, margin)
    ctx.fillRect(0, h - margin, w, margin)
    ctx.fillRect(0, margin, margin, h - margin * 2)
    ctx.fillRect(w - margin, margin, margin, h - margin * 2)
    const unit = Math.max(2, Math.round(margin / 4))
    const inset = margin + unit * 2
    ctx.fillStyle = '#efc17a'
    for (const [x, y, dx, dy] of [[inset, inset, 1, 1], [w - inset, inset, -1, 1], [inset, h - inset, 1, -1], [w - inset, h - inset, -1, -1]]) {
      ctx.fillRect(x - (dx < 0 ? unit * 5 : 0), y - (dy < 0 ? unit : 0), unit * 5, unit)
      ctx.fillRect(x - (dx < 0 ? unit : 0), y - (dy < 0 ? unit * 5 : 0), unit, unit * 5)
    }
    for (let i = -3; i <= 3; i++) {
      ctx.fillRect(Math.round(w / 2 + i * unit * 3 - unit / 2), h - margin + unit, unit, unit)
    }
  }

  function locate(target: ReturnType<typeof position>, aspect: number) {
    if (!face?.[454] || !face[234] || !face[10] || !face[152] || !face[33] || !face[263]) return null
    const point = (p: WaterPoint) => ({ x: target.x + p.x * target.w, y: target.y + p.y * target.h })
    const [a, b] = [point(face[33]), point(face[263])].sort((p, q) => p.x - q.x)
    const [left, right] = [point(face[234]), point(face[454])].sort((p, q) => p.x - q.x)
    const top = point(face[10]), chin = point(face[152])
    const span = Math.hypot(right.x - left.x, right.y - left.y)
    const angle = Math.atan2(b.y - a.y, b.x - a.x)
    const eye = Math.hypot(b.x - a.x, b.y - a.y)
    if (span < 28 || eye < 16) return null
    const hat = { x: top.x - Math.sin(angle) * span * .02, y: top.y + Math.cos(angle) * span * .02, width: span * 1.99, angle: angle * .87 }
    const inner = point(face[face[33].x > face[263].x ? 133 : 362] ?? face[263])
    const patch = { x: (b.x + inner.x) / 2, y: (b.y + inner.y) / 2 + span * .018, width: span * 1.08, angle }
    const raised = hands.filter(hand => voyageFist(hand, aspect) && point(voyagePalm(hand)).y < chin.y && (hand[0].y - hand[9].y) > .009)
    let hook: Pose['hook'] = null
    if (raised.length === 1) {
      const hand = raised[0], palm = point(voyagePalm(hand)), wrist = point(hand[0]), knuckle = point(hand[9])
      hook = {
        ...palm, width: limitVoyage(Math.hypot(knuckle.x - wrist.x, knuckle.y - wrist.y) * 2.05, span * .45, span * .83),
        angle: limitVoyage(Math.atan2(knuckle.x - wrist.x, wrist.y - knuckle.y), -.9, .9), flip: palm.x > (a.x + b.x) / 2,
      }
    }
    return { hat, patch, hook }
  }

  function blend(previous: Anchor | undefined, next: Anchor): Anchor {
    if (!previous) return next
    const factor = .42
    return {
      x: previous.x + (next.x - previous.x) * factor, y: previous.y + (next.y - previous.y) * factor,
      width: previous.width + (next.width - previous.width) * factor, angle: previous.angle + voyageAngle(next.angle - previous.angle) * factor,
    }
  }

  return {
    reset() { pose = face = null; hands = []; last = -Infinity },
    update(nextFace: WaterPoint[] | null, nextHands: Hand[], now: number) {
      if (!nextFace) pose = null
      face = nextFace
      hands = nextHands
      last = now
    },
    draw(video: HTMLVideoElement, now: number) {
      if (video.readyState < 2 || !video.videoWidth || !canvas.clientWidth || !canvas.clientHeight) return { face: false, hook: false }
      const scale = Math.min(1.2, 820 / Math.max(canvas.clientWidth, canvas.clientHeight))
      const width = Math.round(canvas.clientWidth * scale), height = Math.round(canvas.clientHeight * scale)
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; pose = null }
      const target = position(width, height, video.videoWidth, video.videoHeight)
      ctx.imageSmoothingEnabled = false
      ctx.save()
      ctx.translate(width, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(video, target.x, target.y, target.w, target.h)
      ctx.restore()
      const next = now - last < 400 ? locate(target, video.videoWidth / video.videoHeight) : null
      pose = next ? {
        hat: blend(pose?.hat, next.hat), patch: blend(pose?.patch, next.patch),
        hook: next.hook && { ...blend(pose?.hook ?? undefined, next.hook), flip: next.hook.flip },
      } : null
      if (pose) {
        drawAccessory(assets.hat, pose.hat, .76)
        drawAccessory(assets.patch, pose.patch, .50, false, 26.3 / 42)
        if (pose.hook) drawAccessory(assets.hook, pose.hook, .83, pose.hook.flip, .29)
      }
      drawFrame()
      return { face: !!pose, hook: !!pose?.hook }
    },
  }
}
