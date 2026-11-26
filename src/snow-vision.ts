import type { WaterPoint } from './water-touch-tracking'
import type { SnowMouthPoints } from './snow-gestures'
import { publicAsset } from './public-asset'
export type SnowVisionFeatures = { hands: boolean; body: boolean; face: boolean }
export type SnowVisionResult = { landmarks: WaterPoint[][]; labels: string[]; mask?: { width: number; height: number; data: Uint8Array }; bodyFrame?: ImageBitmap; mouth?: SnowMouthPoints | null; duration: number }
type Callbacks = { progress: (task: string) => void; ready: (available: SnowVisionFeatures) => void; result: (data: SnowVisionResult) => void; unavailable: () => void }

/** One in-flight frame; task failures never close or re-request the camera. */
export function createSnowVision(callbacks: Callbacks, tasks?: (keyof SnowVisionFeatures)[], options: number | { pairBodyFrame?: boolean } = {}) {
  const mouthInterval = typeof options === 'number' ? options : undefined
  const pairBodyFrame = typeof options === 'object' && options.pairBodyFrame === true
  let worker: Worker | null = null, ready = false, closed = false, busy = false, epoch = 0, retries = 0
  let timer = 0, frameTimer = 0, next = 0, lastVideo = -1, interval = 80
  let inputVersion = 0, frameInput = 0
  function clearTimers() { clearTimeout(timer); clearTimeout(frameTimer) }
  function fail() {
    if (closed) return
    clearTimers(); worker?.terminate(); worker = null; ready = busy = false; epoch++
    if (retries++ < 1) { callbacks.progress('recovering'); timer = window.setTimeout(start, 350) }
    else callbacks.unavailable()
  }
  function start() {
    if (closed) return
    const version = ++epoch
    try {
      const workerPath = pairBodyFrame ? 'vision/paper-punch-worker.js' : 'vision/snow-vision-worker.js'
      const task = new Worker(publicAsset(workerPath), { type: 'classic', name: pairBodyFrame ? 'Paper Punch silhouettes' : 'Snow hand-body-face tracking' }); worker = task
      task.onmessage = event => {
        if (closed || version !== epoch || task !== worker) { event.data.bodyFrame?.close(); return }
        const data = event.data
        if (data.type === 'progress') {
          if (pairBodyFrame && !ready) { clearTimeout(timer); timer = window.setTimeout(fail, 40000) }
          callbacks.progress(data.task)
        }
        else if (data.type === 'ready') { clearTimeout(timer); ready = true; callbacks.ready(data.available) }
        else if (data.type === 'result') {
          clearTimeout(frameTimer); busy = false
          interval = Math.max(pairBodyFrame ? 42 : 75, Math.min(180, data.duration * 1.15))
          try { if (frameInput === inputVersion) callbacks.result(data as SnowVisionResult) } finally { data.bodyFrame?.close() }
        }
        else if (data.type === 'error') fail()
      }
      task.onerror = event => { event.preventDefault(); if (version === epoch && !closed) fail() }
      timer = window.setTimeout(fail, 40000); task.postMessage({ type: 'init', tasks, mouthInterval })
    } catch { fail() }
  }
  start()
  return {
    resetInput() {
      inputVersion++; lastVideo = -1; next = 0
      if (pairBodyFrame && ready) worker?.postMessage({ type: 'reset-input' })
    },
    detect(video: HTMLVideoElement, now: number) {
      if (closed || !ready || busy || !worker || video.readyState < 2 || !video.videoWidth || now < next || lastVideo === video.currentTime) return
      busy = true; next = now + interval; lastVideo = video.currentTime; frameInput = inputVersion
      const task = worker, version = epoch, scale = Math.min(1, (pairBodyFrame ? 960 : 512) / Math.max(video.videoWidth, video.videoHeight))
      frameTimer = window.setTimeout(() => { if (version === epoch) fail() }, 6000)
      void Promise.resolve().then(() => createImageBitmap(video, { resizeWidth: Math.max(1, Math.round(video.videoWidth * scale)), resizeHeight: Math.max(1, Math.round(video.videoHeight * scale)), resizeQuality: 'low' })).then(image => {
        if (closed || version !== epoch || task !== worker) { image.close(); return }
        if (frameInput !== inputVersion) { image.close(); clearTimeout(frameTimer); busy = false; return }
        try { task.postMessage({ type: 'frame', image, timestamp: now }, [image]) }
        catch (error) { image.close(); throw error }
      }).catch(() => {
        if (closed || version !== epoch) return
        if (frameInput !== inputVersion) { clearTimeout(frameTimer); busy = false; return }
        fail()
      })
    },
    close() { closed = true; epoch++; clearTimers(); worker?.terminate(); worker = null; ready = busy = false },
  }
}
