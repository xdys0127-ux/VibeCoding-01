/* Classic script, using the existing matching MediaPipe 1.2.0 IIFE + WASM.
 * Independent from Snow and WaterTouch; never transformed into a module. */
let hands, face, lastFace = -Infinity
const available = { hands: false, face: false }, failures = { hands: 0, face: 0 }
self.onmessage = async event => {
  if (event.data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href)
      const files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      const base = name => ({ modelAssetPath: new URL(`models/${name}`, self.location.href).href, delegate: 'CPU' })
      for (const task of ['hands', 'face']) {
        self.postMessage({ type: 'progress', task })
        try {
          if (task === 'hands') hands = await Vision.HandLandmarker.createFromOptions(files, {
            baseOptions: base('hand_landmarker.task'), runningMode: 'VIDEO', numHands: 2,
            minHandDetectionConfidence: .45, minHandPresenceConfidence: .45, minTrackingConfidence: .5,
          })
          else face = await Vision.FaceLandmarker.createFromOptions(files, {
            baseOptions: base('face_landmarker.task'), runningMode: 'VIDEO', numFaces: 1,
            outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false,
          })
          available[task] = true
        } catch (error) { self.postMessage({ type: 'issue', task, message: String(error) }) }
      }
      self.postMessage({ type: 'ready', available })
    } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
    return
  }
  if (event.data.type !== 'frame') return
  const { image, timestamp } = event.data, start = performance.now()
  const result = { type: 'result', landmarks: [], duration: 0 }
  function failed(task, error) {
    if (++failures[task] >= 3) {
      available[task] = false
      if (task === 'hands') { hands?.close(); hands = null }
      else { face?.close(); face = null; result.face = null }
      self.postMessage({ type: 'degraded', available, message: String(error) })
    }
  }
  try {
    if (hands) {
      try { result.landmarks = hands.detectForVideo(image, timestamp).landmarks; failures.hands = 0 }
      catch (error) { failed('hands', error) }
    }
    if (face && timestamp - lastFace >= 140) {
      lastFace = timestamp
      try {
        const points = face.detectForVideo(image, timestamp).faceLandmarks[0]
        const point = i => ({ x: points[i].x, y: points[i].y })
        result.face = points ? { chin: point(152), left: point(234), right: point(454), forehead: point(10) } : null
        failures.face = 0
      } catch (error) { failed('face', error) }
    }
    result.duration = performance.now() - start
    self.postMessage(result)
  } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
  finally { image.close() }
}
