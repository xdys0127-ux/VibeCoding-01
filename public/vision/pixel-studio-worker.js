/* Classic worker, using the workshop's version-matched MediaPipe WASM. */
let task, vision, boxTask

async function segmentBox(image, crop, region, keypoint) {
  boxTask ??= Vision.InteractiveSegmenter.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: new URL('models/studio-magic-touch-v2.task', self.location.href).href,
      delegate: 'CPU',
    },
  })
  const model = await boxTask
  const box = {
    left: (region.x - crop.x) / crop.width, right: (region.x + region.width - crop.x) / crop.width,
    top: (region.y - crop.y) / crop.height, bottom: (region.y + region.height - crop.y) / crop.height,
  }
  const strokes = [{ brushMode: 1, point: [keypoint], isCompleted: true }]
  // Background strokes lie outside the box so similar colors inside remain eligible as foreground.
  for (const [a, b] of [
    [[box.left - .06, box.top], [box.left - .06, box.bottom]],
    [[box.right + .06, box.top], [box.right + .06, box.bottom]],
    [[box.left, box.top - .06], [box.right, box.top - .06]],
    [[box.left, box.bottom + .06], [box.right, box.bottom + .06]],
  ]) {
    if ([...a, ...b].some(value => value <= 0 || value >= 1)) continue
    strokes.push({ brushMode: 2, point: [{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }], isCompleted: true })
  }
  model.setImage(image)
  const mask = model.segment(strokes)
  try { return { crop, width: mask.width, height: mask.height, values: new Float32Array(mask.getAsFloat32Array()) } }
  finally { mask.close() }
}
self.onmessage = async ({ data }) => {
  if (data.type === 'init') {
    try {
      importScripts(new URL('vision_bundle.js', self.location.href).href)
      vision = await Vision.FilesetResolver.forVisionTasks(new URL('wasm', self.location.href).href, false)
      task = await Vision.InteractiveSegmenterLegacy.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: new URL('models/studio-magic-touch.tflite', self.location.href).href,
          delegate: 'CPU',
        },
        outputConfidenceMasks: true,
      })
      self.postMessage({ type: 'ready' })
    } catch (error) {
      self.postMessage({ type: 'failed', message: String(error) })
    }
  } else if (data.type === 'segment') {
    const results = []
    let failure, guided = false
    try {
      for (const crop of data.crops) {
        const full = crop.width === data.image.width && crop.height === data.image.height
        const image = full ? data.image : await createImageBitmap(data.image, crop.x, crop.y, crop.width, crop.height)
        try {
          const inset = value => Math.max(.001, Math.min(.999, value))
          const keypoint = {
            x: inset((data.point.x * data.image.width - crop.x) / crop.width),
            y: inset((data.point.y * data.image.height - crop.y) / crop.height),
          }
          task.segment(image, { keypoint }, result => {
            const mask = result.confidenceMasks?.at(-1)
            if (mask) results.push({ crop, width: mask.width, height: mask.height, values: new Float32Array(mask.getAsFloat32Array()) })
          })
          if (data.region && crop === data.crops[0]) {
            try {
              results.push(await segmentBox(image, crop, data.region, keypoint))
              guided = true
            } catch { /* The smaller model still handles the cropped image when guided inference is unavailable. */ }
          }
        } finally { if (!full) image.close() }
      }
    } catch (error) {
      failure = String(error)
    } finally {
      data.image.close()
    }
    if (results.length) self.postMessage({ type: 'mask', id: data.id, results, guided }, results.map(result => result.values.buffer))
    else self.postMessage({ type: 'failed', id: data.id, message: failure })
  }
}
