import { HEART_OUTLINE } from './heart-bubble'

export type FilmPocket = {
  x: number; y: number; size: number; pressure: number; dent: number; ripple: number;
  seed: number; impactX: number; impactY: number; angle: number; mode: number
}

const vertex = `#version 300 es
in vec2 aCorner;
in vec4 aRect;
in vec4 aState;
in vec4 aImpact;
uniform vec2 uViewport;
out vec2 vUv;
flat out vec4 vState;
flat out vec4 vImpact;
void main(){
  vUv=aCorner; vState=aState; vImpact=aImpact;
  vec2 p=aRect.xy+aCorner*aRect.zw;
  gl_Position=vec4(p/uViewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D uProfile;
in vec2 vUv;
flat in vec4 vState;
flat in vec4 vImpact;
out vec4 color;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float heightAt(vec2 uv){
  vec4 profile=texture(uProfile,uv);
  float pressure=vState.x,seed=vState.w,slack=1.-pressure;
  float edge=smoothstep(.5,.64,profile.g);
  float crown=.155+hash(vec2(seed,1.))*.03;
  if(pressure>.999 && vState.y<.001 && abs(vState.z)<.001)return profile.r*crown+edge*noise(uv*8.+seed)*.0015;
  vec2 q=uv-vImpact.xy;
  float c=cos(vImpact.z),s=sin(vImpact.z);
  q=mat2(c,-s,s,c)*q;
  float mode=vImpact.w;
  vec2 pinch=q;
  if(mode<1.)pinch.x+=.13;
  else if(mode<2.)pinch.x-=.13;
  else if(mode<3.)pinch*=1.2;
  else if(mode<4.)pinch.y+=.12;
  else if(mode<5.)pinch.y-=.14;
  float fold=0.;
  // Uneven local folds buckle around the puncture, rather than periodic waves.
  for(int i=0;i<4;i++){
    float fi=float(i),r=hash(vec2(seed+fi*7.7,mode+3.));
    float angle=r*6.283185+mode*.37;
    vec2 axis=vec2(cos(angle),sin(angle));
    float along=dot(pinch,axis)+(hash(vec2(seed,fi+8.))-.5)*.28;
    float across=dot(pinch,vec2(-axis.y,axis.x))+(r-.5)*.16;
    across+=(noise(vec2(along*11.+seed,fi+2.))-.5)*.045;
    float width=.009+r*.018,length=.16+hash(vec2(fi+1.,seed))*.27;
    fold+=exp(-pow(across/width,2.))*exp(-pow(along/length,4.))*(.006+r*.011);
  }
  float micro=(noise(uv*25.+seed)-.5)*.0014;
  float wrinkles=(fold+micro)*slack*slack;
  float asymmetry=1.-slack*.38*tanh(q.x*5.);
  float h=profile.r*crown*pressure*asymmetry;
  h+=edge*(wrinkles+noise(uv*8.+seed)*.0015*pressure);
  h-=edge*vState.y*.12*exp(-dot(uv-vImpact.xy,uv-vImpact.xy)*44.);
  h+=edge*vState.z*.005*sin(length(uv-vImpact.xy)*48.);
  return h;
}
void main(){
  vec4 profile=texture(uProfile,vUv);
  float distance=(profile.g-.5)*24.;
  if(profile.a<.01){
    float shadow=exp(min(distance,0.)*.9)*.17*vState.x;
    color=vec4(0.,0.,0.,shadow);return;
  }
  float epsilon=1./192.;
  float h=heightAt(vUv);
  vec2 slope=vec2(heightAt(vUv+vec2(epsilon,0))-h,heightAt(vUv+vec2(0,epsilon))-h)/epsilon;
  vec3 n=normalize(vec3(-slope.x,-slope.y/0.9,1.));
  vec3 eye=normalize(vec3(.06,-.08,1.));
  vec3 reflected=reflect(-eye,n);
  // Reflections of long studio softboxes. They bend and fragment with the film.
  float window=exp(-pow(abs((reflected.x-.61)/.105),6.)-pow(abs((reflected.y+.1)/.83),8.));
  float upper=exp(-pow(abs((reflected.x+.38)/.6),8.)-pow(abs((reflected.y+.6)/.10),6.))*.31;
  float pin=pow(max(dot(reflected,normalize(vec3(-.55,-.4,.84))),0.),110.);
  float fresnel=.045+.955*pow(1.-max(dot(n,eye),0.),4.);
  float reflection=(window+upper)*(.5+fresnel*.5)+pin*.38;
  float shadow=pow(1.-max(n.z,0.),1.8)*.018;
  float grain=(noise(vUv*95.+vState.w)-.5)*.004;
  vec3 plastic=vec3(.145,.157,.16)+vec3(n.y*.008+n.x*.006+h*.06-shadow+grain);
  plastic+=vec3(.98,1.,.97)*reflection;
  // A fixed narrow weld, separate from the moving air-filled membrane.
  float weld=exp(-pow((distance-.7)/.8,2.));
  vec2 edgeSlope=vec2(texture(uProfile,vUv+vec2(epsilon,0)).g-profile.g,texture(uProfile,vUv+vec2(0,epsilon)).g-profile.g);
  float edgeLight=max(dot(normalize(edgeSlope+vec2(.000001)),normalize(vec2(-.8,-.6))),0.);
  plastic+=weld*(.10+.22*edgeLight);
  plastic+=vec3(fresnel*.075*vState.x);
  color=vec4(plastic,profile.a);
}`

/** A height map of the actual heart silhouette, used for the curved membrane. */
function makeProfile() {
  const size = 192
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!
  context.scale(size / 120, size / 108)
  context.fill(new Path2D(HEART_OUTLINE))
  const mask = context.getImageData(0, 0, size, size).data
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', HEART_OUTLINE)
  const length = path.getTotalLength()
  const edge = Array.from({ length: 420 }, (_, i) => path.getPointAtLength(length * i / 420))
  const data = new Float32Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const index = (y * size + x) * 4
    const px = (x + .5) / size * 120
    const py = (y + .5) / size * 108
    let distance = Infinity
    for (const point of edge) distance = Math.min(distance, (px - point.x) ** 2 + (py - point.y) ** 2)
    distance = Math.sqrt(distance)
    const inside = mask[index + 3]! > 127
    data[index] = inside ? Math.min(1, Math.sqrt(distance / 27)) : 0
    data[index + 1] = Math.max(0, Math.min(1, .5 + (inside ? distance : -distance) / 24))
    data[index + 2] = 0
    data[index + 3] = mask[index + 3]! / 255
  }
  // A pressurized film is a smooth membrane, not a distance-field bevel.
  // Relax a Poisson surface with the welded perimeter fixed at zero height.
  const membrane = new Float32Array(size * size)
  for (let iteration = 0; iteration < 420; iteration++) {
    for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
      const index = y * size + x
      if (mask[index * 4 + 3]! < 128) continue
      const next = (membrane[index - 1]! + membrane[index + 1]! + membrane[index - size]! + membrane[index + size]! + .8) * .25
      membrane[index]! += 1.65 * (next - membrane[index]!)
    }
  }
  let maximum = 0
  for (const height of membrane) maximum = Math.max(maximum, height)
  for (let index = 0; index < membrane.length; index++) data[index * 4] = Math.pow(Math.max(0, membrane[index]!) / maximum, .75)
  return { size, data }
}

export function createHeartFilm() {
  const canvas = document.createElement('canvas')
  canvas.className = 'heart-film'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: false })
  if (!gl) return null
  function compile(type: number, source: string) {
    const shader = gl!.createShader(type)!
    gl!.shaderSource(shader, source)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? 'Film shader failed')
    return shader
  }
  try {
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Film shader failed')
    gl.useProgram(program)
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'aCorner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
    const instances = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, instances)
    for (const [name, offset] of [['aRect', 0], ['aState', 16], ['aImpact', 32]] as const) {
      const location = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, 4, gl.FLOAT, false, 48, offset)
      gl.vertexAttribDivisor(location, 1)
    }
    const profile = makeProfile()
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, profile.size, profile.size, 0, gl.RGBA, gl.FLOAT, profile.data)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(gl.getUniformLocation(program, 'uProfile'), 0)
    const viewport = gl.getUniformLocation(program, 'uViewport')
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    let data = new Float32Array(0)
    let width = 0
    let height = 0
    return {
      canvas,
      render(pockets: readonly FilmPocket[], nextWidth: number, nextHeight: number) {
        if (gl.isContextLost()) return
        if (width !== nextWidth || height !== nextHeight) {
          width = nextWidth; height = nextHeight
          const ratio = Math.min(devicePixelRatio || 1, 1.5)
          canvas.width = Math.round(width * ratio)
          canvas.height = Math.round(height * ratio)
          gl.viewport(0, 0, canvas.width, canvas.height)
          gl.uniform2f(viewport, width, height)
        }
        if (data.length !== pockets.length * 12) data = new Float32Array(pockets.length * 12)
        pockets.forEach((pocket, index) => {
          const offset = index * 12
          data.set([pocket.x - pocket.size / 2, pocket.y - pocket.size * .45, pocket.size, pocket.size * .9,
            pocket.pressure, pocket.dent, pocket.ripple, pocket.seed,
            pocket.impactX, pocket.impactY, pocket.angle, pocket.mode], offset)
        })
        gl.bindBuffer(gl.ARRAY_BUFFER, instances)
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, pockets.length)
      },
    }
  } catch (error) {
    console.warn('Using the compatible heart-film fallback.', error)
    return null
  }
}
