import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { WaterPoint } from './water-touch-tracking'
import { publicAsset } from './public-asset'

type HandDetection = { landmarks: WaterPoint[][]; labels: string[]; duration: number }
type Callbacks = {
  ready: () => void
  result: (data: HandDetection) => void
  recovering: () => void
  unavailable: () => void
}

/** Inference has its own lifecycle: a failed task never owns or stops a camera. */
export function createWaterHandDetector(callbacks: Callbacks) {
  let worker: Worker | null = null, model: HandLandmarker | null = null
  let closed = false, ready = false, busy = false, fallback = false, revision = 0
  let timer = 0, frameTimer = 0, lastFrame = -1, lastDetection = -Infinity, interval = 55, failures = 0
  function clearTimers() { clearTimeout(timer); clearTimeout(frameTimer) }
  function unavailable() {
    if (closed) return
    clearTimers(); ready = busy = false
    worker?.terminate(); worker = null; model?.close(); model = null
    callbacks.unavailable()
  }
  function accept(data: HandDetection) {
    clearTimeout(frameTimer); busy = false; failures = 0
    interval = Math.max(fallback ? 90 : 50, Math.min(200, data.duration * (fallback ? 1.5 : 1.15)))
    callbacks.result(data)
  }
  async function fallbackToMainThread() {
    if (closed || fallback) return
    fallback = true; revision++; ready = busy = false; clearTimers()
    worker?.terminate(); worker = null
    callbacks.recovering()
    const version = revision
    let local: HandLandmarker | undefined
    timer = window.setTimeout(() => { if (!closed && version === revision) unavailable() }, 30000)
    try {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      if (closed || version !== revision) return
      const files = await FilesetResolver.forVisionTasks(publicAsset('vision/wasm'), false)
      if (closed || version !== revision) return
      local = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: publicAsset('vision/models/hand_landmarker.task'), delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
      })
      if (closed || version !== revision) { local.close(); return }
      clearTimeout(timer); model = local; ready = true; lastFrame = -1; lastDetection = -Infinity
      callbacks.ready()
    } catch { local?.close(); if (!closed && version === revision) unavailable() }
  }
  function startWorker() {
    try {
      // A public classic script avoids Vite adding `export {}` to a classic worker.
      const task = new Worker(publicAsset('vision/water-hand-worker.js'), { type: 'classic', name: 'WaterTouch hands' })
      worker = task
      task.onmessage = event => {
        if (closed || task !== worker) return
        const data = event.data
        if (data.type === 'ready') {
          clearTimeout(timer); ready = true; callbacks.ready()
        } else if (data.type === 'result') accept(data as HandDetection)
        else if (data.type === 'frame-error') {
          clearTimeout(frameTimer); busy = false
          if (++failures >= 3) void fallbackToMainThread()
        } else if (data.type === 'error') void fallbackToMainThread()
      }
      task.onerror = event => { event.preventDefault(); if (!closed && task === worker) void fallbackToMainThread() }
      timer = window.setTimeout(() => { if (!closed && !ready) void fallbackToMainThread() }, 12000)
      task.postMessage({ type: 'init' })
    } catch { void fallbackToMainThread() }
  }
  startWorker()
  return {
    detect(video: HTMLVideoElement, now: number) {
      if (closed || !ready || busy || video.readyState < 2 || !video.videoWidth || now - lastDetection < interval || video.currentTime === lastFrame) return
      busy = true; lastDetection = now; lastFrame = video.currentTime
      if (model) {
        try {
          const start = performance.now(), result: HandLandmarkerResult = model.detectForVideo(video, now)
          accept({ landmarks: result.landmarks, labels: result.handedness.map(hand => hand[0]?.categoryName ?? ''), duration: performance.now() - start })
        } catch { busy = false; if (++failures >= 3) unavailable() }
        return
      }
      const task = worker, version = revision
      if (!task) { busy = false; return }
      const scale = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight))
      frameTimer = window.setTimeout(() => { if (!closed && version === revision) void fallbackToMainThread() }, 4000)
      void Promise.resolve().then(() => createImageBitmap(video, { resizeWidth: Math.max(1, Math.round(video.videoWidth * scale)), resizeHeight: Math.max(1, Math.round(video.videoHeight * scale)), resizeQuality: 'low' })).then(image => {
        if (closed || version !== revision || task !== worker) { image.close(); return }
        try { task.postMessage({ type: 'frame', image, timestamp: now }, [image]) }
        catch (error) { image.close(); throw error }
      }).catch(() => { if (!closed && version === revision) void fallbackToMainThread() })
    },
    close() {
      closed = true; revision++; clearTimers(); ready = busy = false
      worker?.terminate(); worker = null; model?.close(); model = null
    },
  }
}
