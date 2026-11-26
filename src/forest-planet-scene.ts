import * as T from 'three'
import { makeWorld, pick } from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import { makeResidentModel } from './forest-planet-model'
import { makeSceneryFootprints, residentRadius } from './forest-planet-path'
import type { Appearance, Look } from './forest-planet-look'

export type Resident = Place & {
  name: string
  animal: Animal
  feature: Feature
  mood: Mood
  until: number
  heading: number
  talk: boolean
  look: Look
}
const radius = 3
const up = new T.Vector3(0, 1, 0)
const position = (p: Place, r = radius) =>
  new T.Vector3(
    Math.sin(p.lon) * Math.cos(p.lat),
    Math.sin(p.lat),
    Math.cos(p.lon) * Math.cos(p.lat),
  ).multiplyScalar(r)
export function forestScene(
  host: HTMLElement,
  world: ReturnType<typeof makeWorld>,
  origin: Place,
  starting: Place[],
) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false })
  renderer.setClearColor(0, 0)
  host.append(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 60)
  scene.add(new T.HemisphereLight(0xfff7e6, 0xbac6d6, 2.25))
  const light = new T.DirectionalLight(0xffedd7, 2)
  light.position.set(-4, 7, 6)
  scene.add(light)
  const map = document.createElement('canvas')
  map.width = 768
  map.height = 384
  const ctx = map.getContext('2d')!,
    pixels = ctx.createImageData(map.width, map.height)
  const landColors: Record<string, string> = {
    봄: '#8fc981',
    여름: '#76ba83',
    가을: '#c3b575',
    겨울: '#d4e6df',
  }
  const colors = [
    '#499bb1',
    '#79c4c7',
    '#eddbad',
    landColors[world.season],
    '#e9c58e',
    '#a9c3a2',
    '#e7d9ac',
  ].map((s) => [1, 3, 5].map((k) => parseInt(s.slice(k, k + 2), 16)))
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const { land, water, theme } = world.sample(
        ((x + 0.5) / map.width) * 2 * Math.PI - Math.PI / 2,
        Math.PI / 2 - ((y + 0.5) / map.height) * Math.PI,
      )
      const color =
        colors[
          water
            ? land < -0.38
              ? 0
              : 1
            : land < -0.13
              ? 2
              : theme === '사막'
                ? 4
                : theme === '도시'
                  ? 5
                  : theme === '바닷가'
                    ? 6
                    : 3
        ]
      const noise = Math.random(),
        delta = water
          ? noise > 0.97
            ? 18
            : Math.floor(land * 5) * 2
          : Math.floor(land * 6) * 2 + (noise > 0.88 ? 10 : noise < 0.07 ? -9 : 0)
      const i = (y * map.width + x) * 4
      for (let c = 0; c < 3; c++) pixels.data[i + c] = color[c] + delta
      pixels.data[i + 3] = 255
    }
  ctx.putImageData(pixels, 0, 0)
  const texture = new T.CanvasTexture(map)
  texture.colorSpace = T.SRGBColorSpace
  texture.magFilter = T.NearestFilter
  const globe = new T.Mesh(
    new T.SphereGeometry(radius, 96, 64),
    new T.MeshLambertMaterial({ map: texture }),
  )
  scene.add(globe)
  const geometries = {
    cube: new T.BoxGeometry(1, 1, 1),
    leaf: new T.IcosahedronGeometry(1, 0),
    cone: new T.ConeGeometry(1, 1, 6),
    round: new T.SphereGeometry(1, 7, 5),
  }
  type Shape = keyof typeof geometries
  const batches = new Map<Shape, { matrix: T.Matrix4; color: string }[]>()
  function decor(
    p: Place,
    shape: Shape,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const normal = position(p, 1),
      rotation = new T.Quaternion().setFromUnitVectors(up, normal)
    const point = new T.Vector3(x, y, z).applyQuaternion(rotation).addScaledVector(normal, radius)
    if (!batches.has(shape)) batches.set(shape, [])
    batches
      .get(shape)!
      .push({ matrix: new T.Matrix4().compose(point, rotation, new T.Vector3(w, h, d)), color })
  }
  const footprints = makeSceneryFootprints()
  const reserved = starting.map((p) => position(p, 1))
  for (let i = 0; i < 550; i++) {
    const p = { lon: Math.random() * 6.283, lat: Math.asin(Math.random() * 2 - 1) }
    const { water, theme } = world.sample(p.lon, p.lat)
    if (water) continue
    const r = Math.random()
    const house = r < 0.13 && theme !== '사막'
    const tree = theme === '숲' || r > 0.63
    const propRadius = house
      ? 0.24
      : theme === '도시'
        ? 0.15
        : theme === '사막'
          ? 0.12
          : tree
            ? 0.23
            : 0.1
    if (reserved.some((v) => v.distanceTo(position(p, 1)) * radius < propRadius + residentRadius + 0.035)) continue
    footprints.add(p, propRadius)
    if (house) {
      decor(p, 'cube', '#fff0ce', 0, 0.1, 0, 0.24, 0.2, 0.22)
      decor(p, 'cone', pick(['#cf7769', '#668ba1', '#c8945d']), 0, 0.25, 0, 0.23, 0.16, 0.22)
      decor(p, 'cube', '#795f56', 0, 0.066, 0.114, 0.06, 0.13, 0.015)
      decor(p, 'cube', '#bd8266', 0.064, 0.275, -0.035, 0.044, 0.13, 0.05)
    } else if (theme === '도시') {
      const h = 0.2 + r * 0.28
      decor(p, 'cube', pick(['#d8bac9', '#b0c9d5', '#f2dba4']), 0, h / 2, 0, 0.2, h, 0.16)
      decor(p, 'cube', '#536c81', 0, h * 0.7, 0.084, 0.12, 0.035, 0.01)
    } else if (theme === '사막') {
      decor(p, 'round', '#83a783', 0, 0.11, 0, 0.06, 0.18, 0.07)
      decor(p, 'round', '#91b18a', 0.07, 0.13, 0, 0.05, 0.065, 0.045)
    } else if (tree) {
      decor(p, 'cube', '#8c7255', 0, 0.1, 0, 0.065, 0.21, 0.07)
      const leaves =
        world.season === '겨울'
          ? '#dee9dc'
          : world.season === '가을'
            ? pick(['#cb865a', '#e4ae69'])
            : pick(['#508e62', '#74aa70', '#94be77'])
      decor(p, 'leaf', leaves, 0, 0.23, 0, 0.16, 0.23, 0.15)
      decor(p, 'leaf', leaves, 0.09, 0.19, 0, 0.12, 0.14, 0.12)
      if (world.season !== '겨울' && i % 3 === 0)
        decor(p, 'round', '#ed9d83', 0.07, 0.32, 0.075, 0.037, 0.04, 0.037)
    } else {
      decor(p, 'round', '#76a475', 0, 0.035, 0, 0.085, 0.05, 0.08)
      decor(p, 'round', pick(['#f5b8b0', '#faf0a9', '#f9eddb']), 0.025, 0.085, 0, 0.044, 0.034, 0.04)
    }
  }
  for (const [key, items] of batches) {
    const mesh = new T.InstancedMesh(
      geometries[key],
      new T.MeshLambertMaterial({ flatShading: true }),
      items.length,
    )
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix)
      mesh.setColorAt(i, new T.Color(item.color))
    })
    scene.add(mesh)
  }
  const view = { ...origin, zoom: 1 }
  const actors = new Map<
    Resident,
    {
      model: ReturnType<typeof makeResidentModel>
      look: Look
      label: HTMLButtonElement
      emote: HTMLSpanElement
    }
  >()
  function canStand(p: Place) {
    return !world.sample(p.lon, p.lat).water && !footprints.blocked(p)
  }
  function arrival(center: Place) {
    for (let i = 0; i < 150; i++) {
      const place = world.location(i < 90 ? center : undefined)
      if (
        canStand(place) &&
        !holes.some((h) => position(h.place, 1).distanceTo(position(place, 1)) < 0.08)
      )
        return place
    }
    return { ...origin }
  }
  const holes: { place: Place; mesh: T.Mesh }[] = []
  function hole(place: Place) {
    const mesh = new T.Mesh(
      new T.CircleGeometry(0.18, 12),
      new T.MeshBasicMaterial({ color: '#583c36' }),
    )
    mesh.position.copy(position(place, 3.009))
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), position(place, 1))
    scene.add(mesh)
    holes.push({ place, mesh })
  }
  const ray = new T.Raycaster()
  function pointAt(clientX: number, clientY: number) {
    const rect = host.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    )
  }
  function ground(x: number, y: number): Place | null {
    pointAt(x, y)
    const hit = ray.ray.intersectSphere(new T.Sphere(new T.Vector3(), radius), new T.Vector3())
    return hit ? { lon: Math.atan2(hit.x, hit.z), lat: Math.asin(hit.y / radius) } : null
  }
  function at(x: number, y: number) {
    pointAt(x, y)
    const hit = ray.intersectObjects(scene.children, true)[0]
    let obj: T.Object3D | null | undefined = hit?.object
    while (obj) {
      if (obj.userData.resident) return obj.userData.resident as Resident
      obj = obj.parent
    }
  }
  const studio = new T.Scene()
  const previewLight = new T.DirectionalLight(0xffefd9, 1.65)
  previewLight.position.set(-3, 5, 4)
  studio.add(new T.HemisphereLight(0xfff8e8, 0xd0c9d7, 1.85), previewLight)
  const previewTarget = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const previewCamera = new T.OrthographicCamera(-1, 1, 1.16, -1.16, 0.1, 18)
  let mannequin: ReturnType<typeof makeResidentModel> | undefined,
    previousLook = ''
  function preview(canvas: HTMLCanvasElement, appearance: Appearance, angle = 0.2) {
    const key = JSON.stringify([appearance.animal, appearance.feature, appearance.look])
    if (key !== previousLook || !mannequin) {
      if (mannequin) {
        studio.remove(mannequin.root)
        mannequin.dispose()
      }
      mannequin = makeResidentModel(appearance)
      studio.add(mannequin.root)
      previousLook = key
    }
    const { width, height } = canvas
    previewTarget.setSize(width, height)
    previewCamera.right = (1.16 * width) / height
    previewCamera.left = -previewCamera.right
    previewCamera.updateProjectionMatrix()
    previewCamera.position.set(Math.sin(angle) * 4, 1.55, Math.cos(angle) * 4)
    previewCamera.lookAt(0, 0.99, 0)
    const buffer = new Uint8Array(width * height * 4)
    renderer.setRenderTarget(previewTarget)
    try {
      renderer.render(studio, previewCamera)
      renderer.readRenderTargetPixels(previewTarget, 0, 0, width, height, buffer)
    } finally {
      renderer.setRenderTarget(null)
    }
    const ctx = canvas.getContext('2d')!,
      image = ctx.createImageData(width, height)
    for (let y = 0; y < height; y++) {
      const start = (height - 1 - y) * width * 4
      image.data.set(buffer.subarray(start, start + width * 4), y * width * 4)
    }
    ctx.putImageData(image, 0, 0)
  }
  function draw(people: Resident[], t: number, focused: Resident | null) {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    const scale = Math.min(0.8, 740 / Math.max(w, h))
    const rw = Math.round(w * scale),
      rh = Math.round(h * scale)
    if (renderer.domElement.width !== rw || renderer.domElement.height !== rh)
      renderer.setSize(rw, rh, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const distance = 3.3 + 8.8 / Math.min(1, camera.aspect) / view.zoom
    const normal = position(view, 1),
      north = position({ ...view, lat: view.lat + Math.PI / 2 }, 1)
    const tilt = focused ? 0.96 : 0.59
    const target = normal.clone().multiplyScalar(focused ? 3.24 : 0.8)
    camera.position
      .copy(target)
      .addScaledVector(normal, (distance - target.length()) * Math.cos(tilt))
      .addScaledVector(north, -(distance - target.length()) * Math.sin(tilt))
    camera.up.copy(north)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    light.position.set(-4, 7, 8).applyQuaternion(camera.quaternion)
    for (const [person, a] of actors)
      if (!people.includes(person)) {
        scene.remove(a.model.root)
        a.model.dispose()
        a.label.remove()
        a.emote.remove()
        actors.delete(person)
      }
    for (const person of people) {
      let actor = actors.get(person)
      if (!actor || actor.look !== person.look) {
        if (actor) {
          scene.remove(actor.model.root)
          actor.model.dispose()
        }
        const model = makeResidentModel(person)
        model.root.scale.setScalar(0.43)
        model.root.userData.resident = person
        scene.add(model.root)
        const label = actor?.label ?? document.createElement('button'),
          emote = actor?.emote ?? document.createElement('span')
        label.className = 'fp-label'
        emote.className = 'fp-emote'
        if (!actor) host.append(label, emote)
        actor = { model, look: person.look, label, emote }
        actors.set(person, actor)
      }
      const base = position(person, 1),
        east = new T.Vector3(Math.cos(person.lon), 0, -Math.sin(person.lon)),
        northward = new T.Vector3().crossVectors(base, east)
      const forward =
        person === focused
          ? camera.position.clone().projectOnPlane(base).normalize()
          : east
              .multiplyScalar(Math.cos(person.heading))
              .addScaledVector(northward, Math.sin(person.heading))
              .normalize()
      const root = actor.model.root
      root.position.copy(base).multiplyScalar(radius)
      root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(new T.Vector3().crossVectors(base, forward), base, forward),
      )
      actor.model.pose(t + person.heading, person.mood, person.talk)
      const visible = base.dot(camera.position) > radius
      actor.label.hidden = !visible
      const placeLabel = (el: HTMLElement, height: number) => {
        const screen = base
          .clone()
          .multiplyScalar(radius + height)
          .project(camera)
        el.style.left = ((screen.x + 1) * w) / 2 + 'px'
        el.style.top = ((1 - screen.y) * h) / 2 + 'px'
      }
      if (visible) {
        placeLabel(actor.label, 0)
        if (actor.label.textContent !== person.name) actor.label.textContent = person.name
      }
      const glyph = person.talk
        ? '···'
        : ({ 보통: '', 기쁨: '♫', 슬픔: '☂', 우울: '☁', 화남: '💢' } as const)[person.mood]
      actor.emote.hidden = !visible || !glyph
      if (visible && glyph) {
        actor.emote.textContent = glyph
        placeLabel(actor.emote, 0.91 + 0.024 * Math.sin(t * 5))
      }
    }
    renderer.render(scene, camera)
  }
  function labeled(target: EventTarget | null) {
    for (const [p, a] of actors) if (target === a.label) return p
  }
  return {
    view,
    canStand,
    arrival,
    preview,
    draw,
    at,
    labeled,
    ground,
    hole,
    holes,
    near: (a: Place, b: Place) => position(a, 1).distanceTo(position(b, 1)),
  }
}
