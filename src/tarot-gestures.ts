export type HandPoint = { x: number; y: number }
const distance = (a: HandPoint, b: HandPoint) => Math.hypot(a.x - b.x, a.y - b.y)

/** Open palm shuffles, one index finger selects, a subsequent pinch draws.
 * Selection remains fixed during the pinch; a held swipe cannot keep reshuffling. */
export class TarotGestures {
  private pinchSince: number | null = null
  private pinching = false
  private pinchLatched = false
  private pinchReleasedAt: number | null = null
  private selectionReady = false
  private palmSince: number | null = null
  private nonPalmSince: number | null = null
  private swipeLatched = false
  private lastSeen = -Infinity
  private samples: { x: number; time: number }[] = []
  private lastShuffle = -Infinity

  update(points: HandPoint[] | undefined, now: number) {
    let action: 'select' | 'draw' | 'shuffle' | null = null
    let mode: 'idle' | 'select' | 'pinch' | 'shuffle' = 'idle'
    let progress = 0
    let pose = '손바닥으로 섞고, 검지로 고른 뒤 엄지와 검지로 집어주세요.'
    if (!points || points.length < 21) {
      this.pinchSince = this.palmSince = null
      this.pinching = false
      this.samples = []
      if (now - this.lastSeen > 400) {
        this.selectionReady = false
        this.pinchLatched = this.swipeLatched = false
      }
      return { action, mode, progress, pose: '손을 카메라에 보여주세요.' }
    }
    this.lastSeen = now
    const scale = Math.max(.01, distance(points[0]!, points[9]!))
    const extended = [8, 12, 16, 20].map(tip =>
      distance(points[tip]!, points[0]!) > distance(points[tip - 2]!, points[0]!) * 1.22)
    const pinch = distance(points[4]!, points[8]!) / scale < (this.pinching ? .46 : .32)
    const pointing = extended[0] && !extended[1] && !extended[2] && !extended[3]
    const openPalm = !pinch && extended.filter(Boolean).length >= 3
    this.pinching = pinch

    if (!openPalm) {
      this.palmSince = null
      this.samples = []
      this.nonPalmSince ??= now
      if (now - this.nonPalmSince >= 160) this.swipeLatched = false
    } else this.nonPalmSince = null
    if (!pinch) {
      this.pinchSince = null
      this.pinchReleasedAt ??= now
      if (now - this.pinchReleasedAt >= 120) this.pinchLatched = false
    } else this.pinchReleasedAt = null

    if (pinch) {
      mode = 'pinch'
      pose = this.selectionReady ? '선택한 카드를 집고 있어요…' : '먼저 검지를 펴서 카드를 골라주세요.'
      if (this.selectionReady && !this.pinchLatched) {
        this.pinchSince ??= now
        progress = Math.min(1, (now - this.pinchSince) / 180)
        if (progress === 1) {
          action = 'draw'
          this.pinchLatched = true
          this.selectionReady = false
        }
      }
    } else if (pointing) {
      mode = 'select'
      action = 'select'
      this.selectionReady = true
      pose = '검지로 고른 카드를 엄지와 검지로 집어주세요.'
    } else if (openPalm) {
      mode = 'shuffle'
      this.palmSince ??= now
      if (!this.swipeLatched) {
        const x = (points[5]!.x + points[9]!.x + points[17]!.x) / 3
        this.samples.push({ x, time: now })
        this.samples = this.samples.filter(sample => now - sample.time < 450)
        const first = this.samples[0]!
        // Brief pose changes while pointing cannot be mistaken for a swipe.
        if (now - this.palmSince >= 240 && Math.abs(x - first.x) > .16 && now - this.lastShuffle > 1000) {
          action = 'shuffle'
          this.lastShuffle = now
          this.swipeLatched = true
          this.selectionReady = false
          this.samples = []
        }
      }
      pose = '손바닥을 쓸어 섞은 뒤 검지를 펴서 골라주세요.'
    }
    return { action, mode, progress, pose }
  }
}
