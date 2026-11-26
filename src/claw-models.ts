import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { PlushKind } from './claw-game'

const boxGeometry = new THREE.BoxGeometry(1, 1, 1)
const roundedGeometry = new RoundedBoxGeometry(1, 1, 1, 2, .09)
const material = (color: number, roughness = .65, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const colors = {
  pink: material(0xf2aec9), rose: material(0xdd83a6), cream: material(0xffedb2),
  blue: material(0xb3d9eb), white: material(0xfffaf1), dark: material(0x685061),
  silver: material(0xd4dfe8, .25, .65), bed: material(0xd5e7ec),
}
function box(parent: THREE.Object3D, size: number[], position: number[], mat: THREE.Material | THREE.Material[], rounded = false) {
  const mesh = new THREE.Mesh(rounded ? roundedGeometry : boxGeometry, mat)
  mesh.scale.set(size[0]!, size[1]!, size[2]!)
  mesh.position.set(position[0]!, position[1]!, position[2]!)
  mesh.castShadow = true; mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function cylinder(parent: THREE.Object3D, radius: number, length: number, position: number[], mat: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16), mat)
  mesh.position.set(position[0]!, position[1]!, position[2]!); mesh.castShadow = true; parent.add(mesh)
  return mesh
}
function label(text: string, foreground: string, background: string, width: number, height: number) {
  const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 192
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = background; ctx.fillRect(0, 0, 768, 192)
  ctx.fillStyle = foreground; ctx.font = '600 58px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, 384, 100)
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }))
  return mesh
}
function star(parent: THREE.Object3D, x: number, y: number, z: number, size: number, mat: THREE.Material) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 + Math.PI / 2, radius = i % 2 ? size * .46 : size
    if (!i) shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
    else shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  shape.closePath()
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .03, bevelEnabled: false }), mat)
  mesh.position.set(x, y, z); parent.add(mesh)
}

/** Independent, code-built voxel dolls; no original Sketchfab mesh or texture is loaded.
 * Visual reference: Liam's “Chiikawa, Usagi & Hachiware - Fan Model” (characters by nagano).
 * https://sketchfab.com/3d-models/chiikawa-usagi-hachiware-fan-model-ba9d7c0fe9dc4a4cbfcc57a9bb6e5e18
 */
function pixelMaterial(kind: PlushKind, face: boolean) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const yellow = kind === 'usagi'
  ctx.fillStyle = yellow ? '#fff0b6' : '#fff9f0'; ctx.fillRect(0, 0, 64, 64)
  // A fixed pattern keeps the little fabric-like pixels consistent on all dolls.
  ctx.fillStyle = yellow ? '#e6d9a7' : '#e7e2df'
  for (const [x, y, w, h] of [[0, 4, 6, 8], [22, 0, 9, 5], [47, 7, 8, 7], [57, 34, 7, 10], [4, 47, 7, 8], [29, 55, 6, 9], [0, 25, 5, 7], [54, 58, 10, 6]]) ctx.fillRect(x!, y!, w!, h!)
  if (kind === 'hachiware') {
    ctx.fillStyle = '#7fb4cc'; ctx.fillRect(0, 0, 64, face ? 19 : 37)
    ctx.fillStyle = '#94c1d4'; ctx.fillRect(0, 3, 12, 6); ctx.fillRect(39, 0, 10, 7)
    ctx.fillStyle = '#6f9fb8'; ctx.fillRect(55, 11, 9, 8)
    if (face) { ctx.fillStyle = '#fff9f0'; ctx.fillRect(27, 13, 10, 10); ctx.fillRect(31, 8, 5, 7) }
  }
  if (face) {
    ctx.fillStyle = '#292b30'; ctx.fillRect(19, 27, 5, 16); ctx.fillRect(43, 27, 5, 16)
    ctx.fillStyle = '#414248'; ctx.fillRect(19, 27, 5, 4); ctx.fillRect(43, 27, 5, 4)
    ctx.fillStyle = '#efb9c6'; ctx.fillRect(3, 43, 12, 7); ctx.fillRect(51, 43, 13, 7)
    ctx.fillStyle = '#dfb0b9'; ctx.fillRect(31, 45, 5, 6)
  }
  const texture = new THREE.CanvasTexture(canvas); texture.magFilter = THREE.NearestFilter; texture.minFilter = THREE.NearestFilter; texture.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshStandardMaterial({ map: texture, roughness: .9 })
}
const plushMaterials = new Map<PlushKind, { side: THREE.Material; face: THREE.Material; body: THREE.Material; ear: THREE.Material }>()
export function createPlush(kind: PlushKind) {
  let mats = plushMaterials.get(kind)
  if (!mats) {
    mats = { side: pixelMaterial(kind, false), face: pixelMaterial(kind, true), body: material(kind === 'usagi' ? 0xf4e5b3 : 0xf5f0e9), ear: material(kind === 'hachiware' ? 0x83b4cc : kind === 'usagi' ? 0xffedb5 : 0xfff9ef) }
    plushMaterials.set(kind, mats)
  }
  const root = new THREE.Group(); root.name = kind
  box(root, [.48, .43, .38], [0, .37, 0], mats.body)
  for (const direction of [-1, 1]) {
    box(root, [.18, .16, .25], [direction * .15, .08, .03], mats.body)
    const arm = box(root, [.16, .25, .18], [direction * .32, .4, .01], mats.body)
    arm.rotation.z = direction * .24
  }
  box(root, [.78, .67, .61], [0, .84, .02], [mats.side, mats.side, mats.side, mats.side, mats.face, mats.side])
  for (const direction of [-1, 1]) {
    if (kind === 'hachiware') {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(.14, .18, 4), mats.ear)
      ear.position.set(direction * .22, 1.26, .02); ear.rotation.y = Math.PI / 4; ear.castShadow = true; root.add(ear)
    } else box(root, [kind === 'usagi' ? .17 : .16, kind === 'usagi' ? .43 : .14, .19], [direction * .23, kind === 'usagi' ? 1.38 : 1.23, .02], kind === 'usagi' ? mats.side : mats.ear)
  }
  return root
}

export function createMachine() {
  const root = new THREE.Group()
  // Rounded candy-coloured cabinet, with an open prize chute in the floor.
  box(root, [2.52, 1.2, 2.8], [.665, .73, 0], colors.pink, true)
  box(root, [.23, 1.2, 2.8], [-1.81, .73, 0], colors.pink, true)
  box(root, [1.18, 1.2, 1.8], [-1.14, .73, -.5], colors.pink)
  box(root, [1.15, .27, .12], [-1.17, 1.18, 1.34], colors.pink)
  box(root, [1.15, .25, .12], [-1.17, .27, 1.34], colors.pink)
  box(root, [3.95, .15, 2.92], [0, .2, 0], colors.rose, true)
  for (const x of [-1.48, 1.48]) for (const z of [-.98, .98]) cylinder(root, .17, .17, [x, .09, z], colors.cream)
  box(root, [3.45, .12, 1.65], [0, 1.34, -.425], colors.bed)
  box(root, [2.4, .12, .85], [.525, 1.34, .825], colors.bed)
  box(root, [.08, .12, .85], [-1.69, 1.34, .825], colors.bed)
  // A real hole aligned with the delivery animation, its dark interior and cream rim.
  box(root, [1.0, .06, .82], [-1.2, 1.02, .85], colors.dark)
  for (const x of [-1.72, -.68]) box(root, [.07, .09, .85], [x, 1.43, .85], colors.cream, true)
  for (const z of [.42, 1.27]) box(root, [1.1, .09, .07], [-1.2, 1.43, z], colors.cream, true)
  box(root, [3.6, 3.7, .09], [0, 3.28, -1.31], colors.blue, true)
  box(root, [3.4, 3.46, .04], [0, 3.3, -1.25], material(0xe0eef0), true)
  for (const x of [-1.78, 1.78]) for (const z of [-1.3, 1.3]) box(root, [.17, 3.8, .17], [x, 3.3, z], colors.pink, true)
  for (const x of [-1.78, 1.78]) box(root, [.2, .16, 2.75], [x, 1.47, 0], colors.cream, true)
  box(root, [3.75, .16, .18], [0, 1.47, 1.3], colors.cream, true)
  const roof = new THREE.Group(); root.add(roof); root.userData.roof = roof
  box(roof, [3.98, .49, 2.96], [0, 5.31, 0], colors.pink, true)
  box(roof, [4.07, .12, 3.04], [0, 5.08, 0], colors.cream, true)
  box(roof, [3.3, .42, .12], [0, 5.36, 1.49], colors.cream, true)
  const sign = label('LITTLE FRIENDS', '#91657c', '#ffedb2', 2.72, .39); sign.position.set(0, 5.36, 1.559); roof.add(sign)
  star(roof, -1.71, 5.36, 1.52, .13, colors.white); star(roof, 1.71, 5.36, 1.52, .13, colors.white)
  const lightMaterial = new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0xffeab6, emissiveIntensity: .4 })
  for (let i = 0; i < 9; i++) cylinder(root, .045, .025, [-1.52 + i * .38, 5.005, 1.13], lightMaterial)
  star(root, -1.2, 4.26, -1.19, .22, colors.cream); star(root, .97, 3.75, -1.19, .15, colors.pink)
  star(root, .42, 4.6, -1.19, .12, colors.white)
  const backLabel = label('make a little wish', '#9caeba', '#e0eef0', 2.2, .55); backLabel.position.set(0, 3.17, -1.19); root.add(backLabel)

  const glass = new THREE.MeshPhysicalMaterial({ color: 0xddeeff, transparent: true, opacity: .055, roughness: .2, metalness: .05, depthWrite: false, side: THREE.DoubleSide })
  const front = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.42), glass); front.position.set(0, 3.27, 1.3); root.add(front)
  for (const x of [-1.77, 1.77]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 3.42), glass); side.rotation.y = Math.PI / 2; side.position.set(x, 3.27, 0); root.add(side) }
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .23, depthWrite: false })
  const reflection = box(root, [.038, 2.15, .007], [1.49, 3.53, 1.31], shine); reflection.rotation.z = -.08
  box(root, [.015, .7, .007], [1.39, 4.22, 1.312], shine)
  // Front retrieval hatch and an exterior catch tray.
  for (const x of [-1.73, -.61]) box(root, [.12, .73, .13], [x, .75, 1.43], colors.cream, true)
  for (const y of [.42, 1.08]) box(root, [1.21, .13, .13], [-1.17, y, 1.43], colors.cream, true)
  box(root, [.99, .52, .025], [-1.17, .72, .41], colors.dark)
  const prizeLabel = label('PRIZE', '#9d6e86', '#ffedb2', .46, .1); prizeLabel.position.set(-1.17, 1.08, 1.502); root.add(prizeLabel)
  box(root, [1.4, .15, 1.8], [-1.18, .16, 2.06], colors.cream, true)
  for (const x of [-1.88, -.48]) box(root, [.08, .25, 1.76], [x, .28, 2.06], colors.pink, true)
  box(root, [1.4, .2, .08], [-1.18, .24, 2.94], colors.pink, true)
  // Decorative controls on the cabinet; the accessible controls live in the glass dock.
  const console = box(root, [1.86, .17, .43], [.68, 1.28, 1.53], colors.blue, true); console.rotation.x = -.09
  cylinder(root, .13, .06, [.19, 1.41, 1.55], colors.white)
  cylinder(root, .035, .22, [.19, 1.54, 1.55], colors.silver)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.11, 16, 10), colors.pink); ball.position.set(.19, 1.68, 1.55); root.add(ball)
  cylinder(root, .16, .08, [1.15, 1.44, 1.55], colors.cream)
  const frontTitle = label('PLAY A LITTLE', '#a06c87', '#f2aec9', 1.5, .35); frontTitle.position.set(.66, .73, 1.408); root.add(frontTitle)
  for (const x of [-1.37, 1.37]) box(root, [.045, .065, 2.4], [x, 4.97, -.02], colors.silver)
  return root
}

export function createClaw() {
  const root = new THREE.Group()
  cylinder(root, .2, .16, [0, -.04, 0], colors.pink)
  cylinder(root, .15, .18, [0, -.18, 0], colors.silver)
  const joints: { upper: THREE.Group; lower: THREE.Group }[] = []
  for (let i = 0; i < 3; i++) {
    const radial = new THREE.Group(); radial.rotation.y = i * Math.PI * 2 / 3; root.add(radial)
    const upper = new THREE.Group(); upper.position.set(.13, -.2, 0); radial.add(upper)
    cylinder(upper, .037, .35, [0, -.175, 0], colors.silver)
    const hinge = new THREE.Mesh(new THREE.SphereGeometry(.056, 10, 8), colors.rose); upper.add(hinge)
    const lower = new THREE.Group(); lower.position.y = -.35; upper.add(lower)
    cylinder(lower, .032, .31, [0, -.155, 0], colors.silver)
    box(lower, [.075, .09, .08], [0, -.31, 0], colors.cream, true)
    joints.push({ upper, lower })
  }
  return { root, close(value: number) { for (const joint of joints) { joint.upper.rotation.z = .98 - value * .78; joint.lower.rotation.z = -.55 - value * .55 } } }
}

export function createGantry() {
  const root = new THREE.Group()
  box(root, [3.06, .07, .08], [0, 4.93, 0], colors.silver)
  const carriage = new THREE.Group(); root.add(carriage)
  box(carriage, [.4, .12, .35], [0, 4.85, 0], colors.blue, true)
  const cable = cylinder(carriage, .019, 1, [0, 4.5, 0], colors.dark)
  return { root, update(x: number, y: number, z: number) { root.position.z = z; carriage.position.x = x; const length = Math.max(.06, 4.85 - y); cable.scale.y = length; cable.position.y = y + length / 2 } }
}
