import type { RubberLandmarks, RubberPoint } from './rubber-face-model'
import { publicAsset } from './public-asset'

export type RubberFeatures = { face: boolean; hands: boolean }
type Frame = { face: RubberPoint[] | null; hands: RubberLandmarks[]; available: RubberFeatures; duration: number }
type Callbacks = {
  loading: () => void
  ready: (available: RubberFeatures) => void
  result: (result: Frame, aspect: number) => void
  unavailable: () => void
}

export function createRubberVision(callbacks: Callbacks) {
  const input = document.createElement('canvas')
  const context = input.getContext('2d')!
  let worker: Worker | null = null, closed = false, ready = false, busy = false, retried = false
  let timer = 0, lastVideo = -1, next = 0, interval = 46, inputAspect = 1

  function fail() {
    clearTimeout(timer)
    worker?.terminate()
    worker = null
    ready = busy = false
    if (closed) return
    if (retried) callbacks.unavailable()
    else {
      retried = true
      callbacks.loading()
      timer = window.setTimeout(start, 300)
    }
  }

  function start() {
    try {
      const task = new Worker(publicAsset('vision/rubber-face-worker.js'), { type: 'classic', name: 'Rubber face and hands' })
      worker = task
      task.onmessage = ({ data }) => {
        if (task !== worker) return
        clearTimeout(timer)
        if (data.type === 'ready') {
          ready = data.available.face
          callbacks.ready(data.available)
        } else if (data.type === 'result') {
          busy = false
          ready = data.available.face
          interval = Math.max(46, Math.min(180, data.duration * 1.15))
          callbacks.result(data, inputAspect)
        } else if (data.type === 'error') fail()
      }
      task.onerror = event => { event.preventDefault(); if (task === worker) fail() }
      timer = window.setTimeout(fail, 35000)
      task.postMessage({ type: 'init' })
    } catch { fail() }
  }
  start()

  return {
    detect(video: HTMLVideoElement, now: number) {
      const task = worker
      if (!task || !ready || busy || now < next || video.readyState < 2 || !video.videoWidth || video.currentTime === lastVideo) return
      busy = true
      lastVideo = video.currentTime
      next = now + interval
      timer = window.setTimeout(fail, 5000)
      try {
        inputAspect = video.videoWidth / video.videoHeight
        const scale = Math.min(1, 512 / Math.max(video.videoWidth, video.videoHeight))
        const width = Math.max(1, Math.round(video.videoWidth * scale)), height = Math.max(1, Math.round(video.videoHeight * scale))
        if (input.width !== width || input.height !== height) {
          input.width = width
          input.height = height
        }
        context.setTransform(-1, 0, 0, 1, width, 0)
        context.drawImage(video, 0, 0, width, height)
        void createImageBitmap(input)
          .then(image => {
            if (task !== worker) { image.close(); return }
            try { task.postMessage({ type: 'frame', image, timestamp: now }, [image]) }
            catch (error) { image.close(); throw error }
          }).catch(() => { if (task === worker) fail() })
      } catch { fail() }
    },
    close() {
      closed = true
      clearTimeout(timer)
      worker?.terminate()
      worker = null
    },
  }
}
