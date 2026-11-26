import * as ort from 'onnxruntime-web/wasm'
import mjs from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs?url'
import wasm from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url'
import { publicAsset } from './public-asset'
import { accessories } from './forest-planet-look'

type Landmark = { x: number; y: number }
type Crop = { left: number; top: number; size: number }
const mean = [0.48145466, 0.4578275, 0.40821073],
  std = [0.26862954, 0.26130258, 0.27577711]
function region(frame: HTMLCanvasElement, cx: number, cy: number, size: number): Crop {
  size = Math.min(size, frame.width, frame.height)
  return {
    left: Math.max(0, Math.min(frame.width - size, cx - size / 2)),
    top: Math.max(0, Math.min(frame.height - size, cy - size / 2)),
    size,
  }
}
function prepare(frame: HTMLCanvasElement, crops: Crop[]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 224
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const plane = 224 * 224,
    data = new Float32Array(crops.length * 3 * plane)
  for (const [index, crop] of crops.entries()) {
    ctx.drawImage(frame, crop.left, crop.top, crop.size, crop.size, 0, 0, 224, 224)
    const px = ctx.getImageData(0, 0, 224, 224).data
    for (let ch = 0; ch < 3; ch++)
      for (let i = 0; i < plane; i++)
        data[(index * 3 + ch) * plane + i] = (px[i * 4 + ch] / 255 - mean[ch]) / std[ch]
  }
  return new ort.Tensor('float32', data, [crops.length, 3, 224, 224])
}

// Small studs can occupy only a few pixels in a face crop. Check for a compact
// reflective bead near either earlobe before accepting a weaker image match.
function earHighlight(frame: HTMLCanvasElement, p: Landmark[], faceWidth: number) {
  const ctx = frame.getContext('2d')!,
    rgba = ctx.getImageData(0, 0, frame.width, frame.height).data
  function light(x: number, y: number) {
    const i = (Math.round(y) * frame.width + Math.round(x)) * 4
    return 0.3 * rgba[i] + 0.59 * rgba[i + 1] + 0.11 * rgba[i + 2]
  }
  const r = Math.max(2, faceWidth * 0.027),
    step = Math.max(1, Math.floor(r / 2))
  for (const index of [234, 454]) {
    const side = index === 234 ? -1 : 1,
      cx = p[index].x * frame.width + side * 0.065 * faceWidth,
      cy = p[index].y * frame.height + 0.22 * faceWidth
    for (
      let y = Math.max(r, cy - faceWidth * 0.13);
      y < Math.min(frame.height - r - 1, cy + faceWidth * 0.13);
      y += step
    ) {
      for (
        let x = Math.max(r, cx - faceWidth * 0.085);
        x < Math.min(frame.width - r - 1, cx + faceWidth * 0.085);
        x += step
      ) {
        const center = light(x, y)
        if (center < 162) continue
        let edges = 0
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          if (center - light(x + r * Math.cos(a), y + r * Math.sin(a)) > 39) edges++
        }
        if (edges >= 7) return true
      }
    }
  }
  return false
}
export async function recognizeAccessories(frame: HTMLCanvasElement, p: Landmark[], glassesRim: number) {
  const cx = ((p[234].x + p[454].x) * frame.width) / 2,
    chin = p[152].y * frame.height,
    w = Math.abs(p[234].x - p[454].x) * frame.width,
    h = (p[152].y - p[10].y) * frame.height
  const head = region(frame, cx, chin - h * 0.58, Math.max(w * 1.8, h * 1.43))
  const neckVisible = frame.height - chin > h * 0.24
  const crops = [head]
  if (neckVisible) {
    crops.push(region(frame, cx, chin + h * 0.44, Math.max(w * 1.38, h * 0.97)))
    const visibleDepth = Math.min(frame.height - chin, h * 0.88)
    crops.push(region(frame, cx, chin + visibleDepth * 0.69, Math.max(w * 0.65, visibleDepth * 1.13)))
  }
  ort.env.wasm.numThreads = 1
  ort.env.wasm.wasmPaths = {
    wasm: new URL(wasm, document.baseURI).href,
    mjs: new URL(mjs, document.baseURI).href,
  }
  const session = await ort.InferenceSession.create(
    publicAsset('vision/models/forest-accessories/vision.onnx'),
    { executionProviders: ['wasm'] },
  )
  try {
    const input = prepare(frame, crops)
    const result = await session.run({ pixel_values: input })
    const margins = result.margins.data as Float32Array
    const thresholds = [0.018, 0.023, 0.018, 0.025, 0.024]
    return accessories.filter((item, i) => {
      if (item === '안경' && glassesRim >= 26 && margins[i] > -0.012) return true
      if (item === '귀걸이')
        return margins[i] > 0.002 || (margins[i] > -0.036 && earHighlight(frame, p, w))
      const neck = item === '목걸이' || item === '목도리'
      if (neck && !neckVisible) return false
      if (item === '목걸이') {
        const collar = margins[5 + i],
          pendant = margins[10 + i]
        return (collar > 0.018 && pendant > -0.012) || (collar > -0.005 && pendant > 0.026)
      }
      return margins[(neck ? 5 : 0) + i] > thresholds[i]
    })
  } finally {
    await session.release()
  }
}
