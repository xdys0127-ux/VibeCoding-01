/* Served as an unchanged classic script: MediaPipe's local WASM loader uses
 * importScripts. No TypeScript/module transform belongs in this entry point. */
let hands, segmenter, face, lastBody = -Infinity, lastFace = -Infinity, mouthInterval = 180
const available = { hands: false, body: false, face: false }
async function initialize(tasks = ['body', 'hands', 'face']) {
  importScripts(new URL('vision_bundle.js', self.location.href).href)
  const files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
  const base = file => ({ modelAssetPath: new URL(`models/${file}`, self.location.href).href, delegate: 'CPU' })
  for (const task of tasks) {
    self.postMessage({ type: 'progress', task })
    try {
      if (task === 'body') segmenter = await Vision.ImageSegmenter.createFromOptions(files, { baseOptions: base('selfie_segmenter.tflite'), runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false })
      if (task === 'hands') hands = await Vision.HandLandmarker.createFromOptions(files, { baseOptions: base('hand_landmarker.task'), runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5 })
      if (task === 'face') face = await Vision.FaceLandmarker.createFromOptions(files, { baseOptions: base('face_landmarker.task'), runningMode: 'VIDEO', numFaces: 1, minFaceDetectionConfidence: .5, minFacePresenceConfidence: .5, minTrackingConfidence: .5, outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false })
      available[task] = true
    } catch (error) { self.postMessage({ type: 'issue', task, message: String(error) }) }
  }
  self.postMessage({ type: 'ready', available })
}
self.onmessage = async event => {
  if (event.data.type === 'init') {
    if (Number.isFinite(event.data.mouthInterval)) mouthInterval = Math.max(75, event.data.mouthInterval)
    try { await initialize(event.data.tasks) }
    catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
    return
  }
  if (event.data.type !== 'frame') return
  const image = event.data.image, now = event.data.timestamp, start = performance.now()
  const output = { type: 'result', landmarks: [], labels: [], duration: 0 }, transfers = []
  try {
    if (hands) {
      try {
        const result = hands.detectForVideo(image, now)
        output.landmarks = result.landmarks; output.labels = result.handedness.map(hand => hand[0]?.categoryName || '')
      } catch (error) { self.postMessage({ type: 'issue', task: 'hands', message: String(error) }) }
    }
    if (segmenter && now - lastBody >= 115) {
      lastBody = now
      try {
        segmenter.segmentForVideo(image, now, result => {
          const masks = result.confidenceMasks || [], mask = masks[masks.length > 1 ? masks.length - 1 : 0]
          if (!mask) return
          const probabilities = mask.getAsFloat32Array(), bytes = new Uint8Array(probabilities.length)
          for (let i = 0; i < bytes.length; i++) bytes[i] = Math.max(0, Math.min(255, Math.round(probabilities[i] * 255)))
          output.mask = { width: mask.width, height: mask.height, data: bytes }
          transfers.push(bytes.buffer)
        })
      } catch (error) { self.postMessage({ type: 'issue', task: 'body', message: String(error) }) }
    }
    if (face && now - lastFace >= mouthInterval) {
      lastFace = now
      try {
        const points = face.detectForVideo(image, now).faceLandmarks[0]
        const point = index => ({ x: points[index].x, y: points[index].y })
        output.mouth = points ? { upper: point(13), lower: point(14), left: point(78), right: point(308) } : null
      } catch (error) { self.postMessage({ type: 'issue', task: 'face', message: String(error) }) }
    }
    output.duration = performance.now() - start
    self.postMessage(output, transfers)
  } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
  finally { image.close() }
}
