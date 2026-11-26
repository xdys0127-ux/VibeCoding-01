import { fromFaceSpace } from './rubber-face-model'
import type { RubberFace, RubberPoint, RubberPose } from './rubber-face-model'

type Projection = { x: number; y: number; scale: number }
type Pull = { anchor: RubberPoint; offset: RubberPoint; influence: number }
type ScreenPull = { start: RubberPoint; drag: RubberPoint; influence: number }

const contourSamples = 36
const sides = contourSamples * 4
const rings = 38
const vertexCount = sides * (rings + 1)

export function rubberProjection(width: number, height: number, aspect: number, demo: boolean): Projection {
  const scale = demo ? Math.min(width, height, 600) : Math.max(width / aspect, height)
  return { x: (width - scale * aspect) / 2, y: (height - scale) / 2, scale }
}

export const projectRubberPoint = (point: RubberPoint, view: Projection) => ({ x: view.x + point.x * view.scale, y: view.y + point.y * view.scale })
export const unprojectRubberPoint = (point: RubberPoint, view: Projection) => ({ x: (point.x - view.x) / view.scale, y: (point.y - view.y) / view.scale })

// Use the same closed Catmull–Rom curve for the demo drawing and the deformable mesh.
function ovalSegment(points: RubberPoint[], i: number) {
  const n = points.length
  const a = points[(i + n - 1) % n]!, b = points[i]!, c = points[(i + 1) % n]!, d = points[(i + 2) % n]!
  return [b, { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 },
    { x: c.x - (d.x - b.x) / 6, y: c.y - (d.y - b.y) / 6 }, c] as const
}

export function traceRubberOval(context: CanvasRenderingContext2D, points: RubberPoint[]) {
  context.beginPath()
  context.moveTo(points[0]!.x, points[0]!.y)
  for (let i = 0; i < points.length; i++) {
    const [, a, b, end] = ovalSegment(points, i)
    context.bezierCurveTo(a.x, a.y, b.x, b.y, end.x, end.y)
  }
  context.closePath()
}

function buildFaceVertices(face: RubberFace, positions: Float32Array) {
  const segments = face.outline.map((_, i) => ovalSegment(face.outline, i))
  const center = face.pose.origin
  for (let side = 0; side < sides; side++) {
    const segment = side / sides * segments.length
    const [a, b, c, d] = segments[Math.floor(segment)]!
    const t = segment % 1, v = 1 - t
    const x = v ** 3 * a.x + 3 * v * v * t * b.x + 3 * v * t * t * c.x + t ** 3 * d.x
    const y = v ** 3 * a.y + 3 * v * v * t * b.y + 3 * v * t * t * c.y + t ** 3 * d.y
    for (let ring = 0; ring <= rings; ring++) {
      const i = (ring * sides + side) * 2, radius = ring / rings
      positions[i] = center.x + (x - center.x) * radius
      positions[i + 1] = center.y + (y - center.y) * radius
    }
  }
}

const vertexSource = `
attribute vec2 a_position;
attribute float a_radius;
uniform vec2 u_viewport;
uniform vec3 u_view;
uniform vec2 u_center;
uniform vec2 u_source;
uniform vec4 u_pulls[2];
uniform vec2 u_influence;
uniform float u_width;
uniform vec2 u_outline[${(contourSamples + 1) * 2}];
varying vec2 v_uv;
varying float v_radius;
varying vec2 v_shift;

vec2 stretch(vec2 point, vec4 pull, int firstEdge) {
  float drag = length(pull.zw);
  if (drag < 0.01) return vec2(0.0);
  vec2 along = pull.zw / drag;
  vec2 across = vec2(-along.y, along.x);
  vec2 relative = point - pull.xy;
  float u = dot(relative, along);
  float v = dot(relative, across);
  float radius = max(3.0, u_width * 0.25);
  if (abs(v) > radius * 2.0) return vec2(0.0);
  float back = 1.0e6;
  float front = -1.0e6;
  for (int i = 0; i < ${contourSamples}; i++) {
    vec2 a = u_outline[firstEdge + i];
    vec2 b = u_outline[firstEdge + i + 1];
    if ((a.y > v) != (b.y > v)) {
      float edge = mix(a.x, b.x, (v - a.y) / (b.y - a.y));
      back = min(back, edge);
      front = max(front, edge);
    }
  }
  if (back >= front) return vec2(0.0);
  float acrossSquared = (v / radius) * (v / radius);
  float shift = drag * exp(-acrossSquared * (0.34 + 0.66 * acrossSquared));
  float peak = clamp(0.0, back + 0.01, max(back + 0.01, front));
  // Keep the underside of each pull connected to its original face cross-section.
  float trail = max(0.001, min(peak - back, radius * 1.65));
  float lead = max(clamp(front - peak, 0.01, radius * 1.65), 1.8 * shift);
  float weight = u < peak ? smoothstep(peak - trail, peak, u) : 1.0 - smoothstep(peak, peak + lead, u);
  float taper = mix(1.0, smoothstep(0.0, radius * 0.45, front - back), smoothstep(0.0, radius * 0.6, abs(v)));
  return along * (shift * weight * taper);
}

void main() {
  vec2 point = u_view.xy + a_position * u_view.z;
  vec2 displacement = stretch(point, u_pulls[0], 0);
  if (u_influence.y > 0.0 || dot(u_pulls[1].zw, u_pulls[1].zw) > 0.0001) {
    vec2 axis = u_pulls[1].xy - u_pulls[0].xy;
    vec2 middle = (u_pulls[0].xy + u_pulls[1].xy) * 0.5;
    float side = 2.0 * dot(point - middle, axis) / max(dot(axis, axis), 1.0);
    float share = smoothstep(-0.95, 0.95, side);
    vec2 other = stretch(point, u_pulls[1], ${contourSamples + 1});
    displacement = displacement * (1.0 - u_influence.y * share) + other * (1.0 - u_influence.x * (1.0 - share));
  }
  vec2 moved = point + displacement;
  // Inset the sampling rim only where the geometry has moved out over the background.
  float inset = 0.055 * smoothstep(0.82, 1.0, a_radius) * smoothstep(1.0, 7.0, length(displacement));
  vec2 sourcePoint = mix(a_position, u_center, inset);
  float x = sourcePoint.x / u_source.x;
  v_uv = vec2(mix(x, 1.0 - x, u_source.y), sourcePoint.y);
  v_radius = a_radius;
  v_shift = displacement;
  gl_Position = vec4(moved / u_viewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
}
`

const fragmentSource = `
precision mediump float;
uniform sampler2D u_image;
varying vec2 v_uv;
varying float v_radius;
varying vec2 v_shift;
void main() {
  float local = smoothstep(0.2, 2.25, length(v_shift));
  float edge = 1.0 - smoothstep(0.976, 1.0, v_radius);
  gl_FragColor = texture2D(u_image, v_uv) * (local * edge);
}
`

function createMesh(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false })
  if (!gl) throw new Error('WebGL unavailable')
  function compile(type: number, code: string) {
    const shader = gl!.createShader(type)!
    gl!.shaderSource(shader, code)
    gl!.compileShader(shader)
    if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error(gl!.getShaderInfoLog(shader) ?? 'Shader compilation failed')
    return shader
  }
  const program = gl.createProgram()!
  const vertex = compile(gl.VERTEX_SHADER, vertexSource), fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.linkProgram(program)
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Shader link failed')
  gl.useProgram(program)

  const radii = new Float32Array(vertexCount)
  const indices = new Uint16Array(rings * sides * 6)
  for (let ring = 0; ring <= rings; ring++) {
    for (let side = 0; side < sides; side++) {
      const i = ring * sides + side, next = ring * sides + (side + 1) % sides
      radii[i] = ring / rings
      if (ring < rings) indices.set([i, next, i + sides, next, next + sides, i + sides], i * 6)
    }
  }
  const attribute = (name: string, components: number) => {
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    const location = gl.getAttribLocation(program, name)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, components, gl.FLOAT, false, 0, 0)
    return buffer
  }
  const geometry = attribute('a_position', 2)
  attribute('a_radius', 1)
  gl.bufferData(gl.ARRAY_BUFFER, radii, gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const uniform = (name: string) => gl.getUniformLocation(program, `u_${name}`)
  const viewport = uniform('viewport'), viewLocation = uniform('view'), center = uniform('center')
  const sourceLocation = uniform('source'), widthLocation = uniform('width'), outline = uniform('outline[0]')
  const pulls = uniform('pulls[0]'), influence = uniform('influence')
  return {
    upload(source: HTMLVideoElement | HTMLCanvasElement) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    },
    update(positions: Float32Array) {
      gl.bindBuffer(gl.ARRAY_BUFFER, geometry)
      gl.bufferData(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW)
    },
    draw(width: number, height: number, view: Projection, face: RubberFace, aspect: number, mirror: boolean,
      handles: Float32Array, weights: [number, number], contour: Float32Array) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(viewport, width, height)
      gl.uniform3f(viewLocation, view.x, view.y, view.scale)
      gl.uniform2f(center, face.pose.origin.x, face.pose.origin.y)
      gl.uniform2f(sourceLocation, aspect, mirror ? 1 : 0)
      gl.uniform1f(widthLocation, Math.hypot(face.pose.axis.x, face.pose.axis.y) * view.scale)
      gl.uniform4fv(pulls, handles)
      gl.uniform2f(influence, weights[0], weights[1])
      gl.uniform2fv(outline, contour)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    },
  }
}

function limitInwardPulls(first: ScreenPull, second: ScreenPull) {
  const x = second.start.x - first.start.x, y = second.start.y - first.start.y
  const gap = Math.hypot(x, y)
  if (gap < 1) return
  const ux = x / gap, uy = y / gap
  const inward1 = Math.max(0, first.drag.x * ux + first.drag.y * uy)
  const inward2 = Math.max(0, -second.drag.x * ux - second.drag.y * uy)
  const inward = inward1 + inward2
  // Keep the bridge between grips from folding when the two hands move toward each other.
  const limit = gap * .43
  if (inward <= limit) return
  const excess = (1 - limit / inward) * Math.min(first.influence, second.influence)
  first.drag.x -= ux * inward1 * excess
  first.drag.y -= uy * inward1 * excess
  second.drag.x += ux * inward2 * excess
  second.drag.y += uy * inward2 * excess
}

export function createRubberRenderer(layer: HTMLCanvasElement) {
  let mesh = createMesh(layer)
  let lastFace: RubberFace | null = null, lastSource: HTMLVideoElement | HTMLCanvasElement | null = null
  let lastFrame = -1
  const positions = new Float32Array(vertexCount * 2)
  const contour = new Float32Array((contourSamples + 1) * 4)
  const handles = new Float32Array(8)
  let width = 1, height = 1
  const clear = () => { lastFace = lastSource = null; lastFrame = -1 }
  layer.addEventListener('webglcontextlost', event => event.preventDefault())
  layer.addEventListener('webglcontextrestored', () => { mesh = createMesh(layer); clear() })
  return {
    resize(w: number, h: number) {
      width = w; height = h
      const dpr = Math.min(1.75, window.devicePixelRatio || 1)
      layer.width = Math.max(1, Math.round(width * dpr))
      layer.height = Math.max(1, Math.round(height * dpr))
    },
    clear,
    draw(source: HTMLVideoElement | HTMLCanvasElement, face: RubberFace, pose: RubberPose, view: Projection, pulls: Pull[]) {
      const video = source instanceof HTMLVideoElement
      if (video && (source.readyState < 2 || !source.videoWidth || !source.videoHeight)) return
      const frame = video ? source.currentTime : 0
      if (lastSource !== source || frame !== lastFrame) {
        mesh.upload(source)
        lastSource = source
        lastFrame = frame
      }
      if (face !== lastFace) {
        lastFace = face
        buildFaceVertices(face, positions)
        mesh.update(positions)
      }
      const screen = pulls.map(({ anchor, offset, influence }): ScreenPull => ({
        start: projectRubberPoint(fromFaceSpace(anchor, pose), view),
        drag: { x: offset.x * view.scale, y: offset.y * view.scale },
        influence,
      }))
      if (screen[0] && screen[1]) limitInwardPulls(screen[0], screen[1])
      handles.fill(0)
      for (const [index, { start, drag }] of screen.entries()) {
        handles.set([start.x, start.y, drag.x, drag.y], index * 4)
        const length = Math.hypot(drag.x, drag.y)
        if (length <= .01) continue
        const ux = drag.x / length, uy = drag.y / length
        const base = index * (contourSamples + 1) * 2
        for (let i = 0; i <= contourSamples; i++) {
          const vertex = (rings * sides + (i % contourSamples) * 4) * 2
          const x = view.x + positions[vertex]! * view.scale - start.x
          const y = view.y + positions[vertex + 1]! * view.scale - start.y
          contour[base + i * 2] = x * ux + y * uy
          contour[base + i * 2 + 1] = y * ux - x * uy
        }
      }
      const aspect = video ? source.videoWidth / source.videoHeight : source.width / source.height
      mesh.draw(width, height, view, face, aspect, video, handles, [screen[0]?.influence ?? 0, screen[1]?.influence ?? 0], contour)
    },
  }
}
