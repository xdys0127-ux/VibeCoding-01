import type { WaterContact } from './water-touch-tracking'

const VERTEX = `#version 300 es
precision highp float;
out vec2 uv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`
const FIELD = `
vec2 unpackState(vec4 c){
#ifdef PACKED
  return (vec2(dot(c.rg,vec2(65280.,255.)),dot(c.ba,vec2(65280.,255.)))-32768.)/32768.;
#else
  return c.rg;
#endif
}
vec4 packState(float h,float old){
#ifdef PACKED
  vec2 q=floor(clamp(vec2(h,old)*32768.+32768.,0.,65535.)+.5);
  return vec4(floor(q.x/256.),mod(q.x,256.),floor(q.y/256.),mod(q.y,256.))/255.;
#else
  return vec4(h,old,0.,1.);
#endif
}`
const SIMULATION = `
uniform sampler2D field;
uniform vec2 texel, aspect;
uniform vec4 tips[11];
uniform vec2 previous[11];
uniform bool inject;
uniform float strength;
${FIELD}
void main(){
  vec2 state=unpackState(texture(field,uv));float h=state.x;
  float lap=unpackState(texture(field,uv+vec2(texel.x,0.))).x+unpackState(texture(field,uv-vec2(texel.x,0.))).x
    +unpackState(texture(field,uv+vec2(0.,texel.y))).x+unpackState(texture(field,uv-vec2(0.,texel.y))).x-4.*h;
  float next=(h+(h-state.y)*.991+lap*.46)*.9992;
  if(inject)for(int i=0;i<11;i++){
    if(tips[i].w<.001)continue;
    vec2 a=previous[i]*aspect,b=tips[i].xy*aspect,p=uv*aspect,delta=b-a;
    float t=clamp(dot(p-a,delta)/max(dot(delta,delta),.0000001),0.,1.);
    float distanceToStroke=length(p-mix(a,b,t));
    float radius=.014;
    if(distanceToStroke<radius*3.5){
      float d=distanceToStroke/radius;
      // A depression and raised rim displace water instead of painting a ring.
      float profile=-exp(-d*d*2.8)+.36*exp(-pow(d-1.35,2.)*3.);
      next+=profile*tips[i].z*strength;
    }
  }
  // Absorb outgoing waves at the edge instead of reflecting a hard rectangle.
  float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  next*=mix(.88,1.,smoothstep(0.,.035,edge));
  color=packState(clamp(next,-.9,.9),h);
}`
const DISPLAY = `
uniform sampler2D field, camera;
uniform vec2 texel, cover, aspect;
uniform float time, strength;
uniform bool hasVideo;
${FIELD}
float heightAt(vec2 p){
#ifdef MANUAL_FILTER
  vec2 size=1./texel,q=p*size-.5,f=fract(q),base=(floor(q)+.5)*texel;
  float a=unpackState(texture(field,base)).x,b=unpackState(texture(field,base+vec2(texel.x,0.))).x;
  float c=unpackState(texture(field,base+vec2(0.,texel.y))).x,d=unpackState(texture(field,base+texel)).x;
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
#else
  return texture(field,p).r;
#endif
}
vec3 background(vec2 p){
  if(hasVideo){vec2 source=(p-.5)*cover+.5;source.x=1.-source.x;return texture(camera,clamp(source,.001,.999)).rgb;}
  vec3 c=mix(vec3(.025,.12,.15),vec3(.12,.37,.39),smoothstep(0.,1.3,p.y+p.x*.35));
  vec2 q=p*vec2(4.,5.)+vec2(time*.018,-time*.014);
  float caustic=pow(max(0.,sin(q.x*3.+sin(q.y*2.))*sin(q.y*3.-cos(q.x*2.))),8.);
  return c+vec3(.12,.23,.21)*caustic*.28;
}
void main(){
  float h=heightAt(uv);
  vec2 slope=vec2(heightAt(uv+vec2(texel.x,0.))-heightAt(uv-vec2(texel.x,0.)),heightAt(uv+vec2(0.,texel.y))-heightAt(uv-vec2(0.,texel.y)));
  vec2 bend=slope*.23*strength/aspect;
  vec3 image=background(uv+bend);
  vec3 normal=normalize(vec3(-slope*4.,1.));
  float activity=clamp(length(slope)*5.,0.,1.);
  float shine=pow(max(dot(normal,normalize(vec3(-.45,.6,.7))),0.),30.);
  image*=1.-clamp((slope.x+slope.y)*.3,-.1,.14);
  image+=vec3(.63,.9,.96)*shine*activity*.55;
  image+=vec3(-.015,.018,.025)*activity;
  if(!hasVideo)image+=vec3(.02,.06,.065)*h;
  color=vec4(image,1.);
}`

type State = { texture: WebGLTexture; framebuffer: WebGLFramebuffer }
export function createWaterRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!gl) throw new Error('WaterTouch requires WebGL 2')
  const graphics = gl
  let width = 1, height = 1, simWidth = 1, simHeight = 1, frameTime = -1, accumulator = 0
  let floating = !!gl.getExtension('EXT_color_buffer_float')
  const linear = floating && !!gl.getExtension('OES_texture_float_linear')
  const textures: State[] = []
  const current = new Float32Array(44), previous = new Float32Array(22)
  const videoTexture = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, videoTexture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([12, 45, 52, 255]))
  function allocateState(): State {
    const texture = graphics.createTexture()!, framebuffer = graphics.createFramebuffer()!
    graphics.bindTexture(graphics.TEXTURE_2D, texture)
    graphics.texParameteri(graphics.TEXTURE_2D, graphics.TEXTURE_MIN_FILTER, floating && linear ? graphics.LINEAR : graphics.NEAREST)
    graphics.texParameteri(graphics.TEXTURE_2D, graphics.TEXTURE_MAG_FILTER, floating && linear ? graphics.LINEAR : graphics.NEAREST)
    graphics.texParameteri(graphics.TEXTURE_2D, graphics.TEXTURE_WRAP_S, graphics.CLAMP_TO_EDGE); graphics.texParameteri(graphics.TEXTURE_2D, graphics.TEXTURE_WRAP_T, graphics.CLAMP_TO_EDGE)
    graphics.texImage2D(graphics.TEXTURE_2D, 0, floating ? graphics.RGBA16F : graphics.RGBA8, simWidth, simHeight, 0, graphics.RGBA, floating ? graphics.HALF_FLOAT : graphics.UNSIGNED_BYTE, null)
    graphics.bindFramebuffer(graphics.FRAMEBUFFER, framebuffer)
    graphics.framebufferTexture2D(graphics.FRAMEBUFFER, graphics.COLOR_ATTACHMENT0, graphics.TEXTURE_2D, texture, 0)
    return { texture, framebuffer }
  }
  // Check the actual render target, rather than trusting a driver's extension.
  const probe = allocateState()
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) floating = false
  gl.deleteTexture(probe.texture); gl.deleteFramebuffer(probe.framebuffer)
  function shader(type: number, code: string) {
    const shader = graphics.createShader(type)!
    graphics.shaderSource(shader, code); graphics.compileShader(shader)
    if (!graphics.getShaderParameter(shader, graphics.COMPILE_STATUS)) { const message = graphics.getShaderInfoLog(shader); graphics.deleteShader(shader); throw new Error(message ?? 'Water shader compilation failed') }
    return shader
  }
  function program(fragment: string) {
    const p = graphics.createProgram()!, vert = shader(graphics.VERTEX_SHADER, VERTEX)
    const frag = shader(graphics.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\n${floating ? '' : '#define PACKED\n'}${floating && linear ? '' : '#define MANUAL_FILTER\n'}in vec2 uv;out vec4 color;\n${fragment}`)
    graphics.attachShader(p, vert); graphics.attachShader(p, frag); graphics.linkProgram(p)
    graphics.deleteShader(vert); graphics.deleteShader(frag)
    if (!graphics.getProgramParameter(p, graphics.LINK_STATUS)) throw new Error(graphics.getProgramInfoLog(p) ?? 'Water shader linking failed')
    return p
  }
  const simulation = program(SIMULATION), display = program(DISPLAY)
  const uniforms = (p: WebGLProgram, names: string[]) => Object.fromEntries(names.map(name => [name, graphics.getUniformLocation(p, name)]))
  const s = uniforms(simulation, ['field', 'texel', 'aspect', 'tips[0]', 'previous[0]', 'inject', 'strength'])
  const d = uniforms(display, ['field', 'camera', 'texel', 'cover', 'aspect', 'time', 'strength', 'hasVideo'])
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao)
  function clear() {
    accumulator = 0
    for (const state of textures) {
      graphics.bindFramebuffer(graphics.FRAMEBUFFER, state.framebuffer)
      graphics.clearColor(floating ? 0 : 128 / 255, 0, floating ? 0 : 128 / 255, 0); graphics.clear(graphics.COLOR_BUFFER_BIT)
    }
    graphics.bindFramebuffer(graphics.FRAMEBUFFER, null)
  }
  function resize(w: number, h: number) {
    width = Math.max(1, w); height = Math.max(1, h)
    const ratio = Math.min(devicePixelRatio || 1, width < 760 ? 1.25 : 1.5)
    canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio)
    const longest = width < 760 ? 320 : 448, scale = longest / Math.max(width, height)
    simWidth = Math.max(64, Math.round(width * scale)); simHeight = Math.max(64, Math.round(height * scale))
    for (const state of textures) { graphics.deleteTexture(state.texture); graphics.deleteFramebuffer(state.framebuffer) }
    textures.splice(0, textures.length, allocateState(), allocateState()); frameTime = -1; clear()
  }
  function render(video: HTMLVideoElement | null, contacts: WaterContact[], time: number, dt: number, strength: number) {
    if (textures.length < 2 || graphics.isContextLost()) return
    graphics.bindVertexArray(vao)
    current.fill(0); previous.fill(0)
    contacts.slice(0, 11).forEach((tip, i) => {
      current.set([tip.x, 1 - tip.y, tip.force, tip.opacity], i * 4); previous.set([tip.px, 1 - tip.py], i * 2)
    })
    const ax = width / Math.min(width, height), ay = height / Math.min(width, height)
    graphics.useProgram(simulation); graphics.viewport(0, 0, simWidth, simHeight)
    graphics.uniform1i(s.field!, 0); graphics.uniform2f(s.texel!, 1 / simWidth, 1 / simHeight); graphics.uniform2f(s.aspect!, ax, ay)
    graphics.uniform4fv(s['tips[0]']!, current); graphics.uniform2fv(s['previous[0]']!, previous); graphics.uniform1f(s.strength!, strength)
    accumulator += Math.min(.05, Math.max(0, dt))
    let step = 0
    while (accumulator >= 1 / 120 && step < 6) {
      graphics.activeTexture(graphics.TEXTURE0); graphics.bindTexture(graphics.TEXTURE_2D, textures[0]!.texture)
      graphics.bindFramebuffer(graphics.FRAMEBUFFER, textures[1]!.framebuffer); graphics.uniform1i(s.inject!, step === 0 ? 1 : 0)
      graphics.drawArrays(graphics.TRIANGLES, 0, 3)
      textures.reverse(); accumulator -= 1 / 120; step++
    }
    graphics.useProgram(display); graphics.bindFramebuffer(graphics.FRAMEBUFFER, null); graphics.viewport(0, 0, canvas.width, canvas.height)
    graphics.activeTexture(graphics.TEXTURE0); graphics.bindTexture(graphics.TEXTURE_2D, textures[0]!.texture)
    graphics.activeTexture(graphics.TEXTURE1); graphics.bindTexture(graphics.TEXTURE_2D, videoTexture)
    const live = !!video && video.readyState >= 2 && video.videoWidth > 0
    if (live && video.currentTime !== frameTime) {
      graphics.pixelStorei(graphics.UNPACK_FLIP_Y_WEBGL, true)
      graphics.texImage2D(graphics.TEXTURE_2D, 0, graphics.RGBA, graphics.RGBA, graphics.UNSIGNED_BYTE, video)
      frameTime = video.currentTime
    }
    const aspect = width / height, videoAspect = live ? video.videoWidth / video.videoHeight : aspect
    graphics.uniform1i(d.field!, 0); graphics.uniform1i(d.camera!, 1); graphics.uniform1i(d.hasVideo!, live ? 1 : 0)
    graphics.uniform2f(d.texel!, 1 / simWidth, 1 / simHeight); graphics.uniform2f(d.aspect!, ax, ay)
    graphics.uniform2f(d.cover!, Math.min(1, aspect / videoAspect), Math.min(1, videoAspect / aspect))
    graphics.uniform1f(d.time!, time); graphics.uniform1f(d.strength!, strength)
    graphics.drawArrays(graphics.TRIANGLES, 0, 3)
  }
  return { resize, render, clear, dispose() {
    for (const state of textures) { graphics.deleteTexture(state.texture); graphics.deleteFramebuffer(state.framebuffer) }
    graphics.deleteTexture(videoTexture); graphics.deleteProgram(simulation); graphics.deleteProgram(display); graphics.deleteVertexArray(vao)
  } }
}
