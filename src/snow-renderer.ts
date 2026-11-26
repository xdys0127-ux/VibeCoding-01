import type { SnowWorld } from './snow-world'
import type { SnowFog } from './snow-fog'
import type { SnowPointer } from './snow-gestures'

function cloudTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 260
  const ctx = canvas.getContext('2d')!, gradient = ctx.createLinearGradient(0, 30, 0, 230)
  gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.5, '#f5f9fd'); gradient.addColorStop(1, '#bfcee0')
  ctx.shadowColor = '#3b526136'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8
  ctx.beginPath(); ctx.ellipse(242, 173, 207, 54, 0, 0, Math.PI * 2)
  for (const [x, y, r] of [[110, 147, 66], [178, 112, 75], [262, 93, 79], [339, 133, 72], [391, 166, 42]]) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2) }
  ctx.fillStyle = gradient; ctx.fill(); ctx.shadowBlur = 0; ctx.shadowOffsetY = 0
  ctx.globalAlpha = .34; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(260, 93, 70, Math.PI * 1.12, Math.PI * 1.7); ctx.stroke()
  return canvas
}

export function createSnowRenderer(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: false })!
  const cloud = cloudTexture(), mask = document.createElement('canvas'), mist = document.createElement('canvas')
  const maskCtx = mask.getContext('2d')!, mistCtx = mist.getContext('2d')!
  let width = 1, height = 1, ratio = 1, lastFog = -100, fogVisible = false
  function background(target: CanvasRenderingContext2D, w: number, h: number, video: HTMLVideoElement | null) {
    if (video && video.readyState >= 2 && video.videoWidth) {
      const scale = Math.max(w / video.videoWidth, h / video.videoHeight), dw = video.videoWidth * scale, dh = video.videoHeight * scale
      target.save(); target.translate(w, 0); target.scale(-1, 1); target.drawImage(video, (w - dw) / 2, (h - dh) / 2, dw, dh); target.restore()
    } else {
      const gradient = target.createLinearGradient(0, 0, w * .8, h)
      gradient.addColorStop(0, '#233b56'); gradient.addColorStop(.55, '#617c96'); gradient.addColorStop(1, '#b6c5d0')
      target.fillStyle = gradient; target.fillRect(0, 0, w, h)
      const glow = target.createRadialGradient(w * .7, h * .25, 0, w * .7, h * .25, h * .65)
      glow.addColorStop(0, '#d6e6f125'); glow.addColorStop(1, '#d6e6f100'); target.fillStyle = glow; target.fillRect(0, 0, w, h)
    }
  }
  function sphere(x: number, y: number, radius: number) {
    if (radius < .1) return
    const gradient = ctx.createRadialGradient(x - radius * .32, y - radius * .42, radius * .05, x, y, radius)
    gradient.addColorStop(0, '#ffffff'); gradient.addColorStop(.55, '#f2f8ff'); gradient.addColorStop(1, '#c7d9e9')
    ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#b4cadb70'; ctx.lineWidth = .75; ctx.stroke()
  }
  function fogLayer(world: SnowWorld, fog: SnowFog, video: HTMLVideoElement | null) {
    if (world.time - lastFog >= .05) {
      lastFog = world.time
      fogVisible = fog.amount > .12
      if (fogVisible) {
        if (mask.width !== fog.cols || mask.height !== fog.rows) { mask.width = fog.cols; mask.height = fog.rows }
        maskCtx.putImageData(new ImageData(fog.pixels(), fog.cols, fog.rows), 0, 0)
        mistCtx.clearRect(0, 0, mist.width, mist.height)
        mistCtx.globalCompositeOperation = 'source-over'; mistCtx.filter = 'blur(9px) saturate(.7) brightness(1.15)'
        background(mistCtx, mist.width, mist.height, video); mistCtx.filter = 'none'
        mistCtx.globalCompositeOperation = 'destination-in'; mistCtx.drawImage(mask, 0, 0, mist.width, mist.height)
        mistCtx.globalCompositeOperation = 'source-atop'; mistCtx.fillStyle = '#f3faff55'; mistCtx.fillRect(0, 0, mist.width, mist.height)
        mistCtx.globalCompositeOperation = 'source-over'
      }
    }
    if (fogVisible) ctx.drawImage(mist, 0, 0, width, height)
  }
  function render(video: HTMLVideoElement | null, world: SnowWorld, fog: SnowFog, pointers: SnowPointer[]) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0); ctx.imageSmoothingEnabled = true
    background(ctx, width, height, video); fogLayer(world, fog, video)
    const groundY = world.groundAt(0), groundFill = ctx.createLinearGradient(0, groundY, 0, height)
    groundFill.addColorStop(0, '#f7fbff'); groundFill.addColorStop(1, '#dceaf7')
    ctx.fillStyle = groundFill; ctx.fillRect(0, groundY, width, height - groundY)
    // Resting snow is a joined layer, including on shoulders. Only snow that
    // is still in the air is drawn as individual flakes.
    ctx.beginPath()
    for (let y = 0; y < world.floorRow; y++) for (let x = 0; x < world.cols; x++) {
      if (!world.snow[y * world.cols + x]) continue
      const start = x
      while (x + 1 < world.cols && world.snow[y * world.cols + x + 1]) x++
      ctx.rect(start * world.cell, y * world.cell, (x - start + 1) * world.cell + .25, world.cell + .25)
    }
    ctx.fillStyle = '#f5faff'; ctx.fill()
    for (const ball of world.balls) {
      ctx.save(); ctx.translate(ball.x, ball.y); ctx.rotate(ball.angle); sphere(0, 0, ball.radius)
      ctx.strokeStyle = '#b4ccdd5e'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(-ball.radius * .12, 0, ball.radius * .64, -.8, 1.9); ctx.stroke(); ctx.restore()
    }
    for (const man of world.snowmen) {
      const age = world.time - man.born, t = 1 - Math.exp(-age * 7), r = man.radius
      const pokeAge = world.time - man.lastPoke, shake = pokeAge < .65 ? Math.sin(pokeAge * 36) * Math.exp(-pokeAge * 6) * r * .08 : 0
      const x = man.x + shake, bodyR = r * (1 - .18 * t), by = man.baseY - bodyR
      const headR = r * .56 * t, hy = by + (man.baseY - r * 2.02 - by) * t
      if (t > .5) {
        ctx.strokeStyle = '#654a43'; ctx.lineWidth = Math.max(1.4, r * .055); ctx.lineCap = 'round'
        for (const sign of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(x + sign * bodyR * .68, by - bodyR * .12); ctx.lineTo(x + sign * r * 1.36, by - r * .55)
          ctx.moveTo(x + sign * r * 1.16, by - r * .4); ctx.lineTo(x + sign * r * 1.19, by - r * .72); ctx.stroke()
        }
      }
      sphere(x, by, bodyR); sphere(x, hy, headR)
      if (t > .65) {
        ctx.fillStyle = '#ba5265'; ctx.beginPath(); ctx.roundRect(x - headR * .9, hy + headR * .65, headR * 1.8, r * .18, r * .07); ctx.fill()
        ctx.save(); ctx.translate(x + headR * .45, hy + headR * .75); ctx.rotate(-.14); ctx.fillRect(0, 0, r * .18, r * .5); ctx.restore()
        ctx.fillStyle = '#2c3c50'
        for (const sign of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sign * headR * .3, hy - headR * .1, Math.max(1.4, r * .045), 0, Math.PI * 2); ctx.fill() }
        ctx.fillStyle = '#da9251'; ctx.beginPath(); ctx.moveTo(x, hy + headR * .05); ctx.lineTo(x + headR * .62, hy + headR * .16); ctx.lineTo(x, hy + headR * .27); ctx.fill()
        ctx.strokeStyle = '#526274'; ctx.lineWidth = Math.max(1, r * .025); ctx.beginPath(); ctx.arc(x, hy + headR * .08, headR * .38, .35, Math.PI - .35); ctx.stroke()
        ctx.fillStyle = '#425466'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, by - bodyR * .25 + i * bodyR * .4, Math.max(1.3, r * .05), 0, Math.PI * 2); ctx.fill() }
        if (man.touches) for (let i = 0; i < 3; i++) { ctx.fillStyle = i < man.touches ? '#d68f9b' : '#eaf5ffb0'; ctx.beginPath(); ctx.arc(x + (i - 1) * 7, hy - headR - 10, 2, 0, Math.PI * 2); ctx.fill() }
      }
    }
    ctx.fillStyle = '#ffffffec'; ctx.beginPath()
    for (const flake of world.flakes) { ctx.moveTo(flake.x + flake.radius, flake.y); ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2) }
    ctx.fill()
    for (const c of world.clouds) {
      const touch = Math.max(0, c.flash - world.time), scale = 1 + Math.sin(touch * Math.PI / .65) * .055
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(scale, scale); ctx.globalAlpha = .96
      ctx.drawImage(cloud, -c.width * .59, -c.height * .7, c.width * 1.18, c.height * 1.4)
      if (c.until > world.time) {
        ctx.fillStyle = '#ecf7ffb0'
        for (let i = 0; i < 3; i++) { const xx = (i - 1) * c.width * .23, yy = c.height * .36 + ((world.time * 11 + i * 6) % 19); ctx.beginPath(); ctx.arc(xx, yy, 1.5, 0, Math.PI * 2); ctx.fill() }
      }
      ctx.restore()
    }
    for (const pointer of pointers) {
      const x = pointer.x * width, y = pointer.y * height
      ctx.strokeStyle = '#dcf5ffcf'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = '#f5ffffdc'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill()
    }
  }
  return { render, resize(w: number, h: number) {
    width = Math.max(1, w); height = Math.max(1, h); ratio = Math.min(devicePixelRatio || 1, width < 760 ? 1.25 : 1.5)
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
    const scale = Math.min(1, 800 / width); mist.width = Math.round(width * scale); mist.height = Math.round(height * scale)
    lastFog = -100; fogVisible = false
  } }
}
