import { localSky } from './forest-planet-world'

export function planetMusic(season: string) {
  let context: AudioContext | undefined,
    timer: ReturnType<typeof setInterval> | undefined,
    beat = 0,
    next = 0
  let generation = 0
  const motif = [0, 2, 4, -1, 3, 2, 1, -1, 0, 1, 3, 4, 2, -1, 1, -1]
  const roots: Record<string, number> = { 봄: 62, 여름: 65, 가을: 60, 겨울: 67 }
  function tone(note: number, start: number, length: number, volume: number, timbre: OscillatorType) {
    const c = context!,
      osc = c.createOscillator(),
      gain = c.createGain()
    osc.type = timbre
    osc.frequency.value = 440 * Math.pow(2, (note - 69) / 12)
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
    osc.connect(gain)
    gain.connect(c.destination)
    osc.start(start)
    osc.stop(start + length + 0.01)
    osc.onended = () => {
      osc.disconnect()
      gain.disconnect()
    }
  }
  function schedule() {
    const c = context!
    if (c.state !== 'running') return
    const { night } = localSky(),
      scale = night ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9]
    next = Math.max(c.currentTime, next)
    while (next < c.currentTime + 0.24) {
      const root = (roots[season] ?? 62) + [0, -5, -3, -5][Math.floor(beat / 8) % 4],
        degree = motif[beat % 16]
      if (degree >= 0)
        tone(
          root + scale[degree] + 12,
          next,
          night ? 0.83 : 0.57,
          0.031,
          season === '겨울' ? 'sine' : 'triangle',
        )
      if (beat % 4 === 0) {
        tone(root - 12, next, 1.5, 0.045, 'sine')
        tone(root - 5, next + 0.095, 1.3, 0.023, 'sine')
      }
      beat++
      next += night ? 0.5 : season === '여름' ? 0.36 : 0.42
    }
  }
  async function start() {
    const id = ++generation
    context ??= new AudioContext()
    await context.resume()
    if (id !== generation || timer) return
    next = context.currentTime + 0.035
    schedule()
    timer = setInterval(schedule, 110)
  }
  function stop() {
    generation++
    clearInterval(timer)
    timer = undefined
    if (context?.state === 'running') void context.suspend()
  }
  return { start, stop }
}
