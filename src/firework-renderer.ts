/** One instanced GPU draw preserves every particle's original trail, core and halo. */
const capacity = 8500
const stride = 10
const vertex = `#version 300 es
precision highp float;
in vec4 aGeometry;
in vec4 aLook;
in vec2 aColor;
uniform vec2 uViewport;
out vec2 vPosition;
flat out vec4 vGeometry;
flat out vec4 vLook;
flat out vec3 vTrailColor;
flat out vec3 vCoreColor;
flat out vec3 vHaloColor;
vec3 hsl(float hue,float saturation,float lightness){
  vec3 rgb=clamp(abs(mod(hue/60.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);
  return lightness+saturation*(rgb-.5)*(1.-abs(2.*lightness-1.));
}
void main(){
  const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),vec2(-1,1),vec2(1,-1),vec2(1,1));
  vec2 tail=aGeometry.zw;
  float padding=max(max(aLook.y,aLook.z)*.5,aLook.w>0.?4.:0.)+1.;
  vec2 center=aGeometry.xy-tail*.5;
  vec2 extent=abs(tail)*.5+vec2(padding);
  vec2 p=center+corners[gl_VertexID]*extent;
  vPosition=p;vGeometry=aGeometry;vLook=aLook;
  vTrailColor=hsl(aColor.x,aColor.y>.5?.95:.8,aColor.y>.5?.66:.74);
  vCoreColor=hsl(aColor.x,.9,.87);
  vHaloColor=hsl(aColor.x,.9,.65);
  gl_Position=vec4(p/uViewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
}`
const fragment = `#version 300 es
precision highp float;
uniform float uAntialias;
in vec2 vPosition;
flat in vec4 vGeometry;
flat in vec4 vLook;
flat in vec3 vTrailColor;
flat in vec3 vCoreColor;
flat in vec3 vHaloColor;
out vec4 color;
void main(){
  vec2 p=vPosition-vGeometry.xy;
  vec2 tail=vGeometry.zw;
  float segmentLength=length(tail),line=0.;
  if(segmentLength>.00001){
    vec2 axis=tail/segmentLength;
    float along=dot(-p,axis),across=abs(dot(p,vec2(-axis.y,axis.x)));
    float distance=max(max(-along,along-segmentLength),across-vLook.y*.5);
    line=1.-smoothstep(-uAntialias,uAntialias,distance);
  }
  float core=1.-smoothstep(-uAntialias,uAntialias,max(abs(p.x),abs(p.y))-vLook.z*.5);
  float halo=vLook.w>0.?1.-smoothstep(-uAntialias,uAntialias,length(p)-4.):0.;
  float a=line*vLook.x,b=core*vLook.x*.9,c=halo*vLook.w;
  color=vec4(vTrailColor*a+vCoreColor*b+vHaloColor*c,a+b+c);
}`

export function createFireworkRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const data = new Float32Array(capacity * stride)
  let count = 0
  let lost = false
  let buffer: WebGLBuffer
  let viewport: WebGLUniformLocation
  let antialias: WebGLUniformLocation
  let width = 1
  let height = 1
  let ratio = 1

  function initialize() {
    function compile(type: number, source: string) {
      const shader = gl!.createShader(type)!
      gl!.shaderSource(shader, source)
      gl!.compileShader(shader)
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? 'Particle shader failed')
      return shader
    }
    const program = gl!.createProgram()!
    const vs = compile(gl!.VERTEX_SHADER, vertex)
    const fs = compile(gl!.FRAGMENT_SHADER, fragment)
    gl!.attachShader(program, vs)
    gl!.attachShader(program, fs)
    gl!.linkProgram(program)
    if (!gl!.getProgramParameter(program, gl!.LINK_STATUS)) throw new Error(gl!.getProgramInfoLog(program) ?? 'Particle shader failed')
    gl!.deleteShader(vs)
    gl!.deleteShader(fs)
    gl!.useProgram(program)
    buffer = gl!.createBuffer()!
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer)
    gl!.bufferData(gl!.ARRAY_BUFFER, data.byteLength, gl!.DYNAMIC_DRAW)
    for (const [name, size, offset] of [['aGeometry', 4, 0], ['aLook', 4, 16], ['aColor', 2, 32]] as const) {
      const location = gl!.getAttribLocation(program, name)
      gl!.enableVertexAttribArray(location)
      gl!.vertexAttribPointer(location, size, gl!.FLOAT, false, stride * 4, offset)
      gl!.vertexAttribDivisor(location, 1)
    }
    viewport = gl!.getUniformLocation(program, 'uViewport')!
    antialias = gl!.getUniformLocation(program, 'uAntialias')!
    gl!.uniform2f(viewport, width, height)
    gl!.uniform1f(antialias, .5 / ratio)
    gl!.viewport(0, 0, canvas.width, canvas.height)
    gl!.enable(gl!.BLEND)
    gl!.blendFunc(gl!.ONE, gl!.ONE)
    gl!.clearColor(0, 0, 0, 0)
  }

  try { initialize() } catch { return null }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true })
  canvas.addEventListener('webglcontextrestored', () => {
    try { initialize(); lost = false } catch { lost = true }
  })

  return {
    resize(nextWidth: number, nextHeight: number, nextRatio: number) {
      width = nextWidth; height = nextHeight; ratio = nextRatio
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      if (!lost) {
        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.uniform2f(viewport, width, height)
        gl.uniform1f(antialias, .5 / ratio)
      }
    },
    begin() { count = 0 },
    add(x: number, y: number, tailX: number, tailY: number, alpha: number, lineWidth: number, tip: number, halo: number, hue: number, character: boolean) {
      const padding = Math.max(lineWidth, tip, halo ? 8 : 0) * .5 + 1
      if (Math.max(x, x - tailX) + padding < 0 || Math.min(x, x - tailX) - padding > width ||
          Math.max(y, y - tailY) + padding < 0 || Math.min(y, y - tailY) - padding > height || count >= capacity) return
      const offset = count++ * stride
      data[offset] = x; data[offset + 1] = y; data[offset + 2] = tailX; data[offset + 3] = tailY
      data[offset + 4] = alpha; data[offset + 5] = lineWidth; data[offset + 6] = tip; data[offset + 7] = halo
      data[offset + 8] = ((hue % 360) + 360) % 360; data[offset + 9] = character ? 1 : 0
    },
    flush() {
      if (lost) return
      gl.clear(gl.COLOR_BUFFER_BIT)
      if (!count) return
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count)
    },
  }
}
