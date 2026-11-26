import * as T from 'three'
import { makeWorld, pick, isMarine, habitatAllows } from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import { createPlanetSky } from './forest-planet-sky'
import { makeResidentModel } from './forest-planet-model'
import { makeSceneryFootprints, residentRadius } from './forest-planet-path'
import type { Appearance, Look } from './forest-planet-look'

export type Resident = Place & {
  bubble: boolean
  affection: number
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
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.setClearColor(0, 0)
  host.append(renderer.domElement)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 60)
  const ambient = new T.HemisphereLight(0xfff7e6, 0xbac6d6, 2)
  scene.add(ambient)
  const light = new T.DirectionalLight(0xffedd7, 2)
  light.position.set(-4, 7, 6)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow.camera, {
    left: -4.7,
    right: 4.7,
    top: 4.7,
    bottom: -4.7,
    near: 4,
    far: 19,
  })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.normalBias = 0.008
  light.shadow.bias = -0.00035
  scene.add(light)
  const sky = createPlanetSky(scene, host, world.season, origin, light, ambient)
  const plazaUnit = position(world.plaza, 1)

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
      const lon = ((x + 0.5) / map.width) * 2 * Math.PI - Math.PI / 2,
        lat = Math.PI / 2 - ((y + 0.5) / map.height) * Math.PI
      const { land, water, theme } = world.sample(lon, lat)
      const plazaDot =
        Math.cos(lat) * Math.cos(world.plaza.lat) * Math.cos(lon - world.plaza.lon) +
        Math.sin(lat) * Math.sin(world.plaza.lat)
      const color =
        !water && plazaDot > Math.cos(0.214)
          ? plazaDot < Math.cos(0.196)
            ? [169, 158, 126]
            : [216, 193, 149]
          : colors[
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
  globe.receiveShadow = true
  scene.add(globe)
  const geometries = {
    cube: new T.BoxGeometry(1, 1, 1),
    leaf: new T.IcosahedronGeometry(1, 0),
    cone: new T.ConeGeometry(1, 1, 6),
    round: new T.SphereGeometry(1, 7, 5),
  }
  type Shape = keyof typeof geometries
  const scenery: T.Object3D[] = []
  const batches = new Map<Shape, { matrix: T.Matrix4; color: string }[]>()
  let decorScale = 1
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
    const point = new T.Vector3(x, y, z)
      .multiplyScalar(decorScale)
      .applyQuaternion(rotation)
      .addScaledVector(normal, radius)
    if (!batches.has(shape)) batches.set(shape, [])
    batches.get(shape)!.push({
      matrix: new T.Matrix4().compose(
        point,
        rotation,
        new T.Vector3(w, h, d).multiplyScalar(decorScale),
      ),
      color,
    })
  }
  const footprints = makeSceneryFootprints()
  const reserved = starting.map((p) => position(p, 1))
  let villageHouse = false
  for (let i = 0; i < 325; i++) {
    const nearby = i < 40
    if (nearby && villageHouse) continue
    const angle = i * 2.39996,
      dist = 0.39 + (i % 4) * 0.041
    const p = nearby
      ? {
          lon: origin.lon + (Math.cos(angle) * dist) / Math.cos(origin.lat),
          lat: origin.lat + Math.sin(angle) * dist,
        }
      : { lon: Math.random() * 6.283, lat: Math.asin(Math.random() * 2 - 1) }
    const { water, theme } = world.sample(p.lon, p.lat)
    if (water) continue
    if (
      position(p, 1).distanceTo(plazaUnit) < 0.35 ||
      world.bridges.some((b) => position(p, 1).distanceTo(position(b.place, 1)) < 0.23)
    )
      continue
    const r = Math.random()
    const house = nearby || (r < 0.13 && theme !== '사막')
    const tree = theme === '숲' || r > 0.63
    decorScale = house ? 2.65 : theme === '도시' ? 2.4 : theme === '사막' ? 2.85 : tree ? 2.12 : 1.2
    const propRadius =
      decorScale * (house ? 0.24 : theme === '도시' ? 0.15 : theme === '사막' ? 0.12 : tree ? 0.23 : 0.1)
    if (
      reserved.some((v) => v.distanceTo(position(p, 1)) * radius < propRadius + residentRadius + 0.035)
    )
      continue
    if (footprints.blocked(p)) continue
    footprints.add(p, propRadius)
    if (house) {
      if (nearby) villageHouse = true
      decor(p, 'cube', '#fff0ce', 0, 0.1, 0, 0.24, 0.2, 0.22)
      decor(p, 'cone', pick(['#cf7769', '#668ba1', '#c8945d']), 0, 0.25, 0, 0.23, 0.16, 0.22)
      decor(p, 'cube', '#795f56', 0, 0.066, 0.114, 0.06, 0.13, 0.015)
      for (const side of [-1, 1])
        decor(p, 'cube', '#a6d3d8', side * 0.083, 0.133, 0.114, 0.047, 0.048, 0.012)
      decor(p, 'cube', '#bd8266', 0.064, 0.275, -0.035, 0.044, 0.13, 0.05)
    } else if (theme === '도시') {
      const h = 0.2 + r * 0.28
      decor(p, 'cube', pick(['#d8bac9', '#b0c9d5', '#f2dba4']), 0, h / 2, 0, 0.2, h, 0.16)
      for (const floor of [0.44, 0.72])
        for (const side of [-1, 1]) {
          decor(p, 'cube', '#798da1', side * 0.049, h * floor, 0.083, 0.046, 0.032, 0.009)
          decor(p, 'cube', '#adccce', 0.101, h * floor, side * 0.042, 0.008, 0.032, 0.038)
        }
      decor(p, 'cube', '#99a8ac', 0, h + 0.012, 0, 0.207, 0.024, 0.167)
      decor(p, 'cube', '#746c73', 0, 0.043, 0.084, 0.052, 0.088, 0.009)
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
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    scenery.push(mesh)
  }
  for (const b of world.bridges) {
    const deck = new T.Group(),
      normal = position(b.place, 1),
      east = new T.Vector3(Math.cos(b.place.lon), 0, -Math.sin(b.place.lon))
    deck.position.copy(normal).multiplyScalar(radius)
    deck.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(east, normal, new T.Vector3().crossVectors(east, normal)),
    )
    const wood = b.style === '나무다리',
      stone = b.style === '돌다리',
      length = b.halfSpan * radius * 2
    const bridgeMat = new Map<string, T.MeshLambertMaterial>()
    function beam(
      color: string,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      angle = 0,
    ) {
      if (!bridgeMat.has(color)) bridgeMat.set(color, new T.MeshLambertMaterial({ color }))
      const mesh = new T.Mesh(geometries.cube, bridgeMat.get(color))
      mesh.position.set(x, y, z)
      mesh.scale.set(w, h, d)
      mesh.rotation.z = angle
      mesh.castShadow = mesh.receiveShadow = true
      deck.add(mesh)
    }
    const trim = wood ? '#806044' : stone ? '#a89985' : '#ab6458'
    const steps = wood ? 11 : stone ? 7 : 1
    for (let i = 0; i < steps; i++)
      beam(
        wood ? (i % 2 ? '#bc956b' : '#cbab7d') : stone ? (i % 2 ? '#c9bda8' : '#acaa9c') : '#bbc9c7',
        ((i + 0.5) * length) / steps - length / 2,
        0.032,
        0,
        length / steps - 0.002,
        0.044,
        0.192,
      )
    for (const side of [-1, 1]) {
      const z = side * 0.093
      if (stone) {
        for (let i = 0; i < 7; i++)
          beam(trim, ((i - 3) * length) / 7, 0.073, z, length / 7 - 0.003, 0.051, 0.032)
      } else {
        for (const x of [-0.44, 0, 0.44]) beam(trim, x * length, 0.1, z, 0.024, 0.16, 0.024)
        beam(trim, 0, 0.17, z, length, 0.022, 0.022)
        if (!wood)
          for (const dir of [-1, 1])
            beam('#ca8474', dir * length * 0.24, 0.12, z, length * 0.51, 0.015, 0.018, dir * 0.28)
      }
    }
    scene.add(deck)
    scenery.push(deck)
  }
  const view = { ...origin, zoom: 1 }
  const actors = new Map<
    Resident,
    {
      model: ReturnType<typeof makeResidentModel>
      facing: number
      look: Look
      label: HTMLButtonElement
      emote: HTMLSpanElement
    }
  >()
  function canStand(p: Place) {
    return (!world.sample(p.lon, p.lat).water || !!world.bridgeAt(p)) && !footprints.blocked(p)
  }
  function canTravel(person: Resident, p: Place) {
    return (
      habitatAllows(person.animal, person.bubble, world.sample(p.lon, p.lat), !!world.bridgeAt(p)) &&
      !footprints.blocked(p)
    )
  }
  function arrival(center: Place, animal: Animal) {
    if (isMarine(animal)) {
      const sea = world.oceanNear(center)
      for (let i = 0; i < 300; i++) {
        const p = {
          lon: sea.lon + (Math.random() - 0.5) * 0.5,
          lat: sea.lat + (Math.random() - 0.5) * 0.35,
        }
        if (world.sample(p.lon, p.lat).ocean && !footprints.blocked(p)) return p
      }
      return sea
    }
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
    const hit = ray.intersectObjects(scene.children, true).find((h) => {
      let object: T.Object3D | null = h.object
      while (object) {
        if (!object.visible) return false
        object = object.parent
      }
      return true
    })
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
  const sight = new T.Raycaster()
  let lastSightCheck = -1,
    azimuth = 0,
    wasNear = false
  const faceCenter = new T.Vector3(),
    faceFront = new T.Vector3(),
    sightLine = new T.Vector3()
  function frameFace(person: Resident) {
    const { face } = actors.get(person)!.model
    const normal = position(person, 1)
    face.getWorldPosition(faceCenter)
    face.getWorldDirection(faceFront).projectOnPlane(normal).normalize()
    const distance = 2.35 / (view.zoom * Math.min(1, camera.aspect))
    // Stay in front even beside a tree: try a higher view, then pull in before the obstacle.
    let bestDistance = 0
    for (const rise of [0.22, 0.55, 0.95]) {
      sightLine.copy(faceFront).addScaledVector(normal, rise).normalize()
      sight.set(faceCenter, sightLine)
      sight.far = distance + 0.09
      const hit = sight.intersectObjects(scenery, true)[0]
      const clearDistance = hit ? Math.max(0.13, hit.distance - 0.09) : distance
      if (clearDistance > bestDistance) {
        camera.position.copy(faceCenter).addScaledVector(sightLine, clearDistance)
        bestDistance = clearDistance
      }
      if (!hit) break
    }
    camera.up.copy(normal)
    camera.lookAt(faceCenter)
  }
  function framePlanet(t: number, nearView: boolean) {
    const distance =
      3.3 +
      (nearView ? 4.2 : 9.1) /
        (nearView ? Math.max(0.75, Math.min(1, camera.aspect)) : Math.min(1, camera.aspect)) /
        view.zoom
    const normal = position(view, 1),
      north = position({ ...view, lat: view.lat + Math.PI / 2 }, 1)
    const tilt = nearView ? 0.88 : 0.57
    const target = normal.clone().multiplyScalar(nearView ? 3.17 : 0.63)
    const eyeDirection = north
      .clone()
      .multiplyScalar(-Math.sin(tilt))
      .addScaledVector(normal, Math.cos(tilt))
    const eyeDistance = distance - target.length()
    if (nearView && (!wasNear || t - lastSightCheck > 0.48)) {
      lastSightCheck = t
      for (const yaw of [azimuth, 0, 0.8, -0.8, 1.65, -1.65, Math.PI]) {
        sight.set(target, eyeDirection.clone().applyAxisAngle(normal, yaw))
        sight.far = eyeDistance
        if (!sight.intersectObjects(scenery, true).length) {
          azimuth = yaw
          break
        }
      }
    }
    if (!nearView) azimuth = 0
    wasNear = nearView
    camera.position
      .copy(target)
      .addScaledVector(eyeDirection.applyAxisAngle(normal, azimuth), eyeDistance)
    camera.up.copy(north)
    camera.lookAt(target)
  }
  let previousDrawTime = 0
  function draw(
    people: Resident[],
    t: number,
    tracked: Resident | null,
    council: boolean,
    holdCamera: boolean,
  ) {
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
    const dt = Math.max(0, t - previousDrawTime)
    previousDrawTime = t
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
        model.root.scale.setScalar(0.19)
        model.root.userData.resident = person
        scene.add(model.root)
        const label = actor?.label ?? document.createElement('button'),
          emote = actor?.emote ?? document.createElement('span')
        label.className = 'fp-label'
        emote.className = 'fp-emote'
        if (!actor) host.append(label, emote)
        actor = { model, facing: actor?.facing ?? person.heading, look: person.look, label, emote }
        actors.set(person, actor)
      }
      const base = position(person, 1),
        east = new T.Vector3(Math.cos(person.lon), 0, -Math.sin(person.lon)),
        northward = new T.Vector3().crossVectors(base, east)
      if (person === tracked) {
        const delta = person.heading - actor.facing
        actor.facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 12))
      } else actor.facing = person.heading
      const forward = east
        .multiplyScalar(Math.cos(actor.facing))
        .addScaledVector(northward, Math.sin(actor.facing))
      const root = actor.model.root
      actor.model.shell.visible = person.bubble
      const water = world.sample(person.lon, person.lat).water
      const lift = world.bridgeAt(person)
        ? 0.055
        : person.bubble
          ? 0.032
          : isMarine(person.animal) && water
            ? -0.022 + 0.012 * Math.sin(t * 3 + person.heading)
            : 0
      root.position.copy(base).multiplyScalar(radius + lift)
      root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(new T.Vector3().crossVectors(base, forward), base, forward),
      )
      actor.model.pose(t + person.heading, person.mood, person.talk)
    }
    if (tracked) {
      wasNear = false
      if (!holdCamera) frameFace(tracked)
    } else framePlanet(t, council)
    camera.updateMatrixWorld()
    sky(t)
    for (const [person, actor] of actors) {
      const base = position(person, 1)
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
        placeLabel(actor.emote, 0.43 + 0.024 * Math.sin(t * 5))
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
    canTravel,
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
