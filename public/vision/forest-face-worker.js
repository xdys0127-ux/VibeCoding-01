/* Optional face alignment for Code Forest. Local, classic MediaPipe worker. */
let face
self.onmessage = async event => {
  if (event.data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href)
      const files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      face = await Vision.FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: new URL('models/face_landmarker.task', self.location.href).href, delegate: 'CPU' },
        runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false,
      })
      self.postMessage({ type: 'ready' })
    } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
    return
  }
  if (event.data.type !== 'frame') return
  const { image, timestamp } = event.data
  try {
    const points = face.detectForVideo(image, timestamp).faceLandmarks[0]
    const point = i => ({ x: points[i].x, y: points[i].y })
    self.postMessage({ type: 'result', face: points ? { chin: point(152), left: point(234), right: point(454), forehead: point(10) } : null })
  } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
  finally { image.close() }
}
