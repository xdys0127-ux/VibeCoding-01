/* Synchronized hand and face landmarks from the same mirrored frame. */
let face, hands
const available = { face: false, hands: false }
const failures = { face: 0, hands: 0 }

self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href)
      const files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      const options = name => ({
        baseOptions: { modelAssetPath: new URL(`models/${name}_landmarker.task`, self.location.href).href, delegate: 'CPU' },
        runningMode: 'VIDEO',
      })
      // The task initializers share the MediaPipe runtime and run in sequence.
      try {
        face = await Vision.FaceLandmarker.createFromOptions(files, { ...options('face'), numFaces: 1 })
        available.face = true
      } catch { /* The page can offer a retry while the video remains live. */ }
      try {
        hands = await Vision.HandLandmarker.createFromOptions(files, { ...options('hand'), numHands: 2 })
        available.hands = true
      } catch { /* Pointer input can still use the face model. */ }
      self.postMessage({ type: 'ready', available })
    } catch (error) {
      self.postMessage({ type: 'error', message: String(error) })
    }
    return
  }
  if (data.type !== 'frame') return
  const { image, timestamp } = data
  const start = performance.now()
  const result = { type: 'result', face: null, hands: [], available, duration: 0 }
  const point = ({ x, y }) => ({ x, y })
  function run(name, task, detect) {
    if (!available[name]) return
    try {
      detect()
      failures[name] = 0
    } catch {
      if (++failures[name] >= 3) {
        available[name] = false
        task.close()
      }
    }
  }
  try {
    run('face', face, () => {
      result.face = face.detectForVideo(image, timestamp).faceLandmarks[0]?.map(point) ?? null
    })
    run('hands', hands, () => {
      const detection = hands.detectForVideo(image, timestamp)
      result.hands = detection.landmarks.map((points, i) => ({
        points: points.map(point),
        label: detection.handedness[i]?.[0]?.categoryName ?? '',
      }))
    })
    result.duration = performance.now() - start
    self.postMessage(result)
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error) })
  } finally { image.close() }
}
