import type { WaterPoint } from './water-touch-tracking'
import type { ScarfFace } from './scarf-model'
import { publicAsset } from './public-asset'
export type ScarfFeatures = { hands: boolean; face: boolean }
export type ScarfVisionResult = { landmarks: WaterPoint[][]; face?: ScarfFace | null; duration: number }
type Callbacks = {
  progress: () => void
  ready: (available: ScarfFeatures) => void
  result: (data: ScarfVisionResult) => void
  unavailable: () => void
}

/** Inference owns only its worker. Camera tracks stay live through failures/retries. */
export function createScarfVision(callbacks: Callbacks) {
  let worker: Worker | null = null, closed = false, ready = false, busy = false, epoch = 0, attempts = 0
  let timer = 0, frameTimer = 0, next = 0, lastVideo = -1, interval = 75
  function clear() { clearTimeout(timer); clearTimeout(frameTimer) }
  function fail() {
    if (closed) return
    clear(); epoch++; worker?.terminate(); worker = null; ready = busy = false
    if (attempts++ < 1) { callbacks.progress(); timer = window.setTimeout(start, 400) }
    else callbacks.unavailable()
  }
  function start() {
    if (closed) return
    const version = ++epoch
    try {
      const task = new Worker(publicAsset('vision/scarf-vision-worker.js'), { type: 'classic', name: 'Scarf hands and face' }); worker = task
      task.onmessage = event => {
        if (closed || version !== epoch) return
        const data = event.data
        if (data.type === 'ready') { clearTimeout(timer); ready = true; callbacks.ready(data.available) }
        else if (data.type === 'degraded') callbacks.ready(data.available)
        else if (data.type === 'result') { clearTimeout(frameTimer); busy = false; interval = Math.max(65, Math.min(200, data.duration * 1.1)); callbacks.result(data) }
        else if (data.type === 'error') fail()
      }
      task.onerror = event => { event.preventDefault(); if (!closed && version === epoch) fail() }
      timer = window.setTimeout(() => { if (version === epoch) fail() }, 40000)
      task.postMessage({ type: 'init' })
    } catch { fail() }
  }
  start()
  return {
    detect(video: HTMLVideoElement, now: number) {
      if (closed || !ready || busy || !worker || video.readyState < 2 || !video.videoWidth || now < next || video.currentTime === lastVideo) return
      busy = true; next = now + interval; lastVideo = video.currentTime
      const task = worker, version = epoch, scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight))
      frameTimer = window.setTimeout(() => { if (version === epoch) fail() }, 6000)
      void Promise.resolve().then(() => createImageBitmap(video, { resizeWidth: Math.round(video.videoWidth * scale), resizeHeight: Math.round(video.videoHeight * scale), resizeQuality: 'low' })).then(image => {
        if (closed || version !== epoch) { image.close(); return }
        try { task.postMessage({ type: 'frame', image, timestamp: now }, [image]) }
        catch (error) { image.close(); throw error }
      }).catch(() => { if (!closed && version === epoch) fail() })
    },
    close() { closed = true; epoch++; clear(); worker?.terminate(); worker = null; ready = busy = false },
  }
}
