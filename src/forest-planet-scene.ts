import * as T from 'three'
import {
  makeWorld,
  pick,
  isMarine,
  habitatAllows,
  planetRadius as radius,
} from './forest-planet-world'
import type { Place, Animal, Feature, Mood } from './forest-planet-world'
import {
  buildTerrain,
  buildBridge,
  buildRiver,
  buildStair,
  position,
  walkingRadiusOffset,
} from './forest-planet-terrain'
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
const up = new T.Vector3(0, 1, 0)
export type Walker = Place & { heading: number; pitch: number }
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
    left: -6,
    right: 6,
    top: 6,
    bottom: -6,
    near: 3,
    far: 19,
  })
  light.shadow.camera.updateProjectionMatrix()
  light.shadow.normalBias = 0.008
  light.shadow.bias = -0.00035
  scene.add(light)
  const sky = createPlanetSky(scene, host, world.season, origin, light, ambient)
  const plazaUnit = position(world.plaza, 1)

  const { land, sea } = buildTerrain(world)
  const river = buildRiver(world)
  scene.add(land, sea, river)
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
  let decorElevation = 0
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
      .addScaledVector(normal, radius + decorElevation)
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
  for (const [lat, across, scale] of [
    [0.34, -0.18, 1.05],
    [0.44, -0.35, 1.25],
    [0.53, -0.14, 0.9],
    [0.43, 0.35, 1.18],
  ]) {
    const p = world.riverPoint(lat, across)
    const ground = world.sample(p.lon, p.lat)
    const unit = position(p, 1)
    const propRadius = 0.12 * scale
    if (
      ground.water ||
      ground.cliff ||
      world.trailDistance(p.lon, p.lat) < (propRadius + residentRadius) / radius ||
      reserved.some((v) => v.distanceTo(unit) * radius < propRadius + residentRadius)
    )
      continue
    decorScale = scale
    decorElevation = ground.elevation
    decor(p, 'cube', '#887359', 0, 0.085, 0, 0.065, 0.17, 0.065)
    decor(p, 'cone', '#467a61', 0, 0.174, 0, 0.15, 0.19, 0.15)
    decor(p, 'cone', '#52896a', 0, 0.263, 0, 0.116, 0.17, 0.116)
    decor(p, 'cone', '#6d9e78', 0, 0.34, 0, 0.083, 0.155, 0.083)
    footprints.add(p, propRadius)
  }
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
    const { water, ocean, elevation, theme, cliff } = world.sample(p.lon, p.lat)
    decorElevation = elevation
    if (water) {
      if (ocean && elevation < -0.075) {
        // Small reef gardens grow from the bed, visible beneath the translucent surface.
        decorScale = Math.min(1.25, -elevation * 3.8)
        reef(p, i % 3)
      }
      continue
    }
    if (
      cliff ||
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
    // Keep the trails and the approaches to the crossings clear of scenery.
    if (world.trailDistance(p.lon, p.lat) < (propRadius + residentRadius) / radius + 0.022)
      continue
    if (
      world.bridges.some(
        (b) =>
          position(p, 1).distanceTo(position(b.place, 1)) <
          b.halfSpan + 0.06 + (propRadius + residentRadius) / radius,
      )
    )
      continue
    if (footprints.blocked(p)) continue
    // Wide foundations need a dry, gently sloping footprint.
    if (house || theme === '도시' || tree) {
      const offset = (propRadius * 0.68) / radius
      const edges = [
        world.sample(p.lon - offset / Math.max(0.15, Math.cos(p.lat)), p.lat),
        world.sample(p.lon + offset / Math.max(0.15, Math.cos(p.lat)), p.lat),
        world.sample(p.lon, p.lat - offset),
        world.sample(p.lon, p.lat + offset),
      ]
      if (edges.some((edge) => edge.water || edge.cliff || Math.abs(edge.elevation - elevation) > 0.13))
        continue
    }
    footprints.add(p, propRadius)
    if (house) {
      if (nearby) villageHouse = true
      decor(p, 'cube', '#988b72', 0, -0.045, 0, 0.245, 0.1, 0.225)
      decor(p, 'cube', '#fff0ce', 0, 0.1, 0, 0.24, 0.2, 0.22)
      decor(p, 'cone', pick(['#cf7769', '#668ba1', '#c8945d']), 0, 0.25, 0, 0.23, 0.16, 0.22)
      decor(p, 'cube', '#795f56', 0, 0.066, 0.114, 0.06, 0.13, 0.015)
      for (const side of [-1, 1])
        decor(p, 'cube', '#a6d3d8', side * 0.083, 0.133, 0.114, 0.047, 0.048, 0.012)
      decor(p, 'cube', '#bd8266', 0.064, 0.275, -0.035, 0.044, 0.13, 0.05)
    } else if (i % 4 === 0) {
      decorScale = 1
      if (theme === '숲') {
        for (const x of [-0.055, 0.035]) {
          decor(p, 'cube', '#efe3bd', x, 0.035, 0, 0.021, 0.072, 0.023)
          decor(p, 'round', '#bc6658', x, 0.076, 0, 0.052, 0.032, 0.049)
          decor(p, 'round', '#fff1cc', x + 0.012, 0.102, 0.007, 0.012, 0.009, 0.012)
        }
      } else if (theme === '도시') {
        decor(p, 'cube', '#665951', -0.07, 0.045, 0, 0.027, 0.09, 0.06)
        decor(p, 'cube', '#665951', 0.07, 0.045, 0, 0.027, 0.09, 0.06)
        decor(p, 'cube', '#b77f58', 0, 0.093, 0, 0.21, 0.028, 0.085)
        decor(p, 'cube', '#ce9166', 0, 0.149, -0.035, 0.21, 0.082, 0.021)
      } else if (theme === '사막') {
        for (const x of [-0.08, 0, 0.064])
          decor(
            p,
            'leaf',
            x === 0 ? '#b97551' : '#cc946b',
            x,
            0.044,
            x * 0.3,
            0.071,
            x === 0 ? 0.14 : 0.075,
            0.062,
          )
      } else if (theme === '바닷가') {
        shell(p, 0)
        shell(p, 0.078)
      } else {
        for (const x of [-0.055, 0.01, 0.058]) {
          decor(p, 'cube', '#6d9350', x, 0.045, x, 0.013, 0.09, 0.012)
          decor(p, 'round', '#faf2cb', x, 0.103, x, 0.039, 0.022, 0.037)
          decor(p, 'round', '#e3ad47', x, 0.121, x, 0.015, 0.009, 0.015)
        }
      }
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
  function shell(p: Place, x: number) {
    decor(p, 'round', '#f0c6ac', x, 0.024, 0, 0.056, 0.033, 0.045)
    for (const rib of [-1, 0, 1])
      decor(p, 'round', '#fff0cf', x + rib * 0.015, 0.043, -0.003, 0.006, 0.013, 0.031)
  }
  function reef(p: Place, kind: number) {
    if (kind === 0) {
      const coral = pick(['#dc8176', '#e7a266', '#bd81aa'])
      for (const x of [-0.08, 0, 0.08]) {
        decor(p, 'round', coral, x, 0.065, 0, 0.032, 0.082, 0.035)
        decor(p, 'round', coral, x + 0.024, 0.112, 0, 0.045, 0.018, 0.025)
        decor(p, 'round', coral, x + 0.053, 0.143, 0, 0.018, 0.046, 0.022)
      }
    } else if (kind === 1) {
      shell(p, -0.038)
      shell(p, 0.047)
    } else {
      for (const x of [-0.048, 0.018, 0.056]) {
        decor(p, 'leaf', '#4a9e82', x, 0.061, x * 0.3, 0.025, 0.088, 0.015)
        decor(p, 'leaf', '#79b893', x + 0.012, 0.154, x * 0.3, 0.02, 0.057, 0.012)
      }
    }
  }
  const props: { mesh: T.InstancedMesh; matrices: T.Matrix4[] }[] = []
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
    props.push({ mesh, matrices: items.map((item) => item.matrix) })
    scenery.push(mesh)
  }
  const crossings = [
    ...world.bridges.map((b) => buildBridge(b, world)),
    ...world.stairs.map((stair) => buildStair(stair, world)),
  ]
  scene.add(...crossings)
  scenery.push(...crossings)
  const view = { ...world.overlook, zoom: 1 }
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
    return world.canStand(p) && !footprints.blocked(p)
  }
  function canTravel(person: Resident, p: Place) {
    const ground = world.sample(p.lon, p.lat)
    return (
      (!ground.cliff || !!world.stairAt(p)) &&
      habitatAllows(person.animal, person.bubble, ground, !!world.bridgeAt(p)) &&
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
    mesh.position.copy(position(place, radius + world.walkingHeight(place) + 0.008))
    const east = { ...place, lon: place.lon + 0.004 / Math.cos(place.lat) }
    const north = { ...place, lat: place.lat + 0.004 }
    const center = position(place, radius + world.walkingHeight(place))
    const normal = position(east, radius + world.walkingHeight(east))
      .sub(center)
      .cross(position(north, radius + world.walkingHeight(north)).sub(center))
      .normalize()
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), normal)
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
    const hit = ray.intersectObjects([land, sea, river, ...crossings], true)[0]?.point
    return hit ? { lon: Math.atan2(hit.x, hit.z), lat: Math.asin(hit.y / hit.length()) } : null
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
  let extraRadius = 0
  let walkGround: number | undefined
  let walkSlope = 0
  function setWalkingProjection(walking: boolean) {
    const next = walking ? walkingRadiusOffset : 0
    if (extraRadius === next) return
    extraRadius = next
    walkGround = undefined
    walkSlope = 0
    land.morphTargetInfluences![0] = Number(walking)
    river.morphTargetInfluences![0] = Number(walking)
    for (const crossing of crossings) crossing.morphTargetInfluences![0] = Number(walking)
    sea.scale.setScalar(1 + next / (radius - 0.001))
    const center = new T.Vector3(),
      matrix = new T.Matrix4()
    for (const { mesh, matrices } of props) {
      matrices.forEach((m, i) => {
        center.setFromMatrixPosition(m)
        center.setLength(center.length() + next)
        mesh.setMatrixAt(i, matrix.copy(m).setPosition(center))
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    for (const { place, mesh } of holes)
      mesh.position.copy(position(place, radius + next + world.walkingHeight(place) + 0.008))
    camera.fov = walking ? 68 : 38
    camera.near = walking ? 0.018 : 0.1
    camera.updateProjectionMatrix()
  }
  function frameWalk(walker: Walker, dt: number) {
    const normal = position(walker, 1)
    const east = new T.Vector3(Math.cos(walker.lon), 0, -Math.sin(walker.lon))
    const front = new T.Vector3()
      .crossVectors(normal, east)
      .multiplyScalar(Math.sin(walker.heading))
      .addScaledVector(east, Math.cos(walker.heading))
    const ground = world.walkingHeight(walker)
    const ahead = {
      lon: walker.lon + (Math.cos(walker.heading) * 0.035) / Math.cos(walker.lat),
      lat: walker.lat + Math.sin(walker.heading) * 0.035,
    }
    const slope = (world.walkingHeight(ahead) - ground) / ((radius + extraRadius) * 0.035)
    walkGround = T.MathUtils.damp(walkGround ?? ground, ground, 22, dt)
    walkSlope = T.MathUtils.damp(walkSlope, T.MathUtils.clamp(slope * 0.62, -0.55, 0.55), 14, dt)
    camera.position.copy(normal).multiplyScalar(radius + extraRadius + walkGround + 0.22)
    camera.up.copy(normal)
    camera.lookAt(
      front
        .addScaledVector(normal, Math.tan(walker.pitch) + walkSlope)
        .add(camera.position),
    )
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
      let clearDistance = hit ? Math.max(0.13, hit.distance - 0.09) : distance
      // A terrace can stand between the camera and the resident just like a tree.
      const probe = new T.Vector3()
      for (let k = 1; k <= 9; k++) {
        const d = (clearDistance * k) / 9
        probe.copy(faceCenter).addScaledVector(sightLine, d)
        const r = probe.length()
        const ground = world.sample(Math.atan2(probe.x, probe.z), Math.asin(probe.y / r))
        if (r < radius + Math.max(0, ground.elevation) + 0.035) {
          clearDistance = Math.max(0.13, d - clearDistance / 9)
          break
        }
      }
      if (clearDistance > bestDistance) {
        camera.position.copy(faceCenter).addScaledVector(sightLine, clearDistance)
        bestDistance = clearDistance
      }
      if (clearDistance === distance) break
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
    const target = normal
      .clone()
      .multiplyScalar(nearView ? radius + world.walkingHeight(view) + 0.17 : 0.63)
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
    walker: Walker | null = null,
  ) {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    const scale = Math.min(0.8, 740 / Math.max(w, h))
    const rw = Math.round(w * scale),
      rh = Math.round(h * scale)
    if (renderer.domElement.width !== rw || renderer.domElement.height !== rh)
      renderer.setSize(rw, rh, false)
    setWalkingProjection(!!walker)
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
      const lift = person.bubble
        ? 0.032
        : isMarine(person.animal) && water
          ? -0.022 + 0.012 * Math.sin(t * 3 + person.heading)
          : 0
      root.position.copy(base).multiplyScalar(radius + extraRadius + world.walkingHeight(person) + lift)
      root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(new T.Vector3().crossVectors(base, forward), base, forward),
      )
      actor.model.pose(t + person.heading, person.mood, person.talk)
    }
    if (walker) frameWalk(walker, dt)
    else if (tracked) {
      wasNear = false
      if (!holdCamera) frameFace(tracked)
    } else framePlanet(t, council)
    camera.updateMatrixWorld()
    sky(t, extraRadius)
    for (const [person, actor] of actors) {
      const base = position(person, 1)
      const visible = !walker && base.dot(camera.position) > radius - 0.01
      actor.label.hidden = !visible
      const placeLabel = (el: HTMLElement, height: number) => {
        const screen = base
          .clone()
          .multiplyScalar(actor.model.root.position.length() + height)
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
