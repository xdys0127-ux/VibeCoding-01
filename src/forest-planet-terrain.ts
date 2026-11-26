import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { bridgeHalfWidth, bridgePoint, deckHeight, planetRadius } from './forest-planet-world'
import type { Bridge, makeWorld, Place } from './forest-planet-world'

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
    sand = [230, 215, 169]
  const rock = world.season === '겨울' ? [235, 241, 243] : [133, 136, 123]
  const plaza = position(world.plaza, 1)
  for (let y = 0; y < map.height; y++) {
    const lat = Math.PI / 2 - ((y + 0.5) / map.height) * Math.PI
    for (let x = 0; x < map.width; x++) {
      const lon = ((x + 0.5) / map.width) * 2 * Math.PI - Math.PI / 2
      const { elevation, water, land, theme } = world.sample(lon, lat)
      const depth = Math.min(1, -elevation / 0.58)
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
      const factor = water ? Math.pow(depth, 0.76) : Math.min(0.93, Math.max(0, (elevation - 0.39) * 2))
      const end = water ? depths : rock
      // Bands are equally spaced in elevation, so lines draw closer on steep terrain.
      const contour =
        !water && elevation > 0.115 && base === ground && elevation % 0.09 < 0.007 ? -10 : 0
      const grain = Math.floor(Math.random() * 8) - 4 + contour
      const i = (y * map.width + x) * 4
      for (let c = 0; c < 3; c++) pixels.data[i + c] = base[c] + (end[c] - base[c]) * factor + grain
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

export function buildBridge(b: Bridge, world: ReturnType<typeof makeWorld>) {
  const parts: T.BufferGeometry[] = []
  const shape = new T.BoxGeometry(1, 1, 1)

  const wood = b.style === '나무다리',
    stone = b.style === '돌다리'
  function anchor(along: number, across: number, above: number) {
    return position(bridgePoint(b, along, across), planetRadius + deckHeight(b, along) + above)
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
  const trim = wood ? '#866042' : stone ? '#a3978a' : '#b15f53'
  const count = wood ? 12 : stone ? 8 : 10
  for (let i = 0; i < count; i++) {
    const a = ((2 * i) / count - 1) * b.halfSpan,
      c = ((2 * (i + 1)) / count - 1) * b.halfSpan
    const up = position(bridgePoint(b, (a + c) / 2), 1)
    const color = wood
      ? i % 2
        ? '#c09872'
        : '#d5b387'
      : stone
        ? i % 2
          ? '#c9bcad'
          : '#b3b0a2'
        : '#bac8c7'
    beam(
      anchor(a, 0, -0.018),
      anchor(c, 0, -0.018),
      up,
      0.036,
      2 * bridgeHalfWidth * planetRadius + 0.025,
      color,
    )
    for (const s of [-1, 1]) {
      const side = s * (bridgeHalfWidth + 0.001)
      const rail = stone ? 0.045 : 0.12
      beam(anchor(a, side, rail), anchor(c, side, rail), up, stone ? 0.069 : 0.017, 0.018, trim)
      if (i % 3 === 0 || i === count - 1) {
        const p = bridgePoint(b, a, side)
        const floor = world.sample(p.lon, p.lat).elevation
        beam(
          position(p, planetRadius + floor - 0.014),
          anchor(a, side, rail),
          new T.Vector3(Math.cos(p.lon), 0, -Math.sin(p.lon)),
          0.021,
          0.024,
          trim,
        )
      }
    }
  }
  const geometry = mergeGeometries(parts)!
  addWalkingShape(geometry)
  const deck = new T.Mesh(geometry, new T.MeshLambertMaterial({ vertexColors: true }))
  deck.castShadow = deck.receiveShadow = true
  return deck
}
