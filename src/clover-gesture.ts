export type CloverLandmark = { x: number; y: number; z?: number }
export type CloverAim = { x: number; y: number }
const clamp = (n: number) => Math.max(0, Math.min(1, n))
/** Open index aims; an open → closed pinch plucks once until fully released. */
export function createCloverGesture() {
  let aim: CloverAim | null = null, wrist: CloverLandmark | null = null, last = -Infinity, openSince = -1, closeSince = -1, armed = false, latched = false
  const reset = () => { aim = wrist = null; openSince = closeSince = -1; armed = latched = false; last = -Infinity }
  return {
    reset,
    update(hands: CloverLandmark[][], now: number, aspect = 4 / 3) {
      if (now - last > 350) reset()
      last = now
      const valid = hands.filter(h => h.length >= 21 && h.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)))
      const distance = (a: CloverLandmark, b: CloverLandmark) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
      if (wrist) valid.sort((a, b) => distance(a[0]!, wrist!) - distance(b[0]!, wrist!))
      const hand = valid[0]
      if (!hand || (wrist && distance(hand[0]!, wrist) > .35)) { reset(); return { aim: null, pick: null, pinched: false } }
      wrist = hand[0]!
      const palm = (distance(hand[0]!, hand[9]!) + distance(hand[5]!, hand[17]!)) / 2
      if (palm < .035 || palm > .6) { reset(); return { aim: null, pick: null, pinched: false } }
      const pinch = distance(hand[4]!, hand[8]!) / palm
      const pointing = distance(hand[8]!, hand[5]!) > distance(hand[6]!, hand[5]!) * 1.25
      let pick: CloverAim | null = null
      if (pinch > .58) {
        closeSince = -1; latched = false
        if (pointing) {
          const target = { x: clamp((1 - hand[8]!.x - .12) / .76), y: clamp((hand[8]!.y - .1) / .65) }
          aim = aim ? { x: aim.x + (target.x - aim.x) * .5, y: aim.y + (target.y - aim.y) * .5 } : target
          if (openSince < 0) openSince = now
          if (now - openSince >= 100) armed = true
        } else { aim = null; armed = false; openSince = -1 }
      } else if (pinch < .32) {
        openSince = -1
        if (closeSince < 0) closeSince = now
        if (armed && !latched && aim && now - closeSince >= 55) { pick = { ...aim }; latched = true; armed = false }
      }
      return { aim, pick, pinched: pinch < .32 }
    },
  }
}
