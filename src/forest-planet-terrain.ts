import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  bridgeHalfWidth,
  bridgePoint,
  deckHeight,
  planetRadius,
  riverHalfWidth,
  riverMouth,
  riverSource,
  stairHalfRun,
  stairHalfWidth,
  stairLandingRun,
  stairPoint,
  stairRim,
  stairSteps,
  stepHeight,
} from './forest-planet-world'
import type { Bridge, makeWorld, Place, Stair } from './forest-planet-world'

export function position(p: Place, r = planetRadius) {
  return new T.Vector3(
    Math.sin(p.lon) * Math.cos(p.lat),
    Math.sin(p.lat),
    Math.cos(p.lon) * Math.cos(p.lat),
  ).multiplyScalar(r)
}

// A larger reference sphere reduces local curvature while preserving elevation above sea level.
export const walkingRadiusOffset = 1.12
function addWalkingShape(geometry: T.BufferGeometry) {
  const base = geometry.getAttribute('position'),
    expanded = new Float32Array(base.count * 3)
  const v = new T.Vector3()
  for (let i = 0; i < base.count; i++) {
    v.fromBufferAttribute(base, i)
    v.setLength(v.length() + walkingRadiusOffset).toArray(expanded, i * 3)
  }
  geometry.morphAttributes.position = [new T.Float32BufferAttribute(expanded, 3)]
}

export function buildTerrain(world: ReturnType<typeof makeWorld>) {
  const map = document.createElement('canvas')
  map.width = 768
  map.height = 384
  const ctx = map.getContext('2d')!
  const pixels = ctx.createImageData(map.width, map.height)
  const seasons: Record<string, number[]> = {
    봄: [143, 201, 129],
    여름: [118, 186, 131],
    가을: [195, 181, 117],
    겨울: [212, 230, 223],
  }
  const biomes: Record<string, number[]> = {
    사막: [233, 197, 142],
    도시: [169, 195, 162],
    바닷가: [231, 217, 172],
  }
  const shallows = [135, 221, 208],
    depths = [26, 66, 120],
    sand = [230, 215, 169],
    dirt = [194, 164, 121],
    pebble = [219, 206, 170]
  const plaza = position(world.plaza, 1)
  for (let y = 0; y < map.height; y++) {
    const lat = Math.PI / 2 - ((y + 0.5) / map.height) * Math.PI
    for (let x = 0; x < map.width; x++) {
      const lon = ((x + 0.5) / map.width) * 2 * Math.PI - Math.PI / 2
      const { elevation, water, ocean, land, theme, cliff } = world.sample(lon, lat)
      const depth = ocean ? Math.min(1, -elevation / 0.58) : 0.22
      const plazaDot =
        Math.cos(lat) * (Math.sin(lon) * plaza.x + Math.cos(lon) * plaza.z) + Math.sin(lat) * plaza.y
      const ground = land < -0.13 ? sand : (biomes[theme] ?? seasons[world.season])
      const base = water
        ? shallows
        : plazaDot > Math.cos(0.214)
          ? plazaDot < Math.cos(0.196)
            ? [169, 158, 126]
            : [216, 193, 149]
          : ground
      const factor = water ? Math.pow(depth, 0.76) : Number(cliff && base === ground)
      const stratum = (elevation - 0.065) % 0.15
      const end = water ? depths : stratum > 0.083 ? [199, 150, 113] : [178, 127, 99]
      const grain = Math.floor(Math.random() * 8) - 4
      const trail = !water && !cliff && plazaDot < Math.cos(0.187)
        ? world.trailDistance(lon, lat)
        : Infinity
      const dust = 1 - T.MathUtils.smoothstep(trail + grain * 0.0011, -0.008, 0.007)
      const edgeStone = grain > 1 && Math.abs(trail) < 0.006 ? 0.55 : 0
      const i = (y * map.width + x) * 4
      for (let c = 0; c < 3; c++) {
        const groundColor = T.MathUtils.lerp(base[c], end[c], factor)
        const pathColor = T.MathUtils.lerp(groundColor, dirt[c], dust)
        pixels.data[i + c] = T.MathUtils.lerp(pathColor, pebble[c], edgeStone) + grain
      }
      pixels.data[i + 3] = 255
    }
  }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(map)
  texture.colorSpace = T.SRGBColorSpace
  texture.magFilter = T.NearestFilter
  texture.wrapS = T.RepeatWrapping
  const geometry = new T.SphereGeometry(1, 320, 192)
  const points = geometry.getAttribute('position')
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i),
      z = points.getZ(i)
    const h = world.sample(Math.atan2(x, z), Math.asin(Math.max(-1, Math.min(1, y)))).elevation
    points.setXYZ(i, x * (planetRadius + h), y * (planetRadius + h), z * (planetRadius + h))
  }
  geometry.computeVertexNormals()
  addWalkingShape(geometry)
  const land = new T.Mesh(geometry, new T.MeshLambertMaterial({ map: texture }))
  land.receiveShadow = land.castShadow = true
  const sea = new T.Mesh(
    new T.SphereGeometry(planetRadius - 0.001, 192, 112),
    new T.MeshPhongMaterial({
      color: '#5ebec9',
      specular: '#a9dad8',
      shininess: 42,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
    }),
  )
  sea.receiveShadow = true
  return { land, sea }
}

export function buildRiver(world: ReturnType<typeof makeWorld>) {
  const rows = 240, columns = 16
  const points = [], colors = [], indices = []
  const blue = new T.Color('#338dad'), pale = new T.Color('#b6e1ea')
  const color = new T.Color()
  for (let row = 0; row <= rows; row++) {
    const lat = T.MathUtils.lerp(riverMouth - riverHalfWidth, riverSource + riverHalfWidth, row / rows)
    const beyond = Math.max(0, riverMouth - lat, lat - riverSource)
    const width = Math.sqrt(Math.max(0, riverHalfWidth ** 2 - beyond ** 2))
    const opacity = T.MathUtils.smoothstep(lat, -0.74, -0.59)
    for (let column = 0; column <= columns; column++) {
      const across = (2 * column / columns - 1) * width
      const p = world.riverPoint(lat, across)
      const height = world.riverLevel(p.lon, p.lat)
      const drop = world.riverLevel(p.lon, lat + 0.006) - world.riverLevel(p.lon, lat - 0.011)
      const streak = 0.5 + 0.5 * Math.sin(column * 2.9 + Math.sin(lat * 95))
      const foam = T.MathUtils.clamp(drop * (9 + 6 * streak), 0, 0.93)
      const ripple = (0.5 + Math.sin(lat * 550 + column * 0.45) * 0.5) * 0.11
      color.copy(blue).lerp(pale, Math.max(foam, ripple))
      points.push(...position(p, planetRadius + height + 0.002))
      colors.push(color.r, color.g, color.b, opacity)
      if (row < rows && column < columns) {
        const i = row * (columns + 1) + column, next = i + columns + 1
        indices.push(i, i + 1, next, next, i + 1, next + 1)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  addWalkingShape(geometry)
  const river = new T.Mesh(geometry, new T.MeshPhongMaterial({
    vertexColors: true, specular: '#3c5864', shininess: 48, transparent: true, depthWrite: false,
  }))
  river.renderOrder = 1
  river.receiveShadow = true
  return river
}

function crossingSlab(
  point: (along: number, across: number) => Place,
  [from, to]: [number, number],
  [left, right]: [number, number],
  height: (along: number, across: number, top: boolean) => number,
  tint: string,
) {
  const geometry = new T.BoxGeometry(1, 1, 1, 4, 1, 3)
  const points = geometry.getAttribute('position')
  const colors = new Float32Array(points.count * 3)
  const topColor = new T.Color(tint), bottomColor = topColor.clone().multiplyScalar(0.8)
  for (let i = 0; i < points.count; i++) {
    const along = T.MathUtils.lerp(from, to, 0.5 - points.getZ(i))
    const across = T.MathUtils.lerp(left, right, points.getX(i) + 0.5)
    const top = points.getY(i) > 0
    const v = position(point(along, across), planetRadius + height(along, across, top))
    points.setXYZ(i, v.x, v.y, v.z)
    const color = top ? topColor : bottomColor
    color.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  return geometry
}

function crossingMesh(parts: T.BufferGeometry[]) {
  const geometry = mergeGeometries(parts)!
  addWalkingShape(geometry)
  const mesh = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function buildStair(stair: Stair, world: ReturnType<typeof makeWorld>) {
  const parts: T.BufferGeometry[] = []
  const point = (along: number, across: number) => stairPoint(stair, along, across)
  for (let i = 0; i < stairSteps; i++) {
    const south = T.MathUtils.lerp(-stairHalfRun, stairHalfRun, i / stairSteps)
    const north = T.MathUtils.lerp(-stairHalfRun, stairHalfRun, (i + 1) / stairSteps)
    const top = stepHeight(stair, i + 1)
    const base = stair.bottom - 0.016
    parts.push(crossingSlab(point, [south, north], [-stairHalfWidth, stairHalfWidth],
      (_, __, upper) => upper ? top : base, i % 2 ? '#c29c80' : '#cba987'))
    for (const side of [-1, 1]) {
      const center = side * (stairHalfWidth + stairRim / 2)
      parts.push(crossingSlab(point, [south, north], [center - stairRim / 2, center + stairRim / 2],
        (_, __, upper) => upper ? top + 0.014 : base, '#ad886d'))
    }
  }
  for (const side of [-1, 1]) {
    const inner = side * stairHalfRun
    const outer = side * (stairHalfRun + stairLandingRun)
    const width = stairHalfWidth + stairRim
    const progress = (along: number) => Math.abs(along - inner) / stairLandingRun
    const landing = (along: number, across: number) =>
      point(along, across * T.MathUtils.lerp(1, 0.66, progress(along)))
    parts.push(crossingSlab(landing, [Math.min(inner, outer), Math.max(inner, outer)], [-width, width],
      (along, across, upper) => {
        const p = landing(along, across)
        const ground = world.sample(p.lon, p.lat).elevation
        const lip = T.MathUtils.lerp(0.004, -0.003, progress(along))
        return ground + (upper ? lip : -0.021)
      }, '#c2a17e'))
  }
  return crossingMesh(parts)
}

export function buildBridge(b: Bridge, world: ReturnType<typeof makeWorld>) {
  const parts: T.BufferGeometry[] = []
  const shape = new T.BoxGeometry(1, 1, 1)

  const wood = b.style === '나무다리'
  const point = (along: number, across: number) => bridgePoint(b, along, -across)
  function anchor(along: number, across: number, above: number) {
    return position(point(along, across), planetRadius + deckHeight(b, along) + above)
  }
  function beam(
    start: T.Vector3,
    end: T.Vector3,
    up: T.Vector3,
    height: number,
    width: number,
    color: string,
  ) {
    const m = new T.Object3D()
    const axis = end.clone().sub(start).normalize()
    const side = new T.Vector3().crossVectors(axis, up).normalize()
    m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(axis, side.clone().cross(axis), side))
    m.position.copy(start).lerp(end, 0.5)
    m.scale.set(start.distanceTo(end) + 0.001, height, width)
    m.updateMatrix()
    const piece = shape.clone().applyMatrix4(m.matrix)
    const rgb = new T.Color(color)
    const colors = new Float32Array(piece.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    piece.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(piece)
  }
  const trim = wood ? '#8d6445' : '#a28f7d'
  const count = 12
  const thickness = wood ? 0.028 : 0.036
  for (let i = 0; i < count; i++) {
    const a = ((2 * i) / count - 1) * b.halfSpan,
      c = ((2 * (i + 1)) / count - 1) * b.halfSpan
    const color = (wood ? ['#c89b6a', '#d7ad79', '#cc9f70'] : ['#bcaa96', '#c6b6a1', '#c2ad97'])[i % 3]
    const width = bridgeHalfWidth + 0.003
    parts.push(crossingSlab(point, [a, c], [-width, width],
      (along, _, upper) => deckHeight(b, along) + (upper ? 0.0015 : -thickness), color))
    for (const side of [-width, width]) {
      const up = position(point((a + c) / 2, side), 1)
      const rail = wood ? 0.087 : 0.034
      beam(anchor(a, side, rail), anchor(c, side, rail), up, wood ? 0.017 : 0.039, 0.018, trim)
      if (wood)
        beam(anchor(a, side, 0.039), anchor(c, side, 0.039), up, 0.011, 0.014, '#a67a54')
    }
  }
  for (const side of [-1, 1]) {
    const along = side * b.halfSpan
    const inner = side * (b.halfSpan - 0.026)
    const apronLength = 0.017
    const outer = side * (b.halfSpan + apronLength)
    const width = bridgeHalfWidth + 0.009
    parts.push(crossingSlab(point, [Math.min(inner, along), Math.max(inner, along)], [-width, width],
      (at, _, upper) => deckHeight(b, at) - (upper ? thickness : 0.081), '#a99176'))
    const progress = (at: number) => Math.abs(at - along) / apronLength
    const landing = (at: number, across: number) =>
      point(at, across * T.MathUtils.lerp(1, 0.78, progress(at)))
    parts.push(crossingSlab(landing, [Math.min(outer, along), Math.max(outer, along)], [-width, width],
      (at, across, upper) => {
        const p = landing(at, across)
        const ground = world.sample(p.lon, p.lat).elevation
        return ground + (upper ? T.MathUtils.lerp(0.003, -0.003, progress(at)) : -0.022)
      }, wood ? '#b99069' : '#b8a38b'))
  }
  for (const side of [-1, 1]) {
    const across = side * (bridgeHalfWidth + 0.003)
    const stations = wood ? [-1, -0.52, 0, 0.52, 1] : [-1, -0.47, 0.47, 1]
    for (const station of stations) {
      const along = station * b.halfSpan
      const p = point(along, across)
      beam(anchor(along, across, -0.025), anchor(along, across, wood ? 0.102 : 0.064),
        new T.Vector3(Math.cos(p.lon), 0, -Math.sin(p.lon)), 0.029, 0.028, trim)
    }
  }
  return crossingMesh(parts)
}
