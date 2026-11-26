import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, PlaneGeometry, SphereGeometry, SRGBColorSpace,
  TorusGeometry, Vector3,
} from 'three'
import { studioPixels } from './pixel-studio-state'
import type { Species, StudioLook, StudioSprite } from './pixel-studio-state'

const boxGeom = new BoxGeometry(1, 1, 1)
const roundGeom = new SphereGeometry(1, 12, 8, Math.PI / 12)
const cylinderGeom = new CylinderGeometry(1, 1, 1, 10)
const tipGeom = new ConeGeometry(1, 1, 4)
const ringGeom = new TorusGeometry(1, .19, 5, 10)
const mats = new Map<string, MeshStandardMaterial>()
const vertexMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: .92 })

function material(color: string) {
  if (!mats.has(color)) mats.set(color, new MeshStandardMaterial({ color, roughness: .86 }))
  return mats.get(color)!
}
function part(group: Group, geometry: BufferGeometry, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  const mesh = new Mesh(geometry, material(color))
  mesh.position.set(x, y, z)
  mesh.scale.set(w, h, d)
  group.add(mesh)
  return mesh
}
export const studioBox = (g: Group, c: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
  part(g, boxGeom, c, x, y, z, w, h, d)
export const studioRound = (g: Group, c: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
  part(g, roundGeom, c, x, y, z, w, h, d)
export const studioCylinder = (g: Group, c: string, x: number, y: number, z: number, w: number, h: number, d: number) =>
  part(g, cylinderGeom, c, x, y, z, w, h, d)

const mix = (color: string, other: string, factor: number) => '#' + new Color(color).lerp(new Color(other), factor).getHexString()
function link(g: Group, color: string, a: [number, number, number], b: [number, number, number], width: number, depth = width) {
  const from = new Vector3(...a), to = new Vector3(...b), center = from.clone().lerp(to, .5), axis = to.sub(from)
  const mesh = studioBox(g, color, center.x, center.y, center.z, width, axis.length(), depth)
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), axis.normalize())
}

function studioFace(look: StudioLook, y: number, rx: number, ry: number, rz: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 40; canvas.height = 30
  const ctx = canvas.getContext('2d')!
  const tint = mix(look.tone, '#48314f', .49)
  const pixel = (color: string, x: number, row: number, w: number, h: number) => {
    ctx.fillStyle = color; ctx.fillRect(x, row, w, h)
  }
  const line = (color: string, x: number, row: number, a: number, b: number, width = 1) => {
    const steps = Math.max(Math.abs(a - x), Math.abs(b - row))
    for (let i = 0; i <= steps; i++) pixel(color, Math.round(x + (a - x) * i / steps), Math.round(row + (b - row) * i / steps), width, width)
  }
  if (look.pattern === 'patch') {
    for (const [row, x, w] of [[5, 5, 9], [6, 3, 13], [8, 2, 16], [10, 2, 17], [15, 4, 14], [17, 5, 12], [18, 6, 9]]) {
      pixel(tint, x, row, w, row === 10 ? 5 : 2)
    }
  } else if (look.pattern === 'spots') {
    for (const [x, row, w] of [[8, 6, 3], [26, 5, 4], [21, 7, 2], [33, 10, 2], [3, 15, 3], [34, 19, 3]]) pixel(tint, x, row, w, 2)
  } else if (look.pattern === 'stripe') {
    for (const x of [13, 19, 25]) {
      pixel(tint, x, 1, 3, 4); pixel(tint, x + 1, 5, 2, 3)
    }
    for (const row of [17, 20]) { pixel(tint, 2, row, 4, 1); pixel(tint, 34, row, 4, 1) }
  }
  const ink = '#2b2939'
  for (const x of [10, 27]) {
    if (look.eyes === 'dot') { pixel(ink, x, 12, 3, 4); pixel('#fff6e0', x + 1, 12, 1, 1) }
    else if (look.eyes === 'oval') {
      pixel(ink, x - 1, 11, 5, 5); pixel(ink, x, 10, 3, 7); pixel('#fff6e0', x, 11, 2, 2)
    } else if (look.eyes === 'sleepy') {
      pixel(ink, x - 1, 13, 6, 1); pixel(ink, x + 1, 14, 3, 2)
    } else {
      const left = x < 20
      line(ink, x - 2, left ? 11 : 14, x + 3, left ? 14 : 11, 2)
      line(ink, x - 2, left ? 17 : 14, x + 3, left ? 14 : 17, 2)
    }
  }
  const blush = mix(look.tone, '#d68189', .62)
  pixel(blush, 5, 18, 5, 3); pixel(blush, 30, 18, 5, 3)
  if (look.mouth === 'open') {
    pixel(ink, 16, 18, 8, 4); pixel(ink, 17, 22, 6, 2); pixel('#d6838f', 18, 21, 4, 2)
  } else if (look.mouth === 'tiny') pixel(ink, 19, 20, 2, 2)
  else if (look.mouth === 'w') {
    for (const [x, row] of [[16, 19], [17, 20], [18, 21], [19, 20], [20, 19], [21, 20], [22, 21], [23, 20], [24, 19]]) pixel(ink, x, row, 1, 2)
  } else {
    pixel(ink, 16, 19, 2, 2); pixel(ink, 18, 21, 4, 2); pixel(ink, 22, 19, 2, 2)
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace; texture.magFilter = NearestFilter; texture.minFilter = NearestFilter; texture.generateMipmaps = false
  const geometry = new PlaneGeometry(rx * 1.9, ry * 1.61, 10, 8)
  const vertices = geometry.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), v = vertices.getY(i)
    vertices.setZ(i, rz * Math.sqrt(Math.max(.08, 1 - (x / rx) ** 2 - (v / ry) ** 2)) + .028)
  }
  // The face follows the contour of the faceted head, including when it turns.
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .5, side: DoubleSide }))
  mesh.position.y = y
  return { mesh, dispose() { geometry.dispose(); mesh.material.dispose(); texture.dispose() } }
}

export function makeStudioAnimal(animal: Species, look: StudioLook) {
  const group = new Group(), tone = look.tone
  const soft = mix(tone, '#fff3d7', .5), shadow = mix(tone, '#744759', .32), tint = mix(tone, '#cf7889', .45)
  const headY = animal === 'frog' ? 1.29 : 1.48
  const rx = animal === 'frog' ? .73 : animal === 'dog' ? .62 : .66, ry = animal === 'frog' ? .46 : .55, rz = .57
  studioRound(group, tone, 0, .54, -.05, .49, .54, .42)
  studioRound(group, soft, 0, .51, .265, .31, .34, .16)
  for (const side of [-1, 1]) {
    studioRound(group, tone, side * .30, .15, .23, .23, .17, .31)
    const limb = studioRound(group, tone, side * .42, .53, .27, .155, .26, .175)
    limb.rotation.z = side * .37
    if (side === 1) limb.name = 'wave-arm'
  }
  if (animal === 'cat' || animal === 'dog') {
    const tail = studioRound(group, shadow, .50, .45, -.36, .15, .47, .17)
    tail.rotation.z = -.78
  } else if (animal === 'rabbit') studioRound(group, soft, .33, .31, -.38, .24, .22, .23)
  studioRound(group, tone, 0, headY, 0, rx, ry, rz)
  if (animal === 'dog') studioRound(group, soft, 0, headY - .21, .46, .31, .18, .114)
  for (const side of [-1, 1]) {
    if (animal === 'rabbit') {
      const ear = studioRound(group, tone, side * .302, 2.22, -.07, .165, .52, .15)
      ear.rotation.z = -side * .16
      const inset = studioRound(group, tint, side * .314, 2.25, .043, .099, .393, .058)
      inset.rotation.z = -side * .16
    } else if (animal === 'cat') {
      const ear = part(group, tipGeom, tone, side * .46, 1.98, 0, .34, .65, .28)
      ear.rotation.y = Math.PI / 4; ear.rotation.z = -side * .32
      const inner = part(group, tipGeom, tint, side * .45, 1.99, .175, .20, .42, .12)
      inner.rotation.y = Math.PI / 4; inner.rotation.z = -side * .32
    } else if (animal === 'frog') {
      studioRound(group, tone, side * .43, 1.66, .025, .30, .31, .27)
      studioRound(group, soft, side * .455, 1.67, .24, .17, .18, .095)
    } else if (animal === 'bear') {
      studioRound(group, tone, side * .47, 1.89, -.018, .238, .236, .17)
      studioRound(group, soft, side * .47, 1.90, .112, .134, .135, .065)
    } else {
      const ear = studioRound(group, shadow, side * .58, 1.45, .045, .19, .44, .22)
      ear.rotation.z = side * .35
    }
  }
  if (look.pattern === 'spots' || look.pattern === 'patch') studioRound(group, shadow, -.322, .67, .275, .125, .12, .075)
  const face = studioFace(look, headY, rx, ry, rz)
  group.add(face.mesh)

  if (look.accessories.includes('headphones')) {
    const dark = '#324c60'
    const bandY = headY + .43
    link(group, dark, [-.68, headY + .08, .055], [-.49, bandY + .12, -.015], .065, .19)
    link(group, dark, [-.49, bandY + .12, -.015], [0, bandY + .22, -.06], .065, .19)
    link(group, dark, [0, bandY + .22, -.06], [.49, bandY + .12, -.015], .065, .19)
    link(group, dark, [.49, bandY + .12, -.015], [.68, headY + .08, .055], .065, .19)
    for (const side of [-1, 1]) {
      studioRound(group, '#283942', side * (rx + .012), headY + .01, .05, .145, .225, .228)
      studioRound(group, '#566e80', side * (rx + .092), headY + .01, .07, .107, .167, .181)
      studioBox(group, '#f4d583', side * (rx + .168), headY + .02, .092, .036, .08, .081)
    }
  }
  if (look.accessories.includes('buds')) for (const side of [-1, 1]) {
    studioRound(group, '#faf7df', side * (rx - .075), headY - .13, .29, .075, .082, .072)
    studioBox(group, '#f5f4e9', side * (rx - .07), headY - .22, .322, .059, .16, .06)
  }
  if (look.accessories.includes('earring')) part(group, ringGeom, '#dab06b', rx - .025, headY - .30, .32, .113, .128, .091)
  if (look.accessories.includes('necklace')) {
    const chain = part(group, ringGeom, '#d2a464', 0, .85, .045, .37, .13, .29)
    chain.rotation.x = Math.PI / 2 - .21
    const charm = studioBox(group, '#f6d880', 0, .74, .427, .126, .126, .04); charm.rotation.z = Math.PI / 4
  }
  if (look.accessories.includes('phone')) {
    const phone = new Group()
    phone.position.set(-.46, .55, .425); phone.rotation.set(-.17, -.24, -.23)
    studioBox(phone, '#3e465d', 0, 0, 0, .21, .34, .064)
    studioBox(phone, '#88c9c9', 0, .014, .037, .164, .262, .019)
    studioBox(phone, '#fcdfb3', 0, -.14, .040, .058, .024, .012)
    group.add(phone)
  }
  return { group, dispose: face.dispose }
}

export function makeStudioProp(sprite: StudioSprite) {
  const { width, height } = sprite, pixels = studioPixels(sprite)
  const unit = 1.35 / Math.max(width, height), half = width * unit / 2
  const depth = .09 + Math.min(width, height) * unit * .15
  const vertices: number[] = [], colors: number[] = [], color = new Color()
  const opaque = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && pixels[(y * width + x) * 4 + 3] > 127
  const quad = (a: number[], b: number[], c: number[], d: number[], tint: number) => {
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d)
    for (let i = 0; i < 6; i++) colors.push(color.r * tint, color.g * tint, color.b * tint)
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (!opaque(x, y)) continue
    const i = (y * width + x) * 4
    color.setRGB(pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255, SRGBColorSpace)
    const l = x * unit - half, r = l + unit, b = (height - y - 1) * unit, t = b + unit, d = depth / 2
    quad([l, b, d], [r, b, d], [r, t, d], [l, t, d], 1)
    quad([r, b, -d], [l, b, -d], [l, t, -d], [r, t, -d], .72)
    if (!opaque(x - 1, y)) quad([l, b, -d], [l, b, d], [l, t, d], [l, t, -d], .70)
    if (!opaque(x + 1, y)) quad([r, b, d], [r, b, -d], [r, t, -d], [r, t, d], .73)
    if (!opaque(x, y - 1)) quad([l, t, d], [r, t, d], [r, t, -d], [l, t, -d], .91)
    if (!opaque(x, y + 1)) quad([l, b, -d], [r, b, -d], [r, b, d], [l, b, d], .64)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const group = new Group()
  group.add(new Mesh(geometry, vertexMaterial))
  return { group, dispose() { geometry.dispose() } }
}

export function makeStudioBuiltin(name: string) {
  const group = new Group()
  if (name === 'lamp') {
    studioCylinder(group, '#b77a56', 0, .08, 0, .33, .16, .29)
    studioCylinder(group, '#e6b183', 0, .48, 0, .09, .83, .09)
    studioRound(group, '#efb587', 0, .94, 0, .51, .34, .44)
    studioCylinder(group, '#f1d49b', 0, .79, 0, .455, .09, .39)
    for (const [x, z] of [[-.24, -.10], [.19, .1], [0, .27]]) studioRound(group, '#fbdfb1', x, 1.18 - Math.abs(z) * .39, z, .079, .026, .076)
  } else if (name === 'plant') {
    studioCylinder(group, '#bf775c', 0, .24, 0, .275, .48, .25)
    studioCylinder(group, '#e6a489', 0, .477, 0, .31, .09, .28)
    studioCylinder(group, '#5a503a', 0, .526, 0, .262, .035, .234)
    for (const [x, y, z, angle] of [[0, .94, 0, .09], [.23, .82, .11, -.63], [-.21, .77, -.06, .66], [.08, .81, -.18, -.32]]) {
      const leaf = studioRound(group, x < 0 ? '#5e8550' : '#92ac63', x, y, z, .136, .34, .083)
      leaf.rotation.z = angle
    }
  } else {
    studioCylinder(group, '#dfb764', 0, .57, 0, .41, .13, .40)
    for (const x of [-.23, .23]) for (const z of [-.225, .225]) studioBox(group, '#ad8150', x, .27, z, .115, .54, .115)
    studioRound(group, '#895c4b', -.12, .637, .05, .04, .017, .04)
    studioRound(group, '#895c4b', .12, .637, .05, .04, .017, .04)
  }
  return { group, dispose() {} }
}
