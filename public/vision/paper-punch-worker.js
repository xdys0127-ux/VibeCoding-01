// The returned photograph is the exact frame that produced the cut, even when
// the camera is faster than inference. The main thread releases it after drawing.
let files, segmenter, pose, hands, input, detail, handLayer, matte, poseEvidence, handEvidence
let slowFrames = 0, profile = -1, lastPose = -Infinity, lastHand = -Infinity
const modelUrl = file => new URL('models/' + file, self.location.href).href
const profiles = [
  ['paper-selfie-multiclass.tflite', 'CPU'],
  ['paper-selfie-multiclass.tflite', 'GPU'],
  ['selfie_segmenter.tflite', 'CPU'],
]
async function nextProfile(probe) {
  segmenter?.close(); segmenter = null; slowFrames = 0
  while (++profile < profiles.length) {
    const [model, delegate] = profiles[profile]
    try {
      segmenter = await Vision.ImageSegmenter.createFromOptions(files, {
        baseOptions: { modelAssetPath: modelUrl(model), delegate },
        runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false,
      })
      if (probe) segmenter.segmentForVideo(probe, 1, () => {})
      return
    } catch (error) {
      segmenter?.close(); segmenter = null
      if (profile === profiles.length - 1) throw error
    }
  }
}
function buffer(w, h) {
  return new OffscreenCanvas(w,h).getContext('2d', { willReadFrequently: true })
}
// Sample the existing face class before the model releases its confidence buffer.
function faceRegions(mask) {
  const width = Math.min(64, mask.width), height = Math.min(64, mask.height)
  const values = mask.getAsFloat32Array(), data = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    const row = Math.floor((y + .5) * mask.height / height) * mask.width
    for (let x = 0; x < width; x++) {
      if (values[row + Math.floor((x + .5) * mask.width / width)] > .55) data[y * width + x] = 255
    }
  }
  return { width, height, data }
}
function unionPoses(result, w, h) {
  const masks = result.segmentationMasks || []
  if (!masks.length) return null
  const bytes = new Uint8Array(w*h)
  for (const m of masks) {
    const confidence = m.getAsFloat32Array(), sameSize = m.width === w && m.height === h
    for (let y=0,i=0;y<h;y++) {
      const row = Math.floor(y*m.height/h)*m.width
      for (let x=0;x<w;x++,i++) {
        const p = confidence[sameSize ? i : row+Math.floor(x*m.width/w)]
        const support = Math.min(236,Math.round((p-.26)*330))
        if (support > bytes[i]) bytes[i] = support
      }
    }
  }
  return bytes
}
function updateDetails(image, now, rgb, w, h) {
  let landmarks = []
  // Alternate the optional models if both are due, so one expensive frame
  // does not have to run all three networks.
  const poseDue = pose && now-lastPose >= 100
  if (hands && now-lastHand >= 65 && (!poseDue || lastHand < lastPose)) {
    lastHand = now
    try {
      landmarks = hands.detectForVideo(image,now).landmarks
      handEvidence = landmarks.length ? { mask: handSupport(handLayer,landmarks,w,h), rgb, time: now } : null
    } catch { hands.close(); hands = handEvidence = null }
  } else if (poseDue) {
    lastPose = now; poseEvidence = null
    try {
      pose.detectForVideo(input.canvas,now,result => {
        const mask = unionPoses(result,w,h)
        if (mask) {
          const shoulders = result.landmarks.map(points => ({
            x: (points[11].x + points[12].x) / 2,
            y: (points[11].y + points[12].y) / 2,
          }))
          poseEvidence = { mask, rgb, time: now, shoulders }
        }
      })
    } catch { pose.close(); pose = null }
  }
  return landmarks
}
self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href, new URL('paper-matte.js', self.location.href).href)
      files = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      self.postMessage({ type: 'progress', task: 'body' })
      // Pay the first-inference cost here, without opening a camera.
      const probe = buffer(256, 192)
      probe.fillRect(0, 0, 256, 192)
      await nextProfile(probe.canvas)
      // Missing auxiliary models must leave the live person cut available.
      self.postMessage({ type: 'progress', task: 'pose' })
      try {
        pose = await Vision.PoseLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: modelUrl('pose_landmarker_lite.task'), delegate: 'CPU' },
          runningMode: 'VIDEO', numPoses: 4, outputSegmentationMasks: true,
        })
        pose.detectForVideo(probe.canvas, 1, () => {})
      } catch { pose?.close(); pose = null }
      self.postMessage({ type: 'progress', task: 'hands' })
      try {
        hands = await Vision.HandLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: modelUrl('hand_landmarker.task'), delegate: 'CPU' },
          runningMode: 'VIDEO', numHands: 4, minHandDetectionConfidence: .45,
        })
        hands.detectForVideo(probe.canvas, 1)
      } catch { hands?.close(); hands = null }
      self.postMessage({ type: 'ready', available: { body: true, face: false, hands: false } })
    } catch (error) { self.postMessage({ type: 'error', message: String(error) }) }
    return
  }
  if (data.type === 'reset-input') {
    matte = poseEvidence = handEvidence = null
    slowFrames = 0
    return
  }
  if (data.type !== 'frame') return
  const { image, timestamp } = data, start = performance.now()
  try {
    const longest = Math.max(image.width,image.height)
    const scale = Math.min(1,448/longest), detailScale = Math.min(1,(profile === 2 ? 640 : 832)/longest)
    const w = Math.max(1,Math.round(image.width*scale)), h = Math.max(1,Math.round(image.height*scale))
    const dw = Math.max(1,Math.round(image.width*detailScale)), dh = Math.max(1,Math.round(image.height*detailScale))
    if (!matte || matte.w !== w || matte.h !== h || matte.dw !== dw || matte.dh !== dh) {
      input = buffer(w,h); detail = buffer(dw,dh); handLayer = buffer(w,h)
      matte = new PaperMatte(w,h,dw,dh)
      poseEvidence = handEvidence = null
      lastPose = lastHand = -Infinity
    }
    input.drawImage(image,0,0,w,h); detail.drawImage(image,0,0,dw,dh)
    const rgb = input.getImageData(0,0,w,h).data
    let confidence, faces
    const inferenceStart = performance.now()
    segmenter.segmentForVideo(input.canvas, timestamp, result => {
      // With the multiclass model, everything except background belongs to
      // the people (including clothing, hair and accessories).
      const multi = profile < 2, masks = result.confidenceMasks
      const m = multi ? masks[0] : masks[masks.length - 1]
      const values = m.getAsFloat32Array(), bytes = new Uint8Array(values.length)
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.round((multi ? 1 - values[i] : values[i]) * 255)
      if (multi && masks[1]) matte.includeHairStrands(bytes, masks[1].getAsFloat32Array(), rgb)
      if (multi && masks[3]) faces = faceRegions(masks[3])
      confidence = bytes
    })
    if (!confidence || confidence.length !== w*h) throw new Error('Missing silhouette')
    const baseTime = performance.now()-inferenceStart
    const landmarks = updateDetails(image,timestamp,rgb,w,h)
    fuseSupport(confidence,rgb,poseEvidence,timestamp)
    fuseSupport(confidence,rgb,handEvidence,timestamp)
    const mask = matte.refine(confidence,rgb,detail.getImageData(0,0,dw,dh).data,timestamp)
    if (faces) mask.faces = faces
    if (poseEvidence && timestamp - poseEvidence.time < 450) mask.shoulders = poseEvidence.shoulders
    const duration = performance.now()-start
    slowFrames = baseTime > 100 ? slowFrames + 1 : 0
    // Finish switching before acknowledging this frame so another inference
    // cannot race model initialization on a slow phone.
    if (slowFrames >= 5 && profile < profiles.length - 1) await nextProfile()
    self.postMessage({ type: 'result', mask, bodyFrame: image, duration, landmarks, labels: [] }, [image, mask.data.buffer])
  } catch (error) {
    if (profile < profiles.length - 1) {
      try {
        await nextProfile()
        self.postMessage({ type: 'result', duration: 0, landmarks: [], labels: [] })
      } catch (cause) { self.postMessage({ type: 'error', message: String(cause) }) }
    } else { self.postMessage({ type: 'error', message: String(error) }) }
  } finally { image.close() }
}
