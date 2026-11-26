import {
  AmbientLight, Box3, CircleGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Matrix4, Mesh, MeshBasicMaterial,
  OrthographicCamera, PerspectiveCamera, Plane, Raycaster, RingGeometry, Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { makeStudioAnimal, makeStudioBuiltin, makeStudioProp, studioBox, studioCylinder, studioRound } from './pixel-studio-models'
import { roomSurfaces, studioClamp, studioSurfacePoint } from './pixel-studio-state'
import type { Species, StudioLook, StudioPoint, StudioSpace, StudioState, StudioSurface, StudioTransform } from './pixel-studio-state'

const { desk } = roomSurfaces
const surfaceHeight = (space: StudioSpace, point: StudioPoint) => space === 'room' ? roomSurfaces[point.surface ?? 'floor'].height : 0
const roomLayers: StudioSurface[] = ['upper', 'shelf', 'desk', 'floor']
export type StudioPreview = 'friend' | 'wide' | 'desk' | 'shelf'
type StudioView = { angle: number; pitch: number; zoom: number; focus?: StudioPreview }
type LocalModel = ReturnType<typeof makeStudioAnimal>

function studioFloor(group: Group, garden: boolean) {
  const columns = garden ? 10 : 7, rows = garden ? 8 : 5
  const w = garden ? 9.55 : 6.4, d = garden ? 7.83 : 4.95
  const tileW = w / columns, tileD = d / rows
  studioBox(group, garden ? '#82774b' : '#7f9868', 0, -.34, 0, w + .07, .54, d + .09)
  studioBox(group, garden ? '#a4ae70' : '#abb98a', 0, -.09, 0, w, .17, d)
  const colors = garden ? ['#a1bc79', '#a7bc7a', '#9eb875', '#abc17f'] : ['#dbbd9f', '#d6b79b', '#e1c5a6', '#d9bd9e']
  for (let row = 0; row < rows; row++) for (let col = 0; col < columns; col++) {
    const x = (col + .5) * tileW - w / 2, z = (row + .5) * tileD - d / 2
    const hue = (row * 19 + col * 7 + row * col) % 4
    studioBox(group, colors[hue], x, -.025, z, tileW - .012, .05, tileD - .012)
    if (!garden && (row + col) % 3 === 1) studioBox(group, '#bd9d8c', x, .008, z + .18, .78, .002, .024)
  }
}

function studioRoom() {
  const group = new Group()
  studioFloor(group, false)
  const wall = '#a5c8e7', trim = '#f3e0c5'
  studioBox(group, '#b4d3e8', -3.13, 1.63, 0, .15, 3.26, 4.95)
  for (let strip = 0; strip < 15; strip++) {
    studioBox(group, strip % 3 ? '#b7d7e9' : '#c6dfef', -3.048, 1.68, -2.33 + strip * .33, .014, 3.12, .025)
  }
  studioBox(group, wall, -2.91, 1.63, -2.40, .43, 3.26, .15)
  studioBox(group, wall, 1.36, 1.63, -2.40, 3.67, 3.26, .15)
  studioBox(group, wall, -1.57, 3.12, -2.40, 2.23, .28, .15)
  studioBox(group, '#abcce7', -1.57, .80, -2.40, 2.23, 1.6, .15)
  studioBox(group, trim, 0, .14, -2.30, 6.28, .24, .085)
  studioBox(group, trim, -3.04, .14, 0, .085, .24, 4.77)
  studioBox(group, '#83aec5', -1.57, 2.30, -2.48, 2.22, 1.42, .08)
  for (const [x, y, w] of [[-2.06, 2.55, .76], [-1.92, 2.62, .47], [-1.04, 2.22, .56]]) {
    studioBox(group, '#e4e3d5', x, y, -2.428, w, .12, .012)
  }
  for (const x of [-2.69, -1.57, -.45]) studioBox(group, trim, x, 2.30, -2.32, .09, 1.50, .11)
  for (const y of [1.59, 2.30, 3.04]) studioBox(group, trim, -1.57, y, -2.32, 2.30, .08, .12)
  studioBox(group, '#ebd0bb', -1.57, 1.57, -2.26, 2.33, .11, .32)

  for (const board of [roomSurfaces.shelf, roomSurfaces.upper]) {
    studioBox(group, '#dcb297', board.x, board.height - .067, board.z, board.w, .134, board.d)
    studioBox(group, '#b68b7e', board.x, board.height - .084, board.z + board.d / 2, board.w, .086, .031)
    for (const x of [board.x - .78, board.x + .78]) studioBox(group, '#8e7c88', x, board.height - .23, board.z - .23, .112, .25, .20)
  }

  const deskWood = '#b68b74'
  studioBox(group, '#d4a78b', desk.x, desk.height - .085, desk.z, desk.w, .17, desk.d)
  for (const x of [desk.x - 1.16, desk.x + 1.16]) for (const z of [desk.z - .41, desk.z + .41]) {
    studioBox(group, deskWood, x, .485, z, .14, .97, .16)
  }
  studioBox(group, '#98766e', desk.x, .82, desk.z + .52, 2.17, .29, .13)
  studioBox(group, '#614f60', desk.x, .847, desk.z + .606, .36, .052, .031)
  const monitor = new Group()
  monitor.position.set(desk.x - .17, desk.height, desk.z - .29)
  monitor.rotation.y = .11
  studioBox(monitor, '#d495a4', 0, .075, .01, .70, .15, .60)
  studioBox(monitor, '#f0a6b8', 0, .49, 0, .98, .75, .63)
  studioBox(monitor, '#b67798', 0, .52, .328, .80, .566, .043)
  studioBox(monitor, '#494759', -.018, .55, .353, .66, .43, .019)
  studioBox(monitor, '#617a81', -.015, .55, .365, .61, .38, .009)
  for (let k = 0; k < 5; k++) studioBox(monitor, k % 2 ? '#92b5a7' : '#adc7a9', -.17 + (k % 3) * .027, .68 - k * .044, .372, .20 - k * .017, .014, .006)
  studioBox(monitor, '#f2ce87', .38, .246, .334, .053, .045, .017)
  studioBox(monitor, '#e0d0b1', -.12, .057, .46, .92, .092, .24)
  for (let row = 0; row < 3; row++) for (let col = 0; col < 11; col++) {
    studioBox(monitor, row === 2 ? '#aeacac' : '#c0b4aa', -.52 + col * .081, .109, .38 + row * .058, .068, .018, .05)
  }
  group.add(monitor)
  for (let i = 0; i < 3; i++) {
    const book = studioBox(group, ['#8f879f', '#d1aa8d', '#abb294'][i], desk.x - .99, desk.height + .05 + i * .08, desk.z - .26, .42, .08, .49)
    book.rotation.y = i * .12
  }
  const rug = ['#57566b', '#dedacc', '#403e52', '#f1e7d3']
  for (let row = 0; row < 11; row++) for (let col = 0; col < 12; col++) {
    const edge = Math.min(row, col, 10 - row, 11 - col)
    studioBox(group, rug[edge < 2 ? edge : 2 + Number((row + col) % 2 === 0)], .09 + (col - 5.5) * .235, .012, .73 + (row - 5) * .186, .235, .021, .186)
  }
  const plant = makeStudioBuiltin('plant').group
  plant.position.set(-2.65, 0, 1.15); plant.scale.setScalar(1.26); group.add(plant)
  studioBox(group, '#f1dfb9', -3.025, 2.35, .30, .08, 1.05, 1.15)
  studioBox(group, '#7eb2cd', -2.97, 2.35, .30, .035, .92, 1.04)
  studioBox(group, '#e4ebdf', -2.942, 2.57, .39, .022, .13, .57)
  studioBox(group, '#9ac076', -2.942, 2.10, .30, .022, .37, 1.02)
  studioBox(group, '#efdec3', -2.927, 2.29, .31, .026, .25, .25)
  studioBox(group, '#de9189', -2.912, 2.43, .31, .032, .071, .32)
  studioBox(group, '#3c5280', 1.72, 2.92, -2.308, 1.13, .46, .058)
  for (const [x, y, w] of [[1.63, 2.97, .72], [1.61, 3.03, .28], [1.78, 2.90, .43]]) studioBox(group, '#f8e9bc', x, y, -2.275, w, .039, .023)
  return group
}

function studioGarden() {
  const group = new Group()
  studioFloor(group, true)
  const fence = '#dec6a1'
  for (let i = 0; i < 14; i++) studioBox(group, fence, -4.45 + i * .685, .54, -3.58, .14, 1.05 + (i % 3 === 0 ? .14 : 0), .15)
  for (const y of [.31, .73]) studioBox(group, '#ceb58b', 0, y, -3.58, 9.14, .13, .10)
  for (let i = 0; i < 8; i++) studioBox(group, fence, -4.49, .53, -3.06 + i * .83, .15, 1.04, .15)
  for (const y of [.31, .73]) studioBox(group, '#ccb28b', -4.49, y, -.22, .10, .13, 6.63)
  const trees = [[-3.47, -2.18], [3.64, -2.31]]
  for (const [x, z] of trees) {
    studioCylinder(group, '#927757', x, .74, z, .17, 1.48, .16)
    studioRound(group, '#648d68', x, 1.84, z, .87, .96, .78)
    studioRound(group, '#89ad71', x + .41, 2.16, z - .08, .63, .69, .67)
    studioRound(group, '#99ba7f', x - .30, 2.36, z + .06, .59, .62, .54)
    for (const [dx, dy, dz] of [[-.33, 1.94, .61], [.41, 2.22, .52], [.19, 2.55, .35]]) {
      studioRound(group, '#d18e87', x + dx, dy, z + dz, .115, .122, .10)
    }
  }
  for (let i = 0; i < 8; i++) studioBox(group, ['#d8c5a4', '#d7cbae', '#c4b799'][i % 3],
    -.68 + Math.sin(i * .62) * .48, .041, 3.35 - i * .60, .48, .06, .43).rotation.y = i % 3 * .12
  studioCylinder(group, '#c2c997', 2.72, .035, .48, 1.32, .075, .95)
  studioCylinder(group, '#83afb7', 2.72, .074, .48, 1.21, .025, .85)
  for (const [x, z] of [[2.46, .36], [2.98, .74], [2.05, .56]]) {
    studioCylinder(group, '#759669', x, .103, z, .183, .028, .106)
    studioRound(group, '#eac0a9', x + .01, .137, z, .058, .039, .047)
  }
  for (let i = 0; i < 33; i++) {
    const side = i < 20 ? -1 : 1, x = side * (2.9 + (i * 13 % 18) * .075), z = -1.12 + (i * 29 % 44) * .105
    if (side > 0 && z < 1.62) continue
    const h = .15 + i % 4 * .052
    studioBox(group, '#688954', x, h / 2, z, .036, h, .037)
    studioRound(group, ['#efd6a0', '#dcabac', '#b9b9d7'][i % 3], x, h, z, .11, .063, .102)
    studioRound(group, '#efbd75', x, h + .046, z, .035, .028, .035)
  }
  for (let i = 0; i < 3; i++) studioBox(group, '#c8a083', .70, .50, -2.44 + i * .125, 1.64, .075, .122)
  for (const x of [.11, 1.29]) for (const z of [-2.42, -2.18]) studioBox(group, '#8b775f', x, .25, z, .09, .5, .09)
  return group
}

export function createPixelStudioScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' })
  renderer.xr.enabled = true
  const scene = new Scene(), camera = new PerspectiveCamera(40, 1, .05, 90), previewCamera = new PerspectiveCamera(39, 1.5, .05, 90)
  const ring = new Mesh(new RingGeometry(.58, .635, 36), new MeshBasicMaterial({ color: '#f9e7ae', side: DoubleSide, depthWrite: false }))
  ring.rotation.x = -Math.PI / 2
  const room = studioRoom(), garden = studioGarden(), stageObjects = new Group()
  scene.add(room, garden, stageObjects, ring)
  const sun = new DirectionalLight('#ffe7c6', 2.25)
  sun.position.set(-4, 8, 5)
  scene.add(new HemisphereLight('#dce7f2', '#837888', 1.8), sun)
  const shadowGeo = new CircleGeometry(1, 24)
  const shadowMat = new MeshBasicMaterial({ color: '#55475c', transparent: true, opacity: .21, depthWrite: false })
  const defaultView: StudioView = { angle: .52, pitch: .53, zoom: 1 }
  let view: StudioView = { ...defaultView }
  let space: StudioSpace = 'room', width = 0, height = 0, petKey = ''
  let petModel: LocalModel | null = null
  const samples = new Map<string, LocalModel>()
  const entries = new Map<string, { item: string; container: Group; shadow: Mesh }>()
  const ray = new Raycaster(), plane = new Plane(new Vector3(0, 1, 0), 0), uv = new Vector2(), hit = new Vector3()
  const eye = new Vector3()
  let session: XRSession | null = null, xrToken = 0
  let hitSource: XRHitTestSource | null = null

  function resize(w: number, h: number, force = false) {
    if (w < 2 || h < 2 || (!force && w === width && h === height)) return
    width = w; height = h
    camera.aspect = width / height
    if (!session) {
      const scale = Math.min(.70, 720 / Math.max(w, h))
      renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
    }
    cameraPose()
  }
  function cameraPose() {
    if (space === 'ar') {
      camera.fov = 52
      camera.position.set(0, 2.65, 5.6)
      camera.lookAt(0, .49, -.28)
    } else {
      poseVirtualCamera(camera, view)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }

  function poseVirtualCamera(target: PerspectiveCamera, { angle, pitch, zoom, focus }: StudioView) {
    target.fov = 39
    const compact = space === 'room'
    const portraitFit = Math.max(0, .88 - target.aspect) * 12
    const overview = (compact ? 11.45 + Math.max(0, 1.3 - target.aspect) * 4.3 : 16.75 + Math.max(0, 1.28 - target.aspect) * 6.8) + portraitFit
    const center = new Vector3(-.10, compact ? .91 : .78, compact ? -.2 : -.18)
    let distance = overview + (compact && target.aspect >= 1.3 ? .65 : 0)
    if (focus && focus !== 'wide') {
      if (focus === 'friend') {
        const pet = entries.get('pet')?.container.position
        if (pet) center.copy(pet).add(new Vector3(0, .95, 0))
      } else if (focus === 'desk') center.set(compact ? desk.x : 2.7, compact ? 1.58 : .58, compact ? desk.z : .42)
      else center.set(compact ? roomSurfaces.upper.x : 3.1, compact ? 1.83 : 1.55, compact ? roomSurfaces.upper.z : -1.9)
      distance = focus === 'shelf' ? 5.5 : focus === 'desk' ? 4.35 : 4.7
    }
    distance /= zoom
    eye.set(Math.sin(angle) * Math.cos(pitch) * distance, Math.sin(pitch) * distance, Math.cos(angle) * Math.cos(pitch) * distance)
    if (focus && focus !== 'wide') eye.add(center)
    target.position.copy(eye)
    target.lookAt(center)
    target.updateProjectionMatrix()
    target.updateMatrixWorld()
  }

  function previewView(focus: StudioPreview): StudioView {
    if (focus === 'wide') return { focus, angle: .85, pitch: .69, zoom: .93 }
    if (focus === 'desk') return { focus, angle: -.18, pitch: .44, zoom: .92 }
    return { focus, angle: focus === 'friend' ? .16 : .26, pitch: focus === 'friend' ? .21 : .36, zoom: .92 }
  }

  function entry(id: string, item: string, model: Group, at: StudioTransform) {
    let current = entries.get(id)
    if (!current || current.item !== item) {
      if (current) stageObjects.remove(current.container)
      const container = new Group(), shadow = new Mesh(shadowGeo, shadowMat)
      shadow.rotation.x = -Math.PI / 2
      shadow.position.y = .011; shadow.scale.set(.60, .43, 1)
      container.add(model.clone(true), shadow)
      stageObjects.add(container)
      current = { item, container, shadow }
      entries.set(id, current)
    }
    current.container.position.set(at.x, surfaceHeight(space, at), at.z)
    current.container.rotation.y = at.turn
    current.container.scale.setScalar(at.size)
  }

  function clearAR() { xrToken++; if (session) void session.end().catch(() => {}) }

  return {
    resize,
    orbit(delta: number, tilt = 0) {
      if (space === 'ar') return
      view.angle = studioClamp(view.angle + delta, -.52, 1.15)
      view.pitch = studioClamp(view.pitch + tilt, .20, .94)
      cameraPose()
    },
    zoom(delta: number) {
      if (space === 'ar') return
      view.zoom = studioClamp(view.zoom + delta, .82, 1.68)
      cameraPose()
    },
    setView(next = defaultView) {
      const previous = view
      view = { ...next }
      cameraPose()
      return previous
    },
    showPreview(focus: StudioPreview) {
      if (space === 'ar') return
      view = previewView(focus)
      cameraPose()
    },
    drawPreviews(previews: { canvas: HTMLCanvasElement; focus: StudioPreview }[]) {
      if (session || space === 'ar' || !width || !height || !canvas.width || !canvas.height) return
      const selected = ring.visible
      ring.visible = false
      try {
        renderer.setScissorTest(true)
        for (const { canvas: thumb, focus } of previews) {
          const ctx = thumb.getContext('2d')
          if (!ctx) continue
          const scale = Math.min(1, canvas.width / thumb.width, canvas.height / thumb.height)
          const w = Math.floor(thumb.width * scale), h = Math.floor(thumb.height * scale)
          if (!w || !h) continue
          previewCamera.aspect = w / h
          poseVirtualCamera(previewCamera, previewView(focus))
          renderer.setViewport(0, 0, w, h)
          renderer.setScissor(0, 0, w, h)
          renderer.render(scene, previewCamera)
          ctx.clearRect(0, 0, thumb.width, thumb.height)
          ctx.imageSmoothingEnabled = false
          ctx.drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, thumb.width, thumb.height)
        }
      } finally {
        renderer.setScissorTest(false)
        renderer.setViewport(0, 0, canvas.width, canvas.height)
        ring.visible = selected
      }
    },
    sync(state: StudioState, world: StudioSpace, selected: string | null, marker: StudioPoint | null = null) {
      if (space !== world) view = { ...defaultView }
      space = world
      room.visible = space === 'room'
      garden.visible = space === 'garden'
      const layout = state.layouts[space], valid = new Set(layout.objects.map(o => o.id))
      if (!layout.hidePet) valid.add('pet')
      for (const [id, model] of entries) if (!valid.has(id)) { stageObjects.remove(model.container); entries.delete(id) }
      const look = state.looks[state.animal], key = state.animal + JSON.stringify(look)
      if (key !== petKey || !petModel) {
        petModel?.dispose()
        petModel = makeStudioAnimal(state.animal, look)
        petKey = key
      }
      if (!layout.hidePet) entry('pet', petKey, petModel.group, layout.pet)
      for (const object of layout.objects) {
        if (!samples.has(object.item)) {
          const photo = state.props.find(p => p.id === object.item)
          samples.set(object.item, photo ? makeStudioProp(photo) : makeStudioBuiltin(object.item))
        }
        entry(object.id, object.item, samples.get(object.item)!.group, object)
      }
      const allowed = new Set(state.props.map(p => p.id))
      for (const [id, model] of samples) if (id.startsWith('shot-') && !allowed.has(id)) { model.dispose(); samples.delete(id) }
      const at = selected === 'pet' ? layout.pet : layout.objects.find(o => o.id === selected)
      const target = marker ?? at
      ring.visible = !!target
      if (target) {
        ring.position.set(target.x, surfaceHeight(space, target) + .034, target.z)
        const size = marker ? .71 : at?.size ?? 1
        ring.scale.set(size, target.surface === 'shelf' || target.surface === 'upper' ? Math.min(size, .47) : size, 1)
      }
      cameraPose()
      stageObjects.updateMatrixWorld(true)
    },
    draw(showSelection = true) {
      if (session) return
      const shown = ring.visible
      if (!showSelection) ring.visible = false
      renderer.render(scene, camera)
      ring.visible = shown
    },
    point(u: number, v: number): StudioPoint | null {
      ray.setFromCamera(uv.set(u * 2 - 1, 1 - v * 2), camera)
      if (space === 'room') {
        let closest: StudioPoint | null = null, distance = Infinity
        for (const surface of roomLayers) {
          const area = roomSurfaces[surface]
          if (!ray.ray.intersectPlane(plane.setComponents(0, 1, 0, -area.height), hit)
            || Math.abs(hit.x - area.x) > area.w / 2 || Math.abs(hit.z - area.z) > area.d / 2) continue
          const depth = hit.distanceToSquared(ray.ray.origin)
          if (depth < distance) { distance = depth; closest = studioSurfacePoint(surface, hit.x, hit.z) }
        }
        return closest
      }
      if (!ray.ray.intersectPlane(plane.setComponents(0, 1, 0, 0), hit) || Math.abs(hit.x) > 4.65 || Math.abs(hit.z) > 3.72) return null
      return { x: studioClamp(hit.x, -4.1, 4.1), z: studioClamp(hit.z, -3.3, 3.3) }
    },
    dragPoint(u: number, v: number, anchor: StudioPoint): StudioPoint | null {
      ray.setFromCamera(uv.set(u * 2 - 1, 1 - v * 2), camera)
      if (!ray.ray.intersectPlane(plane.setComponents(0, 1, 0, -surfaceHeight(space, anchor)), hit)) return null
      return { x: hit.x, z: hit.z, surface: anchor.surface }
    },
    hit(u: number, v: number) {
      ray.setFromCamera(uv.set(u * 2 - 1, 1 - v * 2), camera)
      const models = [...entries.values()].map(model => model.container.children[0])
      const closest = ray.intersectObjects(models, true)[0]?.object
      if (!closest) return null
      let node = closest
      while (node.parent && node.parent.parent !== stageObjects) node = node.parent
      for (const [id, model] of entries) if (node.parent === model.container) return id
      return null
    },
    closeAR: clearAR,
    async openAR(overlay: HTMLElement, status: (state: 'search' | 'ready' | 'placed' | 'ended') => void) {
      if (!navigator.xr || session) return false
      const token = ++xrToken
      const next = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: { root: overlay } })
      if (token !== xrToken) { await next.end(); return false }
      session = next
      const xrScene = new Scene(), floor = new Group()
      const target = new Mesh(new RingGeometry(.09, .12, 24), new MeshBasicMaterial({ color: '#e8dbb8', side: DoubleSide }))
      const mark = new Group(), poseMatrix = new Matrix4()
      target.rotation.x = -Math.PI / 2; mark.add(target)
      xrScene.add(new AmbientLight('#fff2df', 2.4), sun.clone(), floor, mark)
      floor.add(stageObjects.clone(true))
      floor.scale.setScalar(.48)
      floor.visible = mark.visible = false
      next.addEventListener('end', () => {
        hitSource?.cancel(); hitSource = null; session = null
        renderer.setAnimationLoop(null); target.geometry.dispose(); target.material.dispose()
        queueMicrotask(() => {
          resize(width, height, true)
          status('ended')
        })
      }, { once: true })
      try {
        renderer.xr.setReferenceSpaceType('local')
        await renderer.xr.setSession(next)
        const viewer = await next.requestReferenceSpace('viewer')
        const source = await next.requestHitTestSource?.({ space: viewer })
        if (!source) throw new Error('No surface tracking')
        if (session !== next || token !== xrToken) { source.cancel(); return false }
        hitSource = source
        let lastStatus = false
        renderer.setAnimationLoop((_time, frame) => {
          const reference = renderer.xr.getReferenceSpace()
          const pose = frame && reference ? frame.getHitTestResults(source)[0]?.getPose(reference) : null
          mark.visible = !!pose
          if (pose) poseMatrix.fromArray(pose.transform.matrix).decompose(mark.position, mark.quaternion, mark.scale)
          if (lastStatus !== mark.visible) { lastStatus = mark.visible; if (!floor.visible) status(pose ? 'ready' : 'search') }
          renderer.render(xrScene, camera)
        })
        next.addEventListener('select', () => {
          if (!mark.visible) return
          floor.position.copy(mark.position)
          const eye = renderer.xr.getCamera().position
          floor.rotation.y = Math.atan2(eye.x - floor.position.x, eye.z - floor.position.z)
          floor.visible = true
          status('placed')
        })
        return true
      } catch (error) {
        if (session === next) await next.end().catch(() => {})
        throw error
      }
    },
  }
}

export function createStudioPortrait(canvas: HTMLCanvasElement, animal: Species, look: StudioLook) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, powerPreference: 'low-power' })
  renderer.setSize(176, 220, false)
  const scene = new Scene(), camera = new OrthographicCamera(-2.7, 2.7, 3.375, -3.375, .1, 20)
  camera.position.set(0, 0, 10)
  const sun = new DirectionalLight('#ffe7cb', 2.4)
  sun.position.set(-3, 4, 6)
  scene.add(new HemisphereLight('#e9f4ff', '#826f83', 1.65), sun)
  const model = makeStudioAnimal(animal, look), pose = new Group()
  const center = new Box3().setFromObject(model.group).getCenter(new Vector3())
  model.group.position.sub(center)
  pose.add(model.group)
  scene.add(pose)
  const arm = model.group.getObjectByName('wave-arm')!
  return {
    render(x: number, y: number, wave: boolean, seconds: number) {
      pose.position.set((x - .5) * 5.4, (.5 - y) * 6.75, 0)
      pose.rotation.set(-.04, wave ? -.13 : .22, wave ? -.08 : .025)
      arm.position.set(wave ? .55 : .42, wave ? .83 : .53, .27)
      arm.rotation.z = wave ? -.62 + Math.sin(seconds * 8) * .33 : .37
      renderer.render(scene, camera)
    },
    dispose() { model.dispose(); renderer.dispose(); renderer.forceContextLoss() },
  }
}
