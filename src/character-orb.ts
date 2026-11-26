import { createOrbTiltControl } from './orb-tilt'
import { publicAsset } from './public-asset'

const icon = (paths: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`

type Point = { x: number; y: number }
type CharacterImages = { original: HTMLCanvasElement; smiling: HTMLCanvasElement }

async function loadCharacter(): Promise<CharacterImages> {
  const load = async (url: string) => {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  }
  const [original, expression] = await Promise.all([load(publicAsset('orb/reference-1.jpg')), load(publicAsset('orb/reference-5.jpg'))])
  const base = document.createElement('canvas')
  base.width = original.naturalWidth; base.height = original.naturalHeight
  const context = base.getContext('2d')!
  context.drawImage(original, 0, 0)
  const smiling = document.createElement('canvas')
  smiling.width = base.width; smiling.height = base.height
  const smileContext = smiling.getContext('2d')!
  const source = context.getImageData(0, 0, base.width, base.height)
  const result = new ImageData(new Uint8ClampedArray(source.data), base.width, base.height)
  // Keep the original fur, ears and clothes. Only the eye and mouth artwork
  // is replaced, using the smiling features from the fifth attachment.
  for (const [cx, cy, rx, ry] of [[171, 320, 61, 65], [407, 320, 61, 65], [288, 465, 84, 31]]) {
    const left = cx! - rx! - 10, top = cy! - ry! - 10
    const width = rx! * 2 + 21, height = ry! * 2 + 21
    let mask = new Uint8Array(width * height)
    const field = new Float32Array(width * height * 3)
    const mouth = cy! > 400
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const offset = ((y + top) * base.width + x + left) * 4
      const index = y * width + x
      const radius = ((x + left - cx!) / rx!) ** 2 + ((y + top - cy!) / ry!) ** 2
      const dark = source.data[offset]! < 230 && source.data[offset + 1]! < 205
      mask[index] = Number((!mouth && radius < 1.04) || dark)
      for (let channel = 0; channel < 3; channel++) field[index * 3 + channel] = source.data[offset + channel]!
    }
    // Expand past the old antialiased lashes, then interpolate the surrounding
    // fur/muzzle colours. This avoids visible pasted circles around closed eyes.
    for (let pass = 0; pass < 2; pass++) {
      const expanded = new Uint8Array(mask)
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const index = y * width + x
        if (mask[index - 1] || mask[index + 1] || mask[index - width] || mask[index + width]) expanded[index] = 1
      }
      mask = expanded
    }
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const index = y * width + x
      if (!mask[index]) continue
      const cleanX = mouth ? x + left : Math.round(288 + (x + left - cx!) * .22)
      const cleanY = mouth ? y + top - 56 : Math.min(290, Math.max(235, y + top - 70))
      const clean = (cleanY * base.width + cleanX) * 4
      for (let channel = 0; channel < 3; channel++) field[index * 3 + channel] = source.data[clean + channel]!
    }
    for (let pass = 0; pass < 330; pass++) {
      if (pass % 32 === 31) await new Promise<void>(resolve => setTimeout(resolve, 0))
      for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
        const index = y * width + x
        if (!mask[index]) continue
        for (let channel = 0; channel < 3; channel++) {
          const current = index * 3 + channel
          const next = (field[current - 3]! + field[current + 3]! + field[current - width * 3]! + field[current + width * 3]!) * .25
          field[current]! += 1.8 * (next - field[current]!)
        }
      }
    }
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const index = y * width + x
      if (!mask[index]) continue
      const offset = ((y + top) * base.width + x + left) * 4
      const tx = Math.round(275 + x * .18), ty = Math.round(245 + y * .22)
      const texture = (ty * base.width + tx) * 4
      for (let channel = 0; channel < 3; channel++) {
        const localAverage = (source.data[texture - 4 + channel]! + source.data[texture + 4 + channel]! + source.data[texture - base.width * 4 + channel]! + source.data[texture + base.width * 4 + channel]!) * .25
        const grain = (source.data[texture + channel]! - localAverage) * .7
        result.data[offset + channel] = field[index * 3 + channel]! + grain
      }
    }
  }
  smileContext.putImageData(result, 0, 0)
  const face = document.createElement('canvas')
  face.width = expression.naturalWidth; face.height = expression.naturalHeight
  const faceContext = face.getContext('2d')!
  faceContext.drawImage(expression, 0, 0)
  for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [
    [80, 181, 73, 50, 110, 286, 112, 59],
    [222, 181, 77, 52, 355, 285, 113, 61],
    [135, 267, 107, 48, 209, 439, 160, 67],
  ]) {
    const pixels = faceContext.getImageData(sx!, sy!, sw!, sh!)
    for (let offset = 0; offset < pixels.data.length; offset += 4) {
      pixels.data[offset + 3] = Math.max(0, Math.min(1, (190 - pixels.data[offset]!) / 35, (125 - pixels.data[offset + 1]!) / 28)) * 255
    }
    const patch = document.createElement('canvas')
    patch.width = sw!; patch.height = sh!
    patch.getContext('2d')!.putImageData(pixels, 0, 0)
    smileContext.drawImage(patch, dx!, dy!, dw!, dh!)
  }
  return { original: base, smiling }
}

const vertex = `#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main(){vUv=aPosition;gl_Position=vec4(aPosition*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);}`
const fragment = `#version 300 es
precision highp float;
uniform sampler2D uOriginal;
uniform sampler2D uSmiling;
uniform vec2 uGaze;
uniform vec2 uHead;
uniform vec2 uFocus;
uniform float uWarp;
uniform float uSmile;
uniform float uZoom;
uniform float uSize;
in vec2 vUv;
out vec4 color;
float feature(vec2 uv,vec2 center,vec2 size){vec2 d=(uv-center)/size;return exp(-dot(d,d)*1.5);}
void main(){
  vec2 p=vUv*2.-1.;float r2=dot(p,p),r=sqrt(r2);
  if(r>1.)discard;
  // The centre samples a smaller source area than the rim: a convex fisheye lens.
  vec2 offset=p-uFocus;
  float localLens=exp(-dot(offset,offset)/.20);
  vec2 projected=uFocus+offset*(1.-.68*uWarp*localLens);
  float projectedRadius=dot(projected,projected);
  float lens=(.40+.235*projectedRadius-.035*uWarp*(1.-min(projectedRadius,1.)))/uZoom;
  vec2 uv=vec2(.5,.395)+projected*lens*vec2(1.,577./844.);
  uv-=uHead*vec2(.017,.011)*(1.-r2*.3);
  uv.x+=uHead.x*p.y*p.y*.008;
  vec2 featureUv=uv;
  float eyes=feature(featureUv,vec2(.296,.379),vec2(.145,.10))+feature(featureUv,vec2(.704,.379),vec2(.145,.10));
  float brows=feature(featureUv,vec2(.31,.254),vec2(.13,.064))+feature(featureUv,vec2(.69,.254),vec2(.13,.064));
  float mouth=feature(featureUv,vec2(.5,.553),vec2(.19,.085));
  uv-=uGaze*vec2(.026,.017)*eyes;
  uv-=uHead*vec2(.014,.009)*mouth;
  uv-=uGaze*vec2(.01,.006)*brows;
  vec3 character=mix(texture(uOriginal,uv).rgb,texture(uSmiling,uv).rgb,uSmile);
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))character=vec3(.99,.985,.97);
  float z=sqrt(max(0.,1.-r2));
  float rim=pow(1.-z,3.);
  character*=1.-rim*.075;
  character+=vec3(1.,.99,.96)*pow(max(dot(normalize(vec3(p,z)),normalize(vec3(-.5,-.65,1.))),0.),32.)*.06;
  character=mix(character,vec3(.88,.93,.91),rim*.16);
  float alpha=1.-smoothstep(1.-2./uSize,1.,r);
  color=vec4(character,alpha);
}`

function createLensRenderer(canvas: HTMLCanvasElement, images: CharacterImages) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: false, depth: false, stencil: false })
  if (gl) {
    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source); gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Lens shader failed')
      return shader
    }
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment)); gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Lens shader failed')
    gl.useProgram(program)
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW)
    const location = gl.getAttribLocation(program, 'aPosition')
    gl.enableVertexAttribArray(location); gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0)
    for (const [index, image, name] of [[0, images.original, 'uOriginal'], [1, images.smiling, 'uSmiling']] as const) {
      gl.activeTexture(gl.TEXTURE0 + index)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.uniform1i(gl.getUniformLocation(program, name), index)
    }
    const gazeUniform = gl.getUniformLocation(program, 'uGaze'), headUniform = gl.getUniformLocation(program, 'uHead')
    const focusUniform = gl.getUniformLocation(program, 'uFocus'), warpUniform = gl.getUniformLocation(program, 'uWarp')
    const smileUniform = gl.getUniformLocation(program, 'uSmile'), zoomUniform = gl.getUniformLocation(program, 'uZoom'), sizeUniform = gl.getUniformLocation(program, 'uSize')
    return (gaze: Point, head: Point, smile: number, zoom: number, focus: Point, warp: number) => {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(gazeUniform, gaze.x, gaze.y); gl.uniform2f(headUniform, head.x, head.y)
      gl.uniform2f(focusUniform, focus.x, focus.y); gl.uniform1f(warpUniform, warp)
      gl.uniform1f(smileUniform, smile); gl.uniform1f(zoomUniform, zoom); gl.uniform1f(sizeUniform, canvas.width)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    }
  }
  const context = canvas.getContext('2d')!
  const snapshot = document.createElement('canvas')
  const snapshotContext = snapshot.getContext('2d')!
  return (gaze: Point, head: Point, smile: number, zoom: number, focus: Point, warp: number) => {
    const radius = canvas.width / 2
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.save(); context.translate(radius, radius)
    context.fillStyle = '#fffdf7'; context.beginPath(); context.arc(0, 0, radius, 0, Math.PI * 2); context.fill()
    // Concentric lens slices preserve convex magnification on non-WebGL browsers.
    for (let band = 27; band >= 0; band--) {
      const outer = (band + 1) / 28 * radius, inner = band / 28 * radius
      const lens = (.4 + .235 * ((band + .5) / 28) ** 2) / zoom
      const half = images.original.width * lens
      const x = images.original.width * (.5 - head.x * .017 - gaze.x * .008)
      const y = images.original.height * (.395 - head.y * .011 - gaze.y * .005)
      context.save(); context.beginPath(); context.arc(0, 0, outer, 0, Math.PI * 2); context.arc(0, 0, inner, 0, Math.PI * 2, true); context.clip('evenodd')
      context.globalAlpha = 1
      context.drawImage(images.original, x - half, y - half, half * 2, half * 2, -radius, -radius, radius * 2, radius * 2)
      if (smile > .001) { context.globalAlpha = smile; context.drawImage(images.smiling, x - half, y - half, half * 2, half * 2, -radius, -radius, radius * 2, radius * 2) }
      context.restore()
    }
    context.restore()
    if (warp > .001) {
      if (snapshot.width !== canvas.width) snapshot.width = snapshot.height = canvas.width
      snapshotContext.clearRect(0, 0, snapshot.width, snapshot.height)
      snapshotContext.drawImage(canvas, 0, 0)
      const fx = (focus.x + 1) * radius, fy = (focus.y + 1) * radius
      context.save(); context.beginPath(); context.arc(radius, radius, radius, 0, Math.PI * 2); context.clip()
      for (let band = 31; band >= 0; band--) {
        const outer = (band + 1) / 32 * radius * .95, inner = band / 32 * radius * .95
        const r = (band + .5) / 32 * .95
        const scale = 1 / (1 - .68 * warp * Math.exp(-r * r / .20))
        context.save(); context.beginPath(); context.arc(fx, fy, outer, 0, Math.PI * 2); context.arc(fx, fy, inner, 0, Math.PI * 2, true); context.clip('evenodd')
        context.drawImage(snapshot, fx - fx * scale, fy - fy * scale, snapshot.width * scale, snapshot.height * scale)
        context.restore()
      }
      context.restore()
    }
  }
}

export function createCharacterOrbExample(root: HTMLElement) {
  root.innerHTML = `
    <main class="orb-page" aria-label="시선을 따라 움직이는 캐릭터 돋보기">
      <div class="orb-ambient orb-ambient-left" aria-hidden="true"></div><div class="orb-ambient orb-ambient-right" aria-hidden="true"></div>
      <header class="orb-header"><div><div class="orb-eyebrow"><span></span> A LITTLE CLOSER, A LITTLE CUTER</div><h1>눈이 마주치는 순간<span>.</span></h1><p>동그란 세상 안에서, 오직 당신을 바라봐요.</p></div><span id="orb-mood" class="orb-mood"><i></i>지금, 당신을 보고 있어요</span></header>
      <div class="orb-stage"><div class="orb-orbit orbit-one" aria-hidden="true"></div><div class="orb-orbit orbit-two" aria-hidden="true"></div><div class="orb-floor-shadow" aria-hidden="true"></div><div class="orb-sphere"><canvas id="orb-canvas" role="button" tabindex="0" aria-label="캐릭터 구. 마우스나 손가락을 움직여 시선을 맞추고, 클릭하거나 스페이스 키를 눌러 웃게 해보세요."></canvas><div class="orb-glass-highlight" aria-hidden="true"></div><div class="orb-glass-rim" aria-hidden="true"></div></div><span class="orb-stage-label">A SMALL WORLD. A BIG HELLO.</span></div>
      <footer class="orb-footer"><span class="orb-footer-note">가까이 볼수록, 더 사랑스러운.</span><div class="orb-console"><div class="orb-mode-tools"><button id="orb-dynamic" class="orb-dynamic" aria-pressed="false" title="커서 가까운 눈과 입을 크게 확대하는 렌즈">${icon('<path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0Z"/><path d="M8 7q8 5 0 10M6 12h12"/>')}<span>볼록 MAX</span></button><button id="orb-tilt" class="orb-tilt" aria-pressed="false" hidden>${icon('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M2 8 4 6l2 2m12 8 2 2 2-2M11 18h2"/>')}<span>기울기로 조작</span></button><button id="orb-calibrate" class="orb-calibrate" hidden aria-label="현재 휴대폰 자세를 정면으로 맞추기" title="현재 자세를 정면으로">${icon('<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>')}<span>정면</span></button></div><p id="orb-mode-hint" class="orb-mode-hint" role="status">볼록 MAX를 켜고 눈이나 입 가까이 움직여보세요.</p><div class="orb-controls"><div class="orb-zoom-control">${icon('<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5M7 10h6M10 7v6"/>')}<label for="orb-zoom">렌즈 배율</label><input id="orb-zoom" type="range" min="0.9" max="1.4" step="0.01" value="1.08" aria-label="캐릭터 확대 배율"/><output id="orb-zoom-value" for="orb-zoom">×1.08</output></div><span class="orb-controls-divider"></span><button id="orb-smile">${icon('<path d="M7 14q5 6 10 0M7 9h.01M17 9h.01"/><circle cx="12" cy="12" r="9"/>')}웃어줘</button><button id="orb-reset" aria-label="캐릭터 시선과 배율 초기화" title="정면 보기">${icon('<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>')}</button></div></div><span class="orb-footer-hint">움직이면 눈맞춤 · 클릭하면 방긋</span></footer>
      <p id="orb-announcement" class="sr-only" role="status">친구가 다가오는 중이에요.</p>
    </main>
  `
  const page = root.querySelector<HTMLElement>('.orb-page')!
  const canvas = root.querySelector<HTMLCanvasElement>('#orb-canvas')!
  const mood = root.querySelector<HTMLElement>('#orb-mood')!
  const zoomInput = root.querySelector<HTMLInputElement>('#orb-zoom')!
  const zoomOutput = root.querySelector<HTMLOutputElement>('#orb-zoom-value')!
  const announcement = root.querySelector<HTMLElement>('#orb-announcement')!
  const dynamicButton = root.querySelector<HTMLButtonElement>('#orb-dynamic')!
  const modeHint = root.querySelector<HTMLElement>('#orb-mode-hint')!
  const target: Point = { x: 0, y: 0 }, gaze: Point = { x: 0, y: 0 }, head: Point = { x: 0, y: 0 }
  const focusTarget: Point = { x: 0, y: 0 }, focus: Point = { x: 0, y: 0 }
  let dynamic = false, warp = 0
  let tiltControl: ReturnType<typeof createOrbTiltControl> | undefined
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
  let active = false, ready = false, frameId = 0, lastFrame = 0, smile = 0, smileUntil = 0, zoom = 1.08
  let draw: ReturnType<typeof createLensRenderer> | undefined
  let width = 0
  function resize() {
    if (!active) return
    const next = canvas.clientWidth
    if (!next || next === width) return
    width = next
    canvas.width = canvas.height = Math.round(next * Math.min(devicePixelRatio || 1, 2))
    wake()
  }
  function frame(now: number) {
    frameId = 0
    if (!active || !ready || document.hidden) return
    const elapsed = Math.min(48, Math.max(1, now - lastFrame || 16.667)); lastFrame = now
    const eyeEase = 1 - Math.exp(-elapsed / (reducedMotion ? 30 : 85))
    const headEase = 1 - Math.exp(-elapsed / (reducedMotion ? 50 : 160))
    gaze.x += (target.x - gaze.x) * eyeEase; gaze.y += (target.y - gaze.y) * eyeEase
    head.x += (target.x - head.x) * headEase; head.y += (target.y - head.y) * headEase
    const goal = now < smileUntil ? 1 : 0
    smile += (goal - smile) * (1 - Math.exp(-elapsed / 85))
    focus.x += (focusTarget.x - focus.x) * eyeEase
    focus.y += (focusTarget.y - focus.y) * eyeEase
    const warpGoal = dynamic ? 1 : 0
    warp += (warpGoal - warp) * (1 - Math.exp(-elapsed / 110))
    draw!(gaze, head, smile, zoom, focus, warp)
    page.dataset.focusX = focus.x.toFixed(3); page.dataset.focusY = focus.y.toFixed(3); page.dataset.warp = warp.toFixed(3)
    page.dataset.gazeX = gaze.x.toFixed(3); page.dataset.gazeY = gaze.y.toFixed(3); page.dataset.smile = smile.toFixed(3)
    mood.classList.toggle('is-smiling', smile > .5)
    const smiling = goal === 1
    if (mood.dataset.smiling !== String(smiling)) {
      mood.dataset.smiling = String(smiling)
      mood.innerHTML = `<i></i>${smiling ? '당신을 보면, 나도 방긋' : '지금, 당신을 보고 있어요'}`
    }
    if (Math.abs(target.x - gaze.x) + Math.abs(target.y - gaze.y) + Math.abs(target.x - head.x) + Math.abs(target.y - head.y) > .0005 || Math.abs(focusTarget.x - focus.x) + Math.abs(focusTarget.y - focus.y) > .0005 || Math.abs(warpGoal - warp) > .001 || Math.abs(goal - smile) > .001 || smiling) frameId = requestAnimationFrame(frame)
  }
  function wake() {
    if (!active || !ready || document.hidden || frameId) return
    lastFrame = performance.now(); frameId = requestAnimationFrame(frame)
  }
  function aimAt(point: Point) {
    const x = Math.max(-1, Math.min(1, point.x / 1.4)), y = Math.max(-1, Math.min(1, point.y / 1.4))
    const length = Math.hypot(point.x, point.y)
    const scale = length > .86 ? .86 / length : 1
    const fx = point.x * scale, fy = point.y * scale
    const changed = Math.abs(x - target.x) + Math.abs(y - target.y) + Math.abs(fx - focusTarget.x) + Math.abs(fy - focusTarget.y) > .0005
    target.x = x; target.y = y; focusTarget.x = fx; focusTarget.y = fy
    if (changed) wake()
  }
  function pointAt(x: number, y: number) {
    const rect = canvas.getBoundingClientRect()
    aimAt({ x: (x - rect.left) / rect.width * 2 - 1, y: (y - rect.top) / rect.height * 2 - 1 })
    tiltControl?.overrideForPointer()
  }
  function setDynamic(value: boolean) {
    dynamic = value
    dynamicButton.setAttribute('aria-pressed', String(value))
    dynamicButton.querySelector('span')!.textContent = value ? '볼록 MAX 켜짐' : '볼록 MAX'
    page.dataset.dynamic = String(value)
    modeHint.textContent = value ? '눈 쪽은 눈이, 입 쪽은 입이 크게 볼록해져요.' : '부드러운 기본 렌즈로 돌아왔어요.'
    modeHint.classList.remove('is-error')
    wake()
  }
  function grin() { smileUntil = performance.now() + 1400; announcement.textContent = '눈을 감고 활짝 웃어요.'; wake() }
  page.addEventListener('pointermove', event => { if (active && !(event.target as Element).closest('.orb-console')) pointAt(event.clientX, event.clientY) }, { passive: true })
  page.addEventListener('pointerdown', event => {
    if (!active || (event.target as Element).closest('.orb-console')) return
    pointAt(event.clientX, event.clientY); grin()
  })
  page.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') { target.x = target.y = focusTarget.x = focusTarget.y = 0; wake() } })
  canvas.addEventListener('click', event => { if (event.detail === 0) grin() })
  canvas.addEventListener('keydown', event => { if (event.code === 'Space' || event.key === 'Enter') { event.preventDefault(); grin() } })
  root.querySelector('#orb-smile')!.addEventListener('click', grin)
  dynamicButton.addEventListener('click', () => setDynamic(!dynamic))
  zoomInput.addEventListener('input', () => { zoom = Number(zoomInput.value); zoomOutput.value = `×${zoom.toFixed(2)}`; wake() })
  root.querySelector('#orb-reset')!.addEventListener('click', () => { target.x = target.y = focusTarget.x = focusTarget.y = 0; tiltControl?.calibrate(); zoom = 1.08; zoomInput.value = '1.08'; zoomOutput.value = '×1.08'; smileUntil = 0; wake() })
  tiltControl = createOrbTiltControl({
    button: root.querySelector<HTMLButtonElement>('#orb-tilt')!,
    calibrateButton: root.querySelector<HTMLButtonElement>('#orb-calibrate')!,
    onPoint: aimAt,
    onEnable: () => setDynamic(true),
    onMessage: (message, error) => { modeHint.textContent = message; modeHint.classList.toggle('is-error', Boolean(error)) },
    onState: enabled => { page.dataset.tilt = String(enabled) },
  })
  const observer = new ResizeObserver(resize); observer.observe(canvas)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(frameId); frameId = 0 }
    else wake()
  })
  void loadCharacter().then(images => {
    draw = createLensRenderer(canvas, images); ready = true
    page.dataset.ready = 'true'; announcement.textContent = '친구가 준비됐어요. 커서를 움직이거나 화면을 눌러보세요.'
    resize(); wake()
  }).catch(() => { announcement.textContent = '캐릭터 이미지를 불러오지 못했어요. 페이지를 새로고침해주세요.'; page.dataset.ready = 'error' })
  return { setActive(value: boolean) { active = value; tiltControl?.setActive(value); if (value) { resize(); wake() } else { cancelAnimationFrame(frameId); frameId = 0 } } }
}
