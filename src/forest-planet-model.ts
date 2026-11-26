import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Appearance } from './forest-planet-look'
import type { Animal, Mood } from './forest-planet-world'

const shapes = {
  oval: new T.SphereGeometry(1, 14, 10),
  block: new T.BoxGeometry(1, 1, 1),
  ear: new T.ConeGeometry(1, 1, 3),
  ring: new T.TorusGeometry(1, 0.13, 6, 22),
  band: new T.TorusGeometry(1, 0.095, 6, 24, Math.PI),
}
const material = new T.MeshLambertMaterial({ vertexColors: true })
const coats: Record<Animal, string> = {
  양: '#fff2da',
  강아지: '#e5b477',
  고양이: '#eee2d5',
  토끼: '#fff1e5',
  너구리: '#be9171',
  햄스터: '#edb672',
}
const ink = '#382f41',
  milk = '#fff4db',
  pink = '#eea7a4',
  gold = '#e4ad51'
type Point = [number, number, number]

// Batch the rigid pieces of each moving joint into one colored mesh.
function joint(parent: T.Object3D, offset: Point = [0, 0, 0]) {
  const group = new T.Group()
  group.position.set(...offset)
  parent.add(group)
  const pieces: T.BufferGeometry[] = []
  function piece(shape: keyof typeof shapes, color: string, p: Point, s: Point, rot: Point = [0, 0, 0]) {
    const source = shapes[shape]
    const g = source.index ? source.toNonIndexed() : source.clone()
    g.applyMatrix4(
      new T.Matrix4().compose(
        new T.Vector3(...p),
        new T.Quaternion().setFromEuler(new T.Euler(...rot)),
        new T.Vector3(...s),
      ),
    )
    const rgb = new T.Color(color),
      buf = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < buf.length; i += 3) {
      buf[i] = rgb.r
      buf[i + 1] = rgb.g
      buf[i + 2] = rgb.b
    }
    g.setAttribute('color', new T.BufferAttribute(buf, 3))
    pieces.push(g)
  }
  function finish() {
    if (!pieces.length) return
    const geo = mergeGeometries(pieces)!
    group.add(new T.Mesh(geo, material))
    pieces.forEach((g) => g.dispose())
  }
  return { group, piece, finish }
}

export function makeResidentModel({ animal, feature, look }: Appearance) {
  const root = new T.Group(),
    coat = coats[animal],
    wardrobe = look.accessories
  const body = joint(root),
    head = joint(body.group, [0, 1.19, 0])
  const eyes = joint(head.group, [0, 0.077, 0])
  const brows = [-1, 1].map((side) => {
    const brow = joint(head.group, [side * 0.168, 0.173, 0.372])
    brow.piece('oval', ink, [0, 0, 0], [0.056, 0.016, 0.018])
    brow.finish()
    return brow.group
  })
  const sadTear = joint(head.group)
  const hip = 0.34
  const legs = [-1, 1].map((side) => {
    const leg = joint(body.group, [side * 0.15, hip, 0])
    leg.piece('oval', coat, [0, -0.15, 0.024], [0.113, 0.17, 0.125])
    leg.piece('oval', coat, [0, -0.247, 0.067], [0.114, 0.085, 0.135])
    leg.finish()
    return leg.group
  })
  body.piece('oval', coat, [0, 0.44, -0.015], [0.298, 0.27, 0.244])
  body.piece('oval', look.shirt, [0, 0.66, 0], [0.326, 0.315, 0.268])
  const arms = [-1, 1].map((side) => {
    const arm = joint(body.group, [side * 0.275, 0.8, 0])
    arm.piece('oval', coat, [side * 0.061, -0.197, 0.015], [0.099, 0.154, 0.107], [0, 0, side * 0.14])
    arm.piece('oval', look.shirt, [side * 0.042, -0.08, 0], [0.119, 0.14, 0.127], [0, 0, side * 0.18])
    arm.finish()
    return arm.group
  })
  if (look.top === '줄무늬 니트') {
    for (const [y, x, z] of [
      [0.58, 0.318, 0.264],
      [0.7, 0.33, 0.27],
    ])
      body.piece('oval', milk, [0, y, 0], [x, 0.033, z])
  } else if (look.top === '단추 셔츠') {
    for (const s of [-1, 1])
      body.piece('block', milk, [s * 0.083, 0.837, 0.218], [0.144, 0.084, 0.036], [0, 0, s * 0.42])
    for (const y of [0.74, 0.65, 0.56]) body.piece('oval', '#684f56', [0, y, 0.264], [0.02, 0.019, 0.01])
  } else if (look.top === '후드티') {
    body.piece('oval', look.shirt, [0, 0.85, -0.175], [0.32, 0.22, 0.215])
    for (const s of [-1, 1])
      body.piece('block', milk, [s * 0.068, 0.76, 0.253], [0.017, 0.139, 0.018], [0, 0, s * 0.12])
    body.piece('oval', milk, [0, 0.54, 0.231], [0.125, 0.048, 0.032])
  }
  if (animal === '너구리' || animal === '고양이' || animal === '강아지') {
    body.piece(
      'oval',
      animal === '너구리' ? '#936d5b' : coat,
      [0.088, 0.48, -0.31],
      [0.123, 0.29, 0.13],
      [-0.66, 0, -0.25],
    )
    if (animal === '너구리')
      body.piece('oval', '#65515a', [0.11, 0.575, -0.39], [0.121, 0.089, 0.137], [-0.66, 0, -0.25])
  } else body.piece('oval', milk, [0, 0.44, -0.247], [0.141, 0.13, 0.134])
  const wide = feature === '통통한 볼' ? 0.534 : 0.5
  head.piece('oval', coat, [0, 0.028, 0], [wide, 0.433, 0.425])
  for (const s of [-1, 1]) {
    if (animal === '토끼') {
      head.piece('oval', coat, [s * 0.221, 0.516, -0.017], [0.116, 0.292, 0.107], [0, 0, -s * 0.17])
      head.piece('oval', pink, [s * 0.228, 0.529, 0.066], [0.065, 0.211, 0.036], [0, 0, -s * 0.17])
    } else if (animal === '고양이') {
      head.piece('ear', coat, [s * 0.302, 0.381, 0], [0.24, 0.39, 0.23], [0, 0, -s * 0.24])
      head.piece('ear', pink, [s * 0.307, 0.398, 0.1], [0.132, 0.22, 0.12], [0, 0, -s * 0.24])
    } else if (animal === '강아지' || animal === '양') {
      head.piece(
        'oval',
        animal === '강아지' ? '#a16e4f' : coat,
        [s * 0.45, 0.072, -0.008],
        [0.134, 0.244, 0.142],
        [0, 0, s * 0.27],
      )
    } else {
      head.piece(
        'oval',
        animal === '너구리' ? '#66535a' : coat,
        [s * 0.348, 0.345, -0.023],
        [0.14, 0.148, 0.117],
      )
      head.piece('oval', pink, [s * 0.349, 0.35, 0.07], [0.083, 0.092, 0.048])
    }
    if (animal === '너구리')
      head.piece(
        'oval',
        '#795e57',
        [s * 0.172, 0.062, 0.355],
        [0.168, 0.115, 0.067],
        [0, s * 0.34, -s * 0.15],
      )
    head.piece('oval', pink, [s * 0.27, -0.087, 0.328], [0.083, 0.046, 0.035], [0, s * 0.43, 0])
    const eyeX = s * 0.167
    eyes.piece(
      'oval',
      ink,
      [eyeX, 0, 0.391],
      [0.052, feature === '날렵한 눈' ? 0.046 : feature === '동그란 눈' ? 0.095 : 0.078, 0.039],
      [0, s * 0.28, -s * 0.1],
    )
    eyes.piece('oval', '#fffaf0', [eyeX - 0.012, 0.029, 0.423], [0.018, 0.024, 0.011])
  }
  if (animal === '양') {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5
      head.piece('oval', milk, [Math.sin(a) * 0.318, 0.316, Math.cos(a) * 0.235], [0.151, 0.135, 0.15])
    }
    head.piece('oval', milk, [0, 0.403, 0], [0.261, 0.109, 0.243])
  }
  head.piece('oval', animal === '토끼' ? pink : ink, [0, -0.047, 0.427], [0.041, 0.029, 0.026])
  head.piece(
    'oval',
    feature === '도톰한 입술' ? '#c57580' : ink,
    [0, -0.129, 0.402],
    [feature === '도톰한 입술' ? 0.056 : 0.035, 0.019, 0.015],
  )
  sadTear.piece('oval', '#83cbdf', [0.176, -0.075, 0.397], [0.028, 0.058, 0.018])
  if (wardrobe.includes('안경')) {
    for (const s of [-1, 1]) {
      head.piece('ring', '#504559', [s * 0.171, 0.08, 0.438], [0.135, 0.111, 0.11], [0, s * 0.15, 0])
      head.piece('block', '#504559', [s * 0.34, 0.087, 0.28], [0.023, 0.027, 0.32], [0, s * 0.22, 0])
    }
    head.piece('block', '#504559', [0, 0.091, 0.444], [0.087, 0.026, 0.026])
  }
  if (wardrobe.includes('헤드셋')) {
    head.piece('band', '#415071', [0, 0.06, -0.012], [wide * 1.06, 0.463, 0.47])
    for (const s of [-1, 1]) {
      head.piece('oval', '#3e4964', [s * wide, 0.055, 0], [0.112, 0.169, 0.15])
      head.piece('oval', '#8bb6b4', [s * (wide + 0.065), 0.06, 0], [0.074, 0.123, 0.112])
    }
  }
  if (wardrobe.includes('귀걸이')) {
    for (const s of [-1, 1]) {
      head.piece('ring', gold, [s * 0.465, -0.107, 0.14], [0.066, 0.085, 0.073])
      head.piece('oval', '#faf0c6', [s * 0.465, -0.176, 0.14], [0.035, 0.041, 0.035])
    }
  }
  if (wardrobe.includes('목도리')) {
    body.piece('oval', '#be6673', [0, 0.878, 0.014], [0.326, 0.081, 0.247])
    body.piece('block', '#cc7681', [-0.14, 0.742, 0.228], [0.114, 0.246, 0.056], [0, 0, -0.22])
    body.piece('block', '#f5d49d', [-0.155, 0.65, 0.263], [0.115, 0.032, 0.013], [0, 0, -0.22])
  }
  if (wardrobe.includes('목걸이')) {
    body.piece('ring', gold, [0, 0.785, 0.043], [0.218, 0.115, 0.24], [0.85, 0, 0])
    for (const s of [-1, 1])
      body.piece('block', gold, [s * 0.081, 0.753, 0.257], [0.013, 0.21, 0.018], [0, 0, -s * 0.8])
    body.piece('block', '#edbc57', [0, 0.657, 0.283], [0.079, 0.079, 0.035], [0, 0, 0.785])
  }
  for (const j of [eyes, head, body, sadTear]) j.finish()
  function pose(t: number, mood: Mood, talking = false, walking = true) {
    const low = mood === '슬픔' || mood === '우울',
      angry = mood === '화남',
      happy = mood === '기쁨'
    const wave = Math.sin(t * (angry ? 12 : low ? 3.2 : 7)),
      stride = walking && !talking ? wave : 0
    legs.forEach((leg, i) => {
      leg.rotation.x = (i ? 1 : -1) * stride * (angry ? 0.79 : 0.49)
    })
    arms.forEach((arm, i) => {
      arm.rotation.x = talking
        ? -0.42 + wave * 0.23 * (i ? 1 : -1)
        : angry
          ? -1.3 + wave * 0.94
          : stride * (i ? -1 : 1) * (happy ? 0.85 : 0.26)
      arm.rotation.z = (i ? 1 : -1) * (angry ? 0.52 : 0.06)
    })
    body.group.position.y = Math.abs(stride) * (angry ? 0.065 : happy ? 0.042 : 0.016)
    head.group.rotation.x = low ? 0.27 : angry ? 0.14 : talking ? Math.sin(t * 6) * 0.075 : 0
    head.group.rotation.z = happy ? wave * 0.068 : 0
    eyes.group.scale.y = (happy && wave > 0) || Math.sin(t * 1.9) > 0.997 ? 0.19 : 1
    brows.forEach((brow, i) => {
      brow.visible = angry || low
      brow.rotation.z = (i ? 1 : -1) * (angry ? 0.41 : -0.3)
    })
    sadTear.group.visible = mood === '슬픔'
    sadTear.group.position.y = -Math.abs(wave) * 0.056
  }
  pose(0, '보통', false, false)
  function dispose() {
    root.traverse((obj) => {
      if (obj instanceof T.Mesh) obj.geometry.dispose()
    })
  }
  return { root, pose, dispose }
}
