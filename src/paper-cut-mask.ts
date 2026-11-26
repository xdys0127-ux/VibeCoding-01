// The allowance is measured outwards from the silhouette, in camera coordinates.
export const paperCutMargin = (width: number, height: number) => Math.min(width, height) * .015

export function createPaperCutMask(width: number, height: number) {
  const pixels = new ImageData(width, height)
  const stride = width + 2
  const distance = new Float32Array(stride * (height + 2))
  const radius = paperCutMargin(width, height)
  const far = radius + 2
  const contour = 132 // Midpoint of the original 88–176 confidence transition.
  const feather = 1.25
  const smooth = (t: number) => t * t * (3 - 2 * t)

  function update(confidence: Uint8Array) {
    // A one-pixel guard keeps the distance passes from wrapping between rows.
    distance.fill(far)
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0, p = (y + 1) * stride + 1; x < width; x++, i++, p++) {
        const value = confidence[i]
        if (value >= contour) { distance[p] = 0; continue }
        const nearestInside = Math.max(
          x > 0 ? confidence[i - 1] : 0, x + 1 < width ? confidence[i + 1] : 0,
          y > 0 ? confidence[i - width] : 0, y + 1 < height ? confidence[i + width] : 0,
        )
        if (nearestInside >= contour) distance[p] = (contour - value) / (nearestInside - value)
        distance[p] = Math.min(distance[p], distance[p - 1] + 1, distance[p - stride] + 1,
          Math.min(distance[p - stride - 1], distance[p - stride + 1]) + Math.SQRT2)
      }
    }
    for (let y = height - 1, i = confidence.length - 1; y >= 0; y--) {
      for (let x = width - 1, p = (y + 1) * stride + width; x >= 0; x--, i--, p--) {
        const d = Math.min(distance[p], distance[p + 1] + 1, distance[p + stride] + 1,
          Math.min(distance[p + stride - 1], distance[p + stride + 1]) + Math.SQRT2)
        distance[p] = d
        const edge = Math.max(0, Math.min(1, .5 + (radius - d) / feather))
        const original = Math.max(0, Math.min(1, (confidence[i] - 88) / 88))
        pixels.data[i * 4 + 3] = Math.round(255 * smooth(Math.max(original, edge)))
      }
    }
    return pixels
  }
  return { width, height, update }
}
