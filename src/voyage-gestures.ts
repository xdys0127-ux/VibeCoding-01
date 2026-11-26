import type { WaterPoint } from './water-touch-tracking'
import { limitVoyage, voyageAngle } from './voyage-world.ts'

type Hand = WaterPoint[]
const distance = (a: WaterPoint, b: WaterPoint, aspect: number) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
const middle = (a: WaterPoint, b: WaterPoint) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const fingers = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]]
export const voyagePalm = (hand: Hand) => middle(hand[0], hand[9])

export function voyageFist(hand: Hand, aspect: number) {
  if (hand.length < 21) return false
  const palm = distance(hand[0], hand[9], aspect)
  if (palm < .016) return false
  return fingers.filter(([base, joint, tip]) => {
    const curled = distance(hand[tip], hand[0], aspect) < distance(hand[joint], hand[0], aspect) * .98
    return curled && distance(hand[tip], hand[base], aspect) < palm * .84
  }).length >= 3
}

function isGripping(hand: Hand, aspect: number) {
  return voyageFist(hand, aspect) || (hand.length >= 21 &&
    distance(hand[4], hand[8], aspect) < distance(hand[0], hand[9], aspect) * .42)
}

function isOpenPalm(hand: Hand, aspect: number) {
  if (hand.length < 21) return false
  const wrist = hand[0]
  const palm = distance(wrist, hand[9], aspect)
  return palm >= .016 && distance(hand[4], hand[8], aspect) > palm * .65 &&
    fingers.every(([base, joint, tip]) =>
      distance(hand[tip], wrist, aspect) > distance(hand[joint], wrist, aspect) * 1.18 &&
      distance(hand[tip], hand[base], aspect) > palm * .55)
}

export function createVoyageDepartureGesture() {
  let since: number | null = null, lastOpen = -Infinity, latched = false
  return {
    reset() { since = null; lastOpen = -Infinity; latched = false },
    update(hands: Hand[], aspect: number, now: number, docked: boolean) {
      if (hands.filter(hand => isOpenPalm(hand, aspect)).length !== 1) {
        since = null
        if (now - lastOpen >= 160) latched = false
        return false
      }
      if (now - lastOpen >= 340) { since = null; latched = false }
      lastOpen = now
      since ??= now
      // A palm already open as the boat hits the island must be released first.
      if (!docked) latched = true
      if (latched || now - since < 160) return false
      latched = true
      return true
    },
  }
}

export function createVoyageGesture() {
  let neutral: { count: number; value: number } | null = null
  return {
    reset() { neutral = null },
    update(hands: Hand[], aspect: number) {
      const palms = hands.filter(hand => isGripping(hand, aspect)).map(voyagePalm).sort((a, b) => b.x - a.x)
      const [left, right] = palms
      if (!left) { neutral = null; return null }
      const twoHands = right && (left.x - right.x) * aspect > .1
      const count = twoHands ? 2 : 1
      const value = twoHands ? Math.atan2(right.y - left.y, (left.x - right.x) * aspect) : (1 - left.x) * aspect
      if (count !== neutral?.count) neutral = { count, value }
      const change = twoHands ? voyageAngle(value - neutral.value) / .46 : (value - neutral.value) / .20
      return limitVoyage(Math.abs(change) < .075 ? 0 : change, -1, 1)
    },
  }
}
