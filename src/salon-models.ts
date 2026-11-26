import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CRYSTAL_AREA, MEDITATION_GUIDE, OUTFIT_COLORS, STATIONS } from './salon-world'
import type { Avatar, SalonPlayer } from './salon-world'
import { deepenAvatarColor } from './salon-colors'

const cube = new THREE.BoxGeometry(1, 1, 1), round = new RoundedBoxGeometry(1, 1, 1, 2, .12)
const ball = new THREE.SphereGeometry(1, 14, 10), tube = new THREE.CylinderGeometry(1, 1, 1, 16)
const mats = new Map<number, THREE.MeshStandardMaterial>()
const mat = (color: number) => { if (!mats.has(color)) mats.set(color, new THREE.MeshStandardMaterial({ color, roughness: .76 })); return mats.get(color)! }
function mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, at: number[], scale: number[]) {
  const object = new THREE.Mesh(geometry, mat(color)); object.position.set(at[0]!, at[1]!, at[2]!); object.scale.set(scale[0]!, scale[1]!, scale[2]!)
  object.castShadow = true; object.receiveShadow = true; parent.add(object); return object
}
const box = (p: THREE.Object3D, c: number, at: number[], size: number[], soft = true) => mesh(p, soft ? round : cube, c, at, size)
const sphere = (p: THREE.Object3D, c: number, at: number[], size: number[]) => mesh(p, ball, c, at, size)
const cylinder = (p: THREE.Object3D, c: number, at: number[], r: number, h: number) => mesh(p, tube, c, at, [r, h, r])
function star(p: THREE.Object3D, color: number, x: number, y: number, z: number, size: number) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? size * .45 : size; if (!i) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) }
  shape.closePath(); const result = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .035, bevelEnabled: false }), mat(color)); result.position.set(x, y, z); p.add(result); return result
}
// Bake static pieces into one vertex-coloured mesh: a dressed avatar is only six draw calls.
function bake(group: THREE.Group) {
  group.updateMatrixWorld(true)
  const geometries: THREE.BufferGeometry[] = []
  group.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return
    const original = object.geometry as THREE.BufferGeometry
    const geometry = original.index ? original.toNonIndexed() : original.clone()
    geometry.applyMatrix4(object.matrixWorld)
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position' && name !== 'normal') geometry.deleteAttribute(name)
    const color = (object.material as THREE.MeshStandardMaterial).color, count = geometry.getAttribute('position').count, values = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) { values[i * 3] = color.r; values[i * 3 + 1] = color.g; values[i * 3 + 2] = color.b }
    geometry.setAttribute('color', new THREE.BufferAttribute(values, 3)); geometries.push(geometry)
  })
  const geometry = mergeGeometries(geometries)!
  geometries.forEach(g => g.dispose())
  const result = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }))
  result.castShadow = true; result.receiveShadow = true
  return result
}
export function createSalonAvatar(avatar: Avatar) {
  const color = deepenAvatarColor(OUTFIT_COLORS[avatar.color]!), skin = [0xffe0c7, 0xf1c6a8, 0xdca783, 0xb77d60, 0x895944][avatar.skin]!, hair = deepenAvatarColor([0x67504e, 0x382e40, 0xa97852, 0xc8a986, 0x786582][avatar.hair]!)
  const root = new THREE.Group(), face = new THREE.Group(), torso = new THREE.Group()
  sphere(face, skin, [0, 1.04, .015], [.36, .36, .335])
  sphere(face, skin, [-.35, 1.03, .01], [.07, .1, .055]); sphere(face, skin, [.35, 1.03, .01], [.07, .1, .055])
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.369, 16, 10, 0, Math.PI * 2, 0, Math.PI * .47), mat(hair)); cap.position.y = 1.055; face.add(cap)
  for (const x of [-.23, 0, .22]) sphere(face, hair, [x, 1.27, .18], [.12, .11, .14])
  for (const side of [-1, 1]) {
    sphere(face, 0x352e42, [side * .13, 1.055, .319], [.037, .051, .022])
    sphere(face, 0xffffff, [side * .13 - .008, 1.07, .338], [.01, .014, .009])
    sphere(face, deepenAvatarColor(0xe9a0ae), [side * .235, .965, .27], [.065, .03, .015])
  }
  sphere(face, skin, [0, .998, .35], [.027, .025, .018])
  const smile = new THREE.Mesh(new THREE.TorusGeometry(.038, .008, 4, 8, Math.PI), mat(0x8f5a61)); smile.rotation.z = Math.PI; smile.position.set(0, .94, .326); face.add(smile)
  if (avatar.hat === 0) { sphere(face, color, [0, 1.385, -.015], [.31, .09, .28]); cylinder(face, deepenAvatarColor(0xf6ddab), [0, 1.48, -.015], .025, .07); star(face, deepenAvatarColor(0xffe6aa), -.19, 1.4, .2, .07) }
  else if (avatar.hat === 1) { cylinder(face, color, [0, 1.365, 0], .4, .035); const cone = new THREE.Mesh(new THREE.ConeGeometry(.26, .46, 16), mat(color)); cone.position.set(0, 1.59, -.03); cone.rotation.z = -.14; face.add(cone); star(face, deepenAvatarColor(0xffe6aa), .02, 1.52, .19, .075) }
  else if (avatar.hat === 2) { for (const side of [-1, 1]) { sphere(face, color, [side * .2, 1.5, 0], [.085, .2, .075]); sphere(face, deepenAvatarColor(0xf4c9d3), [side * .2, 1.52, .058], [.038, .13, .02]) } }
  else { box(face, color, [0, 1.36, 0], [.47, .14, .42]); cylinder(face, deepenAvatarColor(0xe9ce94), [0, 1.45, 0], .08, .05); star(face, deepenAvatarColor(0xffe6aa), 0, 1.365, .225, .07) }
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(.21, avatar.outfit === 2 ? .32 : .255, .46, 12), mat(color)); robe.position.y = .5; torso.add(robe)
  if (avatar.outfit === 0) {
    box(torso, deepenAvatarColor(0xffefd1), [0, .58, .232], [.1, .28, .03]); for (const x of [-.17, .17]) sphere(torso, deepenAvatarColor(0xffefd1), [x, .67, .14], [.09, .055, .08])
  } else if (avatar.outfit === 1) {
    const strap = box(torso, deepenAvatarColor(0xf5d99b), [0, .5, .25], [.065, .43, .025]); strap.rotation.z = -.6
    box(torso, deepenAvatarColor(0xffeac3), [-.2, .34, .23], [.23, .18, .1]); star(torso, deepenAvatarColor(0xb7a1d4), -.2, .35, .29, .05)
  } else if (avatar.outfit === 2) {
    cylinder(torso, deepenAvatarColor(0xf7e5cf), [0, .31, 0], .315, .035); star(torso, deepenAvatarColor(0xffe6aa), 0, .57, .25, .075)
  } else {
    for (const y of [.38, .5, .62]) box(torso, deepenAvatarColor(0xffecd1), [0, y, .226], [.35, .035, .03])
    sphere(torso, deepenAvatarColor(0xffecd1), [0, .72, .12], [.23, .06, .13])
  }
  const head = bake(face), body = bake(torso); root.add(body, head)
  const crossedPieces = new THREE.Group()
  for (const side of [-1, 1]) {
    sphere(crossedPieces, deepenAvatarColor(0xf4e8df), [side * .27, .36, .12], [.12, .08, .14])
    const shin = box(crossedPieces, deepenAvatarColor(0xf4e8df), [side * .085, .34 + side * .016, .23], [.4, .12, .14])
    shin.rotation.y = side * .4
    box(crossedPieces, color, [-side * .12, .35 + side * .016, .27], [.15, .11, .18])
  }
  const crossedLegs = bake(crossedPieces); crossedLegs.visible = false; root.add(crossedLegs)
  const limbs: THREE.Group[] = []
  for (let i = 0; i < 4; i++) {
    const arm = i < 2, side = i % 2 ? 1 : -1, pieces = new THREE.Group(), limb = new THREE.Group()
    if (arm) { sphere(pieces, color, [0, -.12, 0], [.095, .18, .095]); sphere(pieces, skin, [0, -.275, 0], [.075, .075, .072]); limb.position.set(side * .29, .68, 0) }
    else { cylinder(pieces, deepenAvatarColor(0xf4e8df), [0, -.12, 0], .09, .23); box(pieces, color, [0, -.26, .04], [.18, .1, .24]); limb.position.set(side * .135, .33, 0) }
    limb.add(bake(pieces)); root.add(limb); limbs.push(limb)
  }
  return { root, update(pose: SalonPlayer['pose'], phase: number, moving: boolean) {
    const seated = pose !== 'walk', meditation = pose === 'meditate'
    crossedLegs.visible = meditation
    root.position.y = meditation ? -.08 : seated ? .2 : 0
    head.rotation.z = moving && !seated ? Math.sin(phase) * .035 : 0
    body.position.y = head.position.y = !seated && moving ? Math.abs(Math.sin(phase)) * .035 : meditation ? Math.sin(phase * .18) * .012 : 0
    for (let i = 0; i < limbs.length; i++) {
      const limb = limbs[i]!, side = i % 2 ? 1 : -1
      limb.visible = i < 2 || !meditation
      limb.rotation.set(0, 0, 0)
      if (i < 2) { limb.rotation.x = seated ? -.58 : moving ? Math.sin(phase) * side * .42 : 0; limb.rotation.z = meditation ? side * -.26 : side * .12 }
      else { limb.rotation.x = seated ? -Math.PI / 2 : moving ? -Math.sin(phase) * side * .5 : 0; limb.rotation.z = meditation ? side * 1.05 : 0 }
    }
  }, dispose() { root.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }) } }
}
function chair(p: THREE.Object3D, x: number, z: number, color: number, angle = Math.PI) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = angle; p.add(g)
  cylinder(g, color, [0, .38, 0], .36, .19)
  box(g, color, [0, .75, -.29], [.64, .65, .12])
  for (const a of [-1, 1]) for (const b of [-1, 1]) box(g, 0xd4ad7b, [a * .22, .18, b * .22], [.065, .35, .065])
}
function plant(p: THREE.Object3D, x: number, z: number, height = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(height); p.add(g)
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.27, .19, .4, 12), mat(0xdeb2bd)); pot.position.y = .2; g.add(pot)
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; const leaf = sphere(g, i % 2 ? 0x8caf9c : 0xabc1a2, [Math.sin(a) * .2, .55 + i % 2 * .15, Math.cos(a) * .2], [.1, .31, .1]); leaf.rotation.z = Math.sin(a) * .6; leaf.rotation.x = Math.cos(a) * .6 }
}
function candle(p: THREE.Object3D, x: number, y: number, z: number) {
  cylinder(p, 0xe1be88, [x, y, z], .13, .06); cylinder(p, 0xfff1cf, [x, y + .15, z], .07, .25); sphere(p, 0xffcf76, [x, y + .32, z], [.035, .07, .035])
}
function roomWindow(p: THREE.Object3D, x: number, y: number, z: number, angle: number, curtainColor: number) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = angle; p.add(g)
  box(g, 0xf2dfbc, [0, 0, 0], [2.76, 2.2, .14], false)
  box(g, 0x7295ae, [0, 0, .085], [2.49, 1.93, .04], false)
  box(g, 0xffedcb, [0, 0, .13], [.07, 1.94, .06], false); box(g, 0xffedcb, [0, 0, .13], [2.5, .07, .06], false)
  box(g, 0xe8cfa6, [0, -1.14, .09], [3.02, .13, .3], false)
  star(g, 0xffe2a3, -.61, .49, .115, .14); sphere(g, 0xffe8ad, [.6, .47, .125], [.23, .23, .018])
  for (const side of [-1, 1]) for (let fold = 0; fold < 3; fold++) {
    box(g, curtainColor, [side * (1.38 + fold * .085), -.04, .18 + fold % 2 * .025], [.11, 2.35, .17])
  }
  box(g, 0xc99d69, [0, 1.23, .14], [3.35, .07, .07], false)
}
function wallSconce(p: THREE.Object3D, x: number, y: number, z: number, angle = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = angle; p.add(g)
  box(g, 0xbb8d59, [0, 0, 0], [.18, .42, .06])
  box(g, 0xd3ab70, [0, -.07, .12], [.07, .06, .25])
  sphere(g, 0xffdda0, [0, .1, .23], [.17, .22, .15])
  cylinder(g, 0xc79d63, [0, -.1, .23], .17, .05)
}
export function createSalonMap() {
  const pieces = new THREE.Group(), backPieces = new THREE.Group(), shellPieces = new THREE.Group()
  box(pieces, 0xb69ac3, [0, -.35, 0], [19.1, .7, 15.2]); box(pieces, 0xc5a17e, [0, -.05, 0], [18.8, .15, 14.9], false)
  // Staggered boards use solid vertex colours instead of a wood texture.
  const boardColors = [0xd9bb98, 0xe2c6a5, 0xd4b18e]
  for (let column = 0; column < 25; column++) {
    const x = -9.25 + (column + .5) * .74, offset = column % 2 * 1.45
    for (let row = -1; row < 6; row++) {
      const start = Math.max(-7.25, -7.25 + row * 2.9 + offset), end = Math.min(7.25, -7.25 + (row + 1) * 2.9 + offset)
      if (end > start) box(pieces, boardColors[(column + row + 3) % 3]!, [x, .034, (start + end) / 2], [.725, .016, end - start - .018], false)
    }
  }
  // Keep the back wall in the dollhouse view; the other three walls and ceiling
  // form a separately baked shell that can be revealed for the inside camera.
  box(backPieces, 0xd9bdce, [0, 2.2, -7.25], [19, 4.4, .23], false)
  box(backPieces, 0xc5a5b8, [0, .52, -7.1], [18.6, .94, .075], false)
  for (const y of [.13, 1.04, 4.23]) box(backPieces, 0xf5e2bf, [0, y, -7.035], [18.65, y > 4 ? .19 : .1, .14], false)
  for (let i = 0; i < 13; i++) box(backPieces, 0xe5c9b5, [-9 + i * 1.5, .56, -7.025], [.045, .86, .06], false)
  for (const x of [-5.3, 5.2]) roomWindow(backPieces, x, 2.64, -7.07, 0, 0xa896bd)
  for (const x of [-8.65, -1.8, 1.8, 8.65]) wallSconce(backPieces, x, 2.65, -7.04)
  for (const side of [-1, 1]) {
    const wallColor = side < 0 ? 0xc3d4c6 : 0xe7cfaa, panelColor = side < 0 ? 0x9ebbad : 0xd8b78f
    box(shellPieces, wallColor, [side * 9.3, 2.2, 0], [.24, 4.4, 14.6], false)
    box(shellPieces, panelColor, [side * 9.14, .52, 0], [.075, .94, 14.25], false)
    for (const y of [.13, 1.04, 4.23]) box(shellPieces, 0xf5e2bf, [side * 9.07, y, 0], [.14, y > 4 ? .19 : .1, 14.3], false)
    for (let i = 0; i < 10; i++) box(shellPieces, 0xe5c9b5, [side * 9.065, .56, -6.75 + i * 1.5], [.06, .86, .045], false)
    for (const z of [-3.8, 3.6]) roomWindow(shellPieces, side * 9.13, 2.64, z, -side * Math.PI / 2, side < 0 ? 0xc69daf : 0x91b5ac)
    wallSconce(shellPieces, side * 9.1, 2.65, .05, -side * Math.PI / 2)
  }
  box(shellPieces, 0xe1bfc9, [0, 2.2, 7.25], [19, 4.4, .23], false)
  box(shellPieces, 0xcfaab7, [0, .52, 7.1], [18.6, .94, .075], false)
  for (const y of [.13, 1.04, 4.23]) box(shellPieces, 0xf5e2bf, [0, y, 7.035], [18.65, y > 4 ? .19 : .1, .14], false)
  for (const x of [-6.9, -3.45, 3.45, 6.9]) wallSconce(shellPieces, x, 2.65, 7.04, Math.PI)
  const door = new THREE.Group(); door.position.z = 7.16; door.rotation.y = Math.PI; shellPieces.add(door)
  box(door, 0xf1d9b5, [0, 1.62, .025], [2.3, 3.3, .14], false)
  box(door, 0x91b4ac, [0, 1.55, .105], [1.99, 3.08, .06], false)
  for (const y of [.86, 2.25]) box(door, 0xb8d1bf, [0, y, .15], [1.6, 1.04, .035])
  sphere(door, 0xc99b5d, [.69, 1.5, .205], [.055, .055, .055])
  box(door, 0xd4b083, [0, .06, .12], [2.35, .1, .19], false)
  box(pieces, 0x91ad9e, [0, .064, 6.52], [2.5, .04, .78]); box(pieces, 0xc4d0ab, [0, .087, 6.52], [2.15, .015, .48])
  box(shellPieces, 0xf1e2c8, [0, 4.49, 0], [18.65, .18, 14.5], false)
  for (const x of [-6, 0, 6]) box(shellPieces, 0xe1c8a3, [x, 4.34, 0], [.13, .12, 14.25], false)
  for (const z of [-3.6, 3.6]) box(shellPieces, 0xe1c8a3, [0, 4.34, z], [18.3, .12, .13], false)
  cylinder(shellPieces, 0xc39a65, [0, 4.3, 0], .055, .28)
  mesh(shellPieces, new THREE.CylinderGeometry(.32, .59, .25, 24), 0xeec987, [0, 4.04, 0], [1, 1, 1])
  // A little bookcase and four rugs distinguish the spaces without blocking
  // either the north/south aisle or the full-width central crossing.
  box(pieces, 0xc5a891, [-.55, .85, -6.15], [1.8, 1.7, .58])
  for (const y of [.2, .78, 1.36]) { box(pieces, 0xf0dcc0, [-.55, y, -5.83], [1.66, .06, .15]); for (let i = 0; i < 7; i++) box(pieces, [0x9eabc5, 0xd3a5b8, 0xd9c386, 0x9ebbae][i % 4]!, [-1.2 + i * .21, y + .23, -5.88], [.15, .4 + i % 2 * .08, .33], false) }
  // Four rugs leave a wide, continuous central walkway.
  box(pieces, 0xb4c4d9, [-5.2, .045, -3.75], [6.55, .07, 5.35]); box(pieces, 0xd9adc3, [4.95, .045, -3.75], [7.05, .07, 5.35])
  box(pieces, 0x9fbca8, [-5.1, .045, 3.5], [6.6, .07, 5.25]); box(pieces, 0xada1cc, [5, .045, 3.3], [6.4, .07, 5.5])
  for (const x of [-8.2, -2.05]) box(pieces, 0xe4d4ac, [x, .09, 3.5], [.06, .025, 4.8])
  for (const z of [1.13, 5.87]) box(pieces, 0xe4d4ac, [-5.1, .09, z], [6.2, .025, .06])
  for (let i = 0; i < 9; i++) { const mark = star(pieces, 0xd7bf92, (i - 4) * .43, .06, .02, i === 4 ? .2 : .075); mark.rotation.x = -Math.PI / 2 }
  // Crystal altar.
  cylinder(pieces, 0xb2a1c9, [-5.6, .56, -4.2], .57, 1.05); cylinder(pieces, 0xe3c591, [-5.6, 1.13, -4.2], .83, .12)
  cylinder(pieces, 0xf1ddae, [-5.6, 1.25, -4.2], .37, .16)
  candle(pieces, -6.4, 1.15, -4.35); candle(pieces, -4.8, 1.15, -4.35)
  for (let i = 0; i < 5; i++) star(pieces, 0xedd7a9, -7.3 + i * .8, 2.1 + Math.sin(i) * .3, -5.6, .12)
  // Two independent tarot readers, each with an exclusive visitor chair.
  for (const x of [3.2, 6.65]) {
    box(pieces, 0xc3a382, [x, .66, -3.95], [2.22, .16, 1.3]); box(pieces, 0x9882b3, [x, .765, -3.95], [2.28, .06, 1.34])
    for (const a of [-.85, .85]) for (const b of [-.42, .42]) box(pieces, 0xc3a382, [x + a, .32, -3.95 + b], [.12, .64, .12])
    for (let i = 0; i < 3; i++) { const card = box(pieces, 0xf4e2ae, [x - .35 + i * .35, .81, -3.83], [.25, .03, .42], false); card.rotation.y = (i - 1) * .12; star(pieces, 0x9876af, x - .35 + i * .35, .835, -3.83, .045).rotation.x = -Math.PI / 2 }
    candle(pieces, x - .83, .82, -4.15); candle(pieces, x + .83, .82, -4.15)
    chair(pieces, x, -2.35, 0xc2a3c7); chair(pieces, x, -5.2, 0xad99bd, 0)
  }
  // Eight separate floor cushions, plenty of room for crossed legs.
  for (const station of STATIONS.filter(s => s.kind === 'meditation')) {
    cylinder(pieces, Number(station.id.slice(-1)) % 2 ? 0xe5d8b9 : 0xe4c9bf, [station.x, .14, station.z], .48, .18)
    cylinder(pieces, 0xf3e4cc, [station.x, .24, station.z], .13, .012)
  }
  box(pieces, 0xb28f78, [MEDITATION_GUIDE.x, .065, MEDITATION_GUIDE.z], [1.48, .13, 1.1])
  cylinder(pieces, 0xc7ab76, [MEDITATION_GUIDE.x, .18, MEDITATION_GUIDE.z], .47, .14)
  cylinder(pieces, 0xf0d6a7, [MEDITATION_GUIDE.x, .255, MEDITATION_GUIDE.z], .38, .025)
  for (const x of [-8.2, -1.9]) { plant(pieces, x, 5.9); candle(pieces, x, .1, 1.2) }
  // Four independent seats at the constellation drawing table.
  cylinder(pieces, 0xab98bd, [5, .35, 3.3], .52, .65); cylinder(pieces, 0xd4b987, [5, .73, 3.3], 1.12, .15); cylinder(pieces, 0x78799e, [5, .82, 3.3], 1.04, .04)
  for (const station of STATIONS.filter(s => s.kind === 'stars')) { cylinder(pieces, 0xe2c5c3, [station.x, .3, station.z], .38, .42); cylinder(pieces, 0xf4dba6, [station.x, .53, station.z], .35, .05) }
  plant(pieces, -8.1, -5.8, 1.25); plant(pieces, 8.3, -6.1, 1.2); plant(pieces, 8.4, 5.9, .9)
  const root = new THREE.Group(), backWall = bake(backPieces), interiorShell = new THREE.Group(), shell = bake(shellPieces)
  backWall.name = 'salon-back-wall'; shell.name = 'salon-interior-shell'; interiorShell.name = 'salon-interior'
  backWall.castShadow = shell.castShadow = false
  interiorShell.add(shell); interiorShell.visible = false
  const lampGlow = new THREE.Mesh(new THREE.CircleGeometry(.5, 24), new THREE.MeshBasicMaterial({ color: 0xffe3ad }))
  lampGlow.position.set(0, 3.91, 0); lampGlow.rotation.x = Math.PI / 2; interiorShell.add(lampGlow)
  root.add(bake(pieces), backWall, interiorShell)
  const crystal = new THREE.Mesh(new THREE.SphereGeometry(.66, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xb9c8ee, roughness: .12, metalness: .12, transparent: true, opacity: .7, emissive: 0x62599e, emissiveIntensity: .15 }))
  crystal.position.set(-5.6, 1.88, -4.2); root.add(crystal)
  const crystalCore = new THREE.Mesh(new THREE.IcosahedronGeometry(.26, 0), new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xc7b1ef, emissiveIntensity: .55, flatShading: true })); crystalCore.position.copy(crystal.position); root.add(crystalCore)
  const starLights: THREE.Mesh[] = []
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, light = new THREE.Mesh(new THREE.OctahedronGeometry(.16), new THREE.MeshStandardMaterial({ color: 0xf7dc9c, emissive: 0xffc45f, emissiveIntensity: .1 })); light.position.set(5 + Math.sin(a) * .73, .99, 3.3 + Math.cos(a) * .73); root.add(light); starLights.push(light) }
  const vertices = [new THREE.Vector3(5, 1, 4.03), new THREE.Vector3(5.73, 1, 3.3), new THREE.Vector3(5, 1, 2.57), new THREE.Vector3(4.27, 1, 3.3), new THREE.Vector3(5, 1, 4.03)]
  const constellation = new THREE.Line(new THREE.BufferGeometry().setFromPoints(vertices), new THREE.LineBasicMaterial({ color: 0xffdfa3, transparent: true, opacity: .2 })); root.add(constellation)
  const markers = new Map<string, THREE.Mesh>()
  for (const station of STATIONS) {
    const crystalArea = station.kind === 'crystal'
    const marker = new THREE.Mesh(crystalArea ? new THREE.RingGeometry(CRYSTAL_AREA.innerRadius, CRYSTAL_AREA.outerRadius, 64) : new THREE.RingGeometry(.5, .54, 32), new THREE.MeshBasicMaterial({ color: 0xfff1b3, transparent: true, opacity: crystalArea ? .25 : .68, side: THREE.DoubleSide, depthWrite: false }))
    marker.position.set(crystalArea ? CRYSTAL_AREA.x : station.x, .105, crystalArea ? CRYSTAL_AREA.z : station.z); marker.rotation.x = -Math.PI / 2; root.add(marker); markers.set(station.id, marker)
  }
  const boundaries = [CRYSTAL_AREA.innerRadius, CRYSTAL_AREA.outerRadius].map(radius => new THREE.RingGeometry(radius - .025, radius + .025, 64))
  const boundaryGeometry = mergeGeometries(boundaries)!; boundaries.forEach(geometry => geometry.dispose())
  const crystalBoundary = new THREE.Mesh(boundaryGeometry, new THREE.MeshBasicMaterial({ color: 0xf9dfa5, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }))
  crystalBoundary.position.set(CRYSTAL_AREA.x, .112, CRYSTAL_AREA.z); crystalBoundary.rotation.x = -Math.PI / 2; root.add(crystalBoundary)
  return { root, crystalCore, starLights, constellation, markers, setInteriorView(value: boolean) { interiorShell.visible = value } }
}
