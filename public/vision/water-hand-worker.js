/* Classic worker: served unchanged in development and production.
 * MediaPipe 1.2.0's WASM loader uses importScripts, so this file deliberately
 * contains no module imports/exports and does not pass through TS transpilation. */
let landmarker
self.onmessage = async event => {
  if (event.data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href)
      const files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      landmarker = await Vision.HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: new URL('models/hand_landmarker.task', self.location.href).href, delegate: 'CPU' },
        runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5,
      })
      self.postMessage({ type: 'ready' })
    } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
  } else if (event.data.type === 'frame') {
    const image = event.data.image
    try {
      if (!landmarker) throw new Error('Hand landmarker is not ready')
      const start = performance.now(), result = landmarker.detectForVideo(image, event.data.timestamp)
      self.postMessage({ type: 'result', landmarks: result.landmarks, labels: result.handedness.map(hand => hand[0]?.categoryName ?? ''), duration: performance.now() - start })
    } catch (error) { self.postMessage({ type: 'frame-error', message: String(error) }) }
    finally { image.close() }
  }
}
