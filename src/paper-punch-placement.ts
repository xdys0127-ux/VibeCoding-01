type Stamp = { x: number; y: number; radius: number }

// Measure the finished silhouette in panel coordinates, including the paper
// allowance, joined groups, camera crop and mirror. Never read the camera RGB.
export function createPunchPlacement() {
  const grid = document.createElement('canvas')
  const ctx = grid.getContext('2d', { willReadFrequently: true })!
  let distance = new Uint16Array(0), cell = 1, width = 0, height = 0
  const placed: Stamp[] = []

  function measure(silhouette: HTMLCanvasElement) {
    width = silhouette.width; height = silhouette.height
    cell = Math.max(2, Math.max(width, height) / 144)
    const cols = Math.ceil(width / cell), rows = Math.ceil(height / cell)
    if (grid.width !== cols || grid.height !== rows || !distance.length) {
      grid.width = cols; grid.height = rows
      distance = new Uint16Array(cols * rows)
    }
    placed.length = 0
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(silhouette, 0, 0, width / cell, height / cell)
    const pixels = ctx.getImageData(0, 0, cols, rows).data
    // Chessboard distance lower-bounds the available circular clearance.
    for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < cols; x++, i++) {
      let d = pixels[i * 4 + 3] > 12 ? 0 : 1000
      if (x) d = Math.min(d, distance[i-1] + 1)
      if (y) {
        d = Math.min(d, distance[i-cols] + 1)
        if (x) d = Math.min(d, distance[i-cols-1] + 1)
        if (x+1 < cols) d = Math.min(d, distance[i-cols+1] + 1)
      }
      distance[i] = d
    }
    for (let y = rows-1, i = distance.length-1; y >= 0; y--) for (let x = cols-1; x >= 0; x--, i--) {
      let d = distance[i]
      if (x+1 < cols) d = Math.min(d, distance[i+1] + 1)
      if (y+1 < rows) {
        d = Math.min(d, distance[i+cols] + 1)
        if (x) d = Math.min(d, distance[i+cols-1] + 1)
        if (x+1 < cols) d = Math.min(d, distance[i+cols+1] + 1)
      }
      distance[i] = d
    }
  }

  function place(targetX: number, targetY: number, radius: number, overlap: boolean, clearance: number, minRadius: number) {
    const short = Math.min(width, height), gap = Math.max(2, short * .014)
    const minDistance = overlap ? 1 : Math.ceil((minRadius + gap) / cell) + 1
    const maxDistance = overlap ? 1 : 1 + Math.ceil((radius + gap + clearance + short * .025) / cell)
    const search = short * (minRadius < radius ? .7 : .32) + radius, margin = minRadius + gap
    const left = Math.max(0, Math.ceil((Math.max(margin, targetX-search)) / cell - .5))
    const right = Math.min(grid.width-1, Math.floor(Math.min(width-margin, targetX+search) / cell - .5))
    const top = Math.max(0, Math.ceil(Math.max(margin, targetY-search) / cell - .5))
    const bottom = Math.min(grid.height-1, Math.floor(Math.min(height-margin, targetY+search) / cell - .5))
    let best: Stamp | undefined, bestScore = Infinity
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const i = y * grid.width + x, d = distance[i]
      if (d < minDistance || d > maxDistance) continue
      let px = (x + .5) * cell, py = (y + .5) * cell
      if (overlap) {
        // Put the die center on a shared foreground/background edge.
        if (x > 0 && !distance[i-1]) px -= cell / 2
        else if (x+1 < grid.width && !distance[i+1]) px += cell / 2
        else if (y > 0 && !distance[i-grid.width]) py -= cell / 2
        else if (y+1 < grid.height && !distance[i+grid.width]) py += cell / 2
        else continue
      }
      const frameRoom = Math.min(px, width-px, py, height-py) - gap
      const bodyRoom = (d-1)*cell - gap
      const fitted = Math.min(radius, frameRoom, overlap ? radius : bodyRoom)
      if (fitted < minRadius) continue
      // Keep the accent as large as the available paper allows. Satellites
      // alternate between hugging the cut and standing a little farther out.
      const depthError = overlap ? 0 : bodyRoom - fitted - clearance
      const score = (px-targetX)**2 + (py-targetY)**2 + depthError**2 + 24*(radius-fitted)**2
      if (score >= bestScore || placed.some(p => (px-p.x)**2 + (py-p.y)**2 < (p.radius+fitted+gap)**2)) continue
      best = { x: px, y: py, radius: fitted }; bestScore = score
    }
    if (best) placed.push(best)
    return best
  }
  return { measure, place }
}
