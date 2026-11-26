// The allowance is measured outwards from the silhouette, in camera coordinates.
export const paperCutMargin = (width: number, height: number) => Math.min(width, height) * .015

export function createPaperCutMask(width: number, height: number) {
  const pixels = new ImageData(width, height)
  const alpha = pixels.data
  const stride = width + 2
  const distance = new Float32Array(stride * (height + 2))
  const horizontal = new Uint16Array(width * height)
  // The shared guard lets both distance passes sample contiguous rows.
  const outline = new Uint16Array(distance.length)
  const weight = 81 // Both passes use the same nine-weight kernel.
  const radius = paperCutMargin(width, height)
  const far = radius + 2
  distance.fill(far)
  const contour = 132 * weight // Midpoint of the original 88–176 confidence transition.
  const faint = 88 * weight
  const feather = 1.25
  const solid = radius - feather / 2, clear = radius + feather / 2
  const smooth = (t: number) => t * t * (3 - 2 * t)

  function update(confidence: Uint8Array) {
    // Regularize the confidence before growing the paper allowance. A speck
    // that crosses the threshold would otherwise grow into a visible bump.
    for (let y = 0, i = 0; y < height; y++) {
      const row = y * width
      for (let x = 0; x < width; x++, i++) {
        horizontal[i] = confidence[row + Math.max(0, x - 2)] + confidence[row + Math.min(width - 1, x + 2)] +
          2 * (confidence[row + Math.max(0, x - 1)] + confidence[row + Math.min(width - 1, x + 1)]) + 3 * confidence[i]
      }
    }
    for (let y = 0, i = 0; y < height; y++) {
      const above = Math.max(0, y - 1) * width, below = Math.min(height - 1, y + 1) * width
      const top = Math.max(0, y - 2) * width, bottom = Math.min(height - 1, y + 2) * width
      for (let x = 0, p = (y + 1) * stride + 1; x < width; x++, i++, p++) {
        outline[p] = horizontal[top + x] + horizontal[bottom + x] +
          2 * (horizontal[above + x] + horizontal[below + x]) + 3 * horizontal[i]
      }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0, p = (y + 1) * stride + 1; x < width; x++, p++) {
        const value = outline[p]
        if (value >= contour) { distance[p] = 0; continue }
        const nearestInside = Math.max(outline[p - 1], outline[p + 1], outline[p - stride], outline[p + stride])
        const seed = nearestInside >= contour ? (contour - value) / (nearestInside - value) : far
        distance[p] = Math.min(seed, distance[p - 1] + 1, distance[p - stride] + 1,
          Math.min(distance[p - stride - 1], distance[p - stride + 1]) + Math.SQRT2)
      }
    }
    for (let y = height - 1, i = confidence.length - 1; y >= 0; y--) {
      for (let x = width - 1, p = (y + 1) * stride + width; x >= 0; x--, i--, p--) {
        if (distance[p] === 0 && solid >= 0) { alpha[i * 4 + 3] = 255; continue }
        const d = Math.min(distance[p], distance[p + 1] + 1, distance[p + stride] + 1,
          Math.min(distance[p + stride - 1], distance[p + stride + 1]) + Math.SQRT2)
        distance[p] = d
        if (d <= solid) { alpha[i * 4 + 3] = 255; continue }
        const value = outline[p]
        if (d >= clear && value <= faint) { alpha[i * 4 + 3] = 0; continue }
        const edge = Math.max(0, Math.min(1, .5 + (radius - d) / feather))
        const original = Math.max(0, Math.min(1, (value - faint) / faint))
        alpha[i * 4 + 3] = Math.round(255 * smooth(Math.max(original, edge)))
      }
    }
    return pixels
  }
  return { width, height, update }
}
