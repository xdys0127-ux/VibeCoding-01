// Loaded by the Paper Punch classic worker. Foreground confidence stays continuous
// until the renderer cuts the sheet. All geometry is in unmirrored camera space.
class PaperMatte {
  constructor(width, height, detailWidth, detailHeight) {
    this.w = width; this.h = height; this.dw = detailWidth; this.dh = detailHeight
    this.sums = new Float64Array((width + 1) * (height + 1) * 4)
    this.slope = new Float32Array(width * height)
    this.offset = new Float32Array(width * height)
    this.channel = new Uint8Array(width * height)
    this.score = new Float32Array(width * height)
    this.hairQueue = new Int32Array(width * height)
    this.hairVisited = new Uint8Array(width * height)
    this.history = new Uint8Array(detailWidth * detailHeight)
    this.lastTime = -Infinity
  }
  includeHairStrands(confidence, hair, rgb) {
    const { w, h, hairQueue: queue, hairVisited: visited } = this
    visited.fill(0)
    let end = 0
    for (let i = 0; i < hair.length; i++) {
      if (hair[i] >= .32 && confidence[i] >= 120) {
        visited[i] = 1
        queue[end++] = i
      }
    }
    // Trace only thin lines connected to recognized hair. Both flanks must
    // contrast with the centre in the same direction, for light or dark hair.
    const flanks = [2, 2*w, 2*(w+1), 2*(w-1)]
    function isStrand(i) {
      for (const step of flanks) {
        for (let c = 0; c < 3; c++) {
          const value = rgb[4*i+c]
          const a = rgb[4*(i-step)+c] - value, b = rgb[4*(i+step)+c] - value
          if (Math.abs(a-b) < 32 && ((a >= 13 && b >= 13) || (a <= -13 && b <= -13))) return true
        }
      }
      return false
    }
    const neighbors = [-w-1, -w, -w+1, -1, 1, w-1, w, w+1]
    const limit = Math.ceil(Math.min(w,h)*.07)
    let start = 0
    for (let depth = 0; start < end && depth < limit; depth++) {
      const layerEnd = end
      while (start < layerEnd) {
        const i = queue[start++], x = i % w, y = Math.floor(i/w)
        if (x < 3 || y < 3 || x >= w-3 || y >= h-3) continue
        for (const offset of neighbors) {
          const next = i+offset
          if (visited[next]) continue
          const from = 4*i, to = 4*next
          if (Math.max(Math.abs(rgb[from]-rgb[to]), Math.abs(rgb[from+1]-rgb[to+1]),
            Math.abs(rgb[from+2]-rgb[to+2])) > 65) continue
          visited[next] = 1
          if (confidence[next] > 185 || !isStrand(next)) continue
          confidence[next] = Math.max(confidence[next], 201)
          queue[end++] = next
        }
      }
    }
  }
  fitChannel(confidence, small, channel) {
    const { w, h, sums, slope, offset, score } = this
    const stride = (w + 1) * 4, radius = Math.max(2, Math.round(Math.max(w, h) / 85))
    // Integral images give constant-time local means, variance and covariance.
    for (let y = 0, i = 0; y < h; y++) {
      let sumGuide = 0, sumP = 0, sumSquare = 0, sumProduct = 0
      let dst = (y + 1) * stride + 4
      for (let x = 0; x < w; x++, i++, dst += 4) {
        const color = small[i*4 + channel], p = confidence[i]
        sumGuide += color; sumP += p; sumSquare += color*color; sumProduct += color*p
        sums[dst] = sums[dst-stride] + sumGuide
        sums[dst+1] = sums[dst-stride+1] + sumP
        sums[dst+2] = sums[dst-stride+2] + sumSquare
        sums[dst+3] = sums[dst-stride+3] + sumProduct
      }
    }
    for (let y = 0, i = 0; y < h; y++) {
      const y0 = Math.max(0,y-radius), y1 = Math.min(h,y+radius+1)
      for (let x = 0; x < w; x++, i++) {
        const x0 = Math.max(0,x-radius), x1 = Math.min(w,x+radius+1)
        const tl = y0*stride+x0*4, tr = y0*stride+x1*4, bl = y1*stride+x0*4, br = y1*stride+x1*4
        const n = 1 / ((y1-y0)*(x1-x0))
        const mean = k => (sums[br+k]-sums[bl+k]-sums[tr+k]+sums[tl+k])*n
        const color = mean(0), p = mean(1)
        const covariance = mean(3)-color*p
        const variance = Math.max(0,mean(2)-color*color)+60
        const explained = covariance*covariance/variance
        if (channel > 0 && explained <= score[i]) continue
        score[i] = explained
        this.channel[i] = channel
        slope[i] = Math.max(-4,Math.min(4,covariance/variance))
        offset[i] = p - slope[i]*color
      }
    }
  }
  refine(confidence, small, detail, now) {
    const { w, h, dw, dh, slope, offset, channel, history } = this
    // Fit the local channel that best separates paper and subject. This also
    // works when adjacent colours have almost the same brightness.
    for (let c=0;c<3;c++) this.fitChannel(confidence,small,c)
    const bytes = new Uint8Array(dw*dh)
    const prior = now-this.lastTime < 240 ? this.lastGuide : null
    for (let y = 0, i = 0; y < dh; y++) {
      const fy = Math.max(0, (y+.5)*h/dh-.5), y0 = Math.floor(fy), v = fy-y0
      const row = y0*w, nextRow = Math.min(h-1,y0+1)*w
      for (let x = 0; x < dw; x++, i++) {
        const fx = Math.max(0,(x+.5)*w/dw-.5), x0 = Math.floor(fx), u = fx-x0, x1 = Math.min(w-1,x0+1)
        const a=row+x0,b=row+x1,c=nextRow+x0,d=nextRow+x1
        const wa=(1-u)*(1-v), wb=u*(1-v), wc=(1-u)*v, wd=u*v
        const raw = wa*confidence[a]+wb*confidence[b]+wc*confidence[c]+wd*confidence[d]
        const j = i*4
        const guide = wa*(offset[a]+slope[a]*detail[j+channel[a]]) + wb*(offset[b]+slope[b]*detail[j+channel[b]])
          + wc*(offset[c]+slope[c]*detail[j+channel[c]]) + wd*(offset[d]+slope[d]*detail[j+channel[d]])
        // Keep narrow, confident structures even against similar-coloured clothes.
        let value = Math.max(raw-54, Math.min(raw+54, guide))
        if (prior && Math.abs(value-history[i]) < 48) {
          const delta = Math.max(Math.abs(detail[j]-prior[j]),Math.abs(detail[j+1]-prior[j+1]),Math.abs(detail[j+2]-prior[j+2]))
          value += (history[i]-value)*.40*Math.max(0,1-delta/22)
        }
        bytes[i] = Math.max(0,Math.min(255,Math.round(value)))
      }
    }
    history.set(bytes); this.lastGuide = detail; this.lastTime = now
    return { width: dw, height: dh, data: bytes }
  }
}

// Only connect adjacent joints of the same finger. A spread hand keeps its
// negative spaces, and two crossing hands never share a hull.
function handSupport(ctx, hands, w, h) {
  ctx.clearRect(0,0,w,h); ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'
  for (const points of hands) {
    const p = points.map(pt => ({ x: pt.x*w, y: pt.y*h }))
    const palm = Math.hypot(p[5].x-p[17].x,p[5].y-p[17].y)
    ctx.beginPath(); ctx.moveTo(p[0].x,p[0].y)
    for (const k of [1,2,5,9,13,17]) ctx.lineTo(p[k].x,p[k].y)
    ctx.closePath(); ctx.fill()
    for (const first of [1,5,9,13,17]) for (let joint=0; joint<3; joint++) {
      const start=p[first+joint], end=p[first+joint+1]
      ctx.lineWidth = Math.max(1.2,palm*(.235-joint*.043)*(first===17?.78:1))
      ctx.beginPath(); ctx.moveTo(start.x,start.y); ctx.lineTo(end.x,end.y); ctx.stroke()
    }
  }
  const rgba = ctx.getImageData(0,0,w,h).data
  const bytes = new Uint8Array(w*h)
  for (let i=0;i<bytes.length;i++) bytes[i] = rgba[i*4+3]
  return bytes
}

// A supplemental inference can run less often than the body mask. Reuse it for
// a short interval only where the same source pixels still support the detection.
function fuseSupport(base, rgb, evidence, now) {
  if (!evidence) return
  const age = now-evidence.time
  if (age > 230) return
  const old = evidence.rgb, support = evidence.mask
  for (let i=0;i<base.length;i++) {
    if (support[i] <= base[i]) continue
    const j=i*4
    const delta = age ? Math.max(Math.abs(rgb[j]-old[j]),Math.abs(rgb[j+1]-old[j+1]),Math.abs(rgb[j+2]-old[j+2])) : 0
    const weight = Math.max(0,1-delta/28)*Math.min(1,(230-age)/75)
    base[i] += Math.round((support[i]-base[i])*weight)
  }
}
