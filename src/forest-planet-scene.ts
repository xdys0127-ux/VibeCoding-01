import * as T from 'three'
import { makeWorld, pick } from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import { portrait } from './forest-planet-art'

export type Resident = Place & {
  name: string
  animal: Animal
  feature: Feature
  mood: Mood
  until: number
  heading: number
  talk: boolean
  shirt: string
}
const radius = 3
const up = new T.Vector3(0, 1, 0)
const position = (p: Place, r = radius) =>
  new T.Vector3(
    Math.sin(p.lon) * Math.cos(p.lat),
    Math.sin(p.lat),
    Math.cos(p.lon) * Math.cos(p.lat),
  ).multiplyScalar(r)
export function forestScene(host: HTMLElement, world: ReturnType<typeof makeWorld>, origin: Place) {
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
  for (let i = 0; i < 550; i++) {
    const p = { lon: Math.random() * 6.283, lat: Math.asin(Math.random() * 2 - 1) }
    const { water, theme } = world.sample(p.lon, p.lat)
    if (water) continue
    const r = Math.random()
    if (r < 0.13 && theme !== '사막') {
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
    } else if (theme === '숲' || r > 0.63) {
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
    { sprite: T.Sprite; canvas: HTMLCanvasElement; tex: T.CanvasTexture; label: HTMLButtonElement }
  >()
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
    for (const hit of ray.intersectObjects([...actors.values()].map((a) => a.sprite))) {
      if (!hit.object.visible || !hit.uv) continue
      const p = hit.object.userData.resident as Resident,
        canvas = actors.get(p)!.canvas
      if (
        canvas
          .getContext('2d')!
          .getImageData(
            Math.min(63, Math.floor(hit.uv.x * 64)),
            Math.min(71, Math.floor((1 - hit.uv.y) * 72)),
            1,
            1,
          ).data[3] > 25
      )
        return p
    }
  }
  function draw(people: Resident[], t: number) {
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
    camera.position.copy(position(view, distance))
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()
    light.position.set(-4, 7, 8).applyQuaternion(camera.quaternion)
    for (const [person, a] of actors)
      if (!people.includes(person)) {
        scene.remove(a.sprite)
        a.label.remove()
        a.tex.dispose()
        a.sprite.material.dispose()
        actors.delete(person)
      }
    for (const person of people) {
      let a = actors.get(person)
      if (!a) {
        const canvas = document.createElement('canvas')
        canvas.width = 64
        canvas.height = 72
        const tex = new T.CanvasTexture(canvas)
        tex.magFilter = tex.minFilter = T.NearestFilter
        tex.colorSpace = T.SRGBColorSpace
        const sprite = new T.Sprite(
          new T.SpriteMaterial({
            map: tex,
            transparent: true,
            depthWrite: false,
            depthTest: false,
            alphaTest: 0.05,
          }),
        )
        sprite.center.set(0.5, 0.085)
        sprite.scale.set(0.76, 0.86, 1)
        sprite.userData.resident = person
        const label = document.createElement('button')
        label.className = 'fp-label'
        host.append(label)
        a = { canvas, tex, sprite, label }
        actors.set(person, a)
        scene.add(sprite)
      }
      portrait(
        a.canvas,
        person.animal,
        person.feature,
        person.mood,
        t + person.heading,
        person.talk,
        Math.cos(person.heading) > 0 ? 1 : -1,
        person.shirt,
      )
      a.tex.needsUpdate = true
      a.sprite.position.copy(position(person, 3.025))
      a.sprite.visible = position(person, 1).dot(camera.position) > radius
      a.label.hidden = !a.sprite.visible
      if (a.sprite.visible) {
        const screen = a.sprite.position.clone().project(camera)
        a.label.style.left = ((screen.x + 1) * w) / 2 + 'px'
        a.label.style.top = ((1 - screen.y) * h) / 2 + 'px'
        if (a.label.textContent !== person.name) a.label.textContent = person.name
      }
    }
    renderer.render(scene, camera)
  }
  function labeled(target: EventTarget | null) {
    for (const [p, a] of actors) if (target === a.label) return p
  }
  return {
    view,
    draw,
    at,
    labeled,
    ground,
    hole,
    holes,
    near: (a: Place, b: Place) => position(a, 1).distanceTo(position(b, 1)),
  }
}
