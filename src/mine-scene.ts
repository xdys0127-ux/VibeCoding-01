import {
  AmbientLight, BoxGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide,
  Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, PerspectiveCamera,
  PlaneGeometry, RingGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three'
import { mineItemOrder, mineItems } from './mine-items'
import { mineCookieBite } from './mine-cookie'
import type { MineCookieFrame } from './mine-cookie'
import type { MineCapture } from './mine-capture'
import type { MineItem, MinePoint } from './mine-world'

type Action = { kind: Exclude<MineItem, 'cookie'>; at: number; aim: MinePoint }
export type MineProjectile = { aim: MinePoint; progress: number }
const origin = { x: .81, y: .77 }
const voxelSize = .093

function panel(capture: MineCapture) {
  const { image } = capture
  const scale = capture.human ? .65 : .35
  const w = scale * Math.min(1, image.width / image.height), h = scale * Math.min(1, image.height / image.width)
  const texture = new CanvasTexture(image)
  texture.colorSpace = SRGBColorSpace
  texture.magFilter = NearestFilter
  const material = new MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#666666', roughness: .95,
    transparent: true, alphaTest: .35, side: DoubleSide })
  const mesh = new Mesh(new PlaneGeometry(w, h), material)
  mesh.position.y = h / 2 + .012
  const group = new Group()
  group.add(mesh)
  return { group, dispose() { texture.dispose(); material.dispose(); mesh.geometry.dispose() } }
}

export async function mineQuickLook(capture: MineCapture) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js')
  const object = panel(capture)
  try {
    const buffer = await new USDZExporter().parseAsync(object.group)
    return URL.createObjectURL(new Blob([buffer], { type: 'model/vnd.usdz+zip' }))
  } finally { object.dispose() }
}

export function createMineScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false })
  renderer.setPixelRatio(.72)
  renderer.xr.enabled = true
  const camera = new PerspectiveCamera(47, 1, .01, 30)
  const scene = new Scene(), held = new Group(), tools = new Group()
  scene.add(held)
  held.add(tools)
  const cache = new Map<string, MeshStandardMaterial>()
  const cube = new BoxGeometry(1, 1, 1)
  const cookiePieces: { mesh: Mesh; bite: number }[] = []
  const bowString: Mesh[] = []
  const up = new Vector3(0, 1, 0)
  const bowBottom = new Vector3(2.65 * voxelSize, 0, 0)
  const bowTop = new Vector3(2.65 * voxelSize, 13 * voxelSize, 0)
  const nock = new Vector3()
  const nockedTip = new Vector3()
  let wasNocked = false
  function material(color: string) {
    if (!cache.has(color)) cache.set(color, new MeshStandardMaterial({ color, roughness: .8 }))
    return cache.get(color)!
  }
  function box(group: Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const mesh = new Mesh(cube, material(color))
    mesh.position.set(x, y, z); mesh.scale.set(w, h, d); group.add(mesh)
    return mesh
  }
  scene.add(new AmbientLight(0xfff4e9, 1.5))
  const key = new DirectionalLight(0xfff2d9, 2.45)
  key.position.set(-1, 3, 2); scene.add(key)
  for (const name of mineItemOrder) {
    const model = new Group()
    model.name = name
    tools.add(model)
    if (name === 'cookie') {
      for (const bite of [1, 2, 3]) {
        const cells = mineItems.cookie.cells.filter(({ x, y }) => mineCookieBite(x, y) === bite)
        const mesh = new InstancedMesh(cube, material('#ffffff'), cells.length)
        const matrix = new Matrix4()
        cells.forEach(({ x, y, color, depth }, i) => {
          mesh.setMatrixAt(i, matrix.makeScale(voxelSize, voxelSize, voxelSize * depth).setPosition(x * voxelSize, y * voxelSize, 0))
          mesh.setColorAt(i, new Color(color))
        })
        model.add(mesh)
        cookiePieces.push({ mesh, bite })
      }
      continue
    }
    const size = name === 'sword' ? .077 : voxelSize
    for (const { x, y, color, depth } of mineItems[name].cells) {
      const wide = name === 'sword' && y >= 5 && Math.abs(x) <= 2 ? size * .72 : size
      box(model, color, x * wide, y * size, 0, wide, size, size * depth)
    }
    if (name === 'bow') for (let index = 0; index < 2; index++) {
      bowString.push(box(model, '#d1c4a8', 0, 0, 0, .025, 1, .025))
    }
  }
  box(held, '#455968', .10, -.36, .12, .32, .58, .27)
  box(held, '#b0b8aa', .092, -.12, .10, .32, .095, .29)
  box(held, '#b47c61', .063, .025, .105, .29, .235, .24)
  box(held, '#d1a084', -.065, .067, .16, .12, .16, .18)
  const arrow = new Group()
  box(arrow, '#b38152', 0, -.28, 0, .039, .57, .04)
  box(arrow, '#dfd6ae', 0, -.51, 0, .12, .14, .047)
  box(arrow, '#8bafa7', 0, .021, 0, .096, .04, .079)
  box(arrow, '#d1e8de', 0, .057, 0, .063, .035, .052)
  box(arrow, '#f0efe4', 0, .086, 0, .029, .026, .031)
  scene.add(arrow)
  let width = 1, height = 1
  const worldPoint = (p: MinePoint, depth: number) => {
    const edge = Math.tan(camera.fov * Math.PI / 360) * depth
    return new Vector3((p.x * 2 - 1) * edge * camera.aspect, (1 - p.y * 2) * edge, -depth)
  }
  const xrScene = new Scene()
  xrScene.add(new AmbientLight(0xffffff, 2.7))
  const ring = new Mesh(new RingGeometry(.065, .081, 4, 1, Math.PI / 4), new MeshBasicMaterial({ color: '#a5e8cc', side: DoubleSide }))
  ring.rotation.x = -Math.PI / 2
  const target = new Group()
  target.add(ring); target.visible = false; xrScene.add(target)
  let session: XRSession | null = null
  let xrVersion = 0
  let hitSource: XRHitTestSource | null = null
  let placed: ReturnType<typeof panel> | null = null

  function closeAR() { xrVersion++; if (session) void session.end().catch(() => {}) }

  function tension(segment: Mesh, from: Vector3, to: Vector3) {
    const axis = to.clone().sub(from)
    segment.position.copy(from).addScaledVector(axis, .5)
    segment.scale.y = axis.length()
    segment.quaternion.setFromUnitVectors(up, axis.normalize())
  }

  return {
    resize(w: number, h: number) {
      width = w; height = h
      camera.aspect = width / height; camera.updateProjectionMatrix()
      if (!session) renderer.setSize(width, height, false)
    },
    draw(item: MineItem, action: Action | null, projectile: MineProjectile | null, now: number, playing: boolean, reduced: boolean,
      drawing: { charge: number; aim: MinePoint } | null, cookie: MineCookieFrame | null, cookieAvailable: boolean) {
      if (session) return
      const drawBow = drawing?.charge ?? 0
      held.visible = playing; arrow.visible = (!!projectile || !!drawing) && playing
      if (!playing) { renderer.clear(); return }
      const elapsed = action ? now - action.at : Infinity
      const duration = action?.kind === 'sword' ? 470 : 395
      const t = Math.min(1, elapsed / duration)
      const motion = t < 1 ? Math.sin(t * Math.PI) * (reduced ? .52 : 1) : 0
      let x = origin.x, y = origin.y + (reduced ? 0 : Math.sin(now / 480) * .006)
      let pitch = -.12, yaw = .29, roll = .40
      const depth = height < 500 ? 3 : 2.85
      let size = Math.min(1, Math.max(.52, camera.aspect * 1.08))
      if (item === 'sword') { x += .027; y += .034; roll = .58; yaw = .44 }
      if (action?.kind === 'sword' || action?.kind === 'pick') {
        const reach = Math.sin(Math.PI * t) ** 1.7 * (reduced ? .32 : 1)
        x += (action.aim.x - x) * reach * .72
        y += (action.aim.y - y) * reach * .61
        roll += (action.kind === 'pick' ? .68 : .88) * motion
        yaw -= .85 * motion; pitch -= .95 * motion
      } else if (cookie && item === 'cookie') {
        const { reach, mouth, chew } = cookie
        x += (mouth.point.x - x) * reach
        y += (mouth.point.y - y) * reach
        pitch *= 1 - reach
        yaw *= 1 - reach
        roll += (-mouth.angle - roll + (reduced ? 0 : chew * .13)) * reach
        const pixels = Math.max(26, Math.min(135, mouth.span * width * 1.28))
        const atMouth = pixels / height * (2 * Math.tan(camera.fov * Math.PI / 360) * depth) / (11 * voxelSize)
        size += (Math.min(size, atMouth) - size) * reach
      } else if (item === 'bow') {
        x += .04 - .046 * drawBow
        y -= .025 + .042 * drawBow
        roll = .11 - .12 * drawBow
        yaw = .35 + .38 * drawBow
        if (action?.kind === 'bow') { x += motion * .045; pitch -= motion * .34 }
      }
      held.position.copy(worldPoint({ x, y }, depth))
      held.rotation.set(pitch, yaw, roll)
      held.scale.setScalar(size)
      if (cookie && item === 'cookie') {
        // Aim the cookie's middle at the lips. The hand is offset below it.
        held.position.sub(new Vector3(0, 5.5 * voxelSize * size * cookie.reach, 0).applyEuler(held.rotation))
      }
      tools.children.forEach(mesh => { mesh.visible = mesh.name === item })
      if (item === 'cookie') {
        const bites = cookie?.bites ?? (cookieAvailable ? 0 : 3)
        for (const { mesh, bite } of cookiePieces) mesh.visible = bite > bites
      }
      if (item === 'bow') {
        nock.copy(bowBottom).lerp(bowTop, .50)
        nock.x += .30 * drawBow
        nock.z += .28 * drawBow
        tension(bowString[0]!, bowBottom, nock)
        tension(bowString[1]!, nock, bowTop)
      }
      if (projectile) {
        const p = projectile.progress
        const from = wasNocked ? nockedTip : worldPoint({ x: .73, y: .55 }, 2.7)
        const destination = worldPoint(projectile.aim, 7.2)
        arrow.position.lerpVectors(from, destination, p)
        arrow.position.y += .55 * p * (1 - p)
        const axis = destination.sub(from); axis.y += .55 * (1 - 2 * p)
        arrow.quaternion.setFromUnitVectors(up, axis.normalize())
      } else if (drawing) {
        const back = held.localToWorld(nock.clone())
        const axis = worldPoint(drawing.aim, 7.2).sub(back).normalize()
        arrow.position.copy(back).addScaledVector(axis, .57)
        arrow.quaternion.setFromUnitVectors(up, axis)
        nockedTip.copy(arrow.position)
        wasNocked = true
      } else wasNocked = false
      renderer.render(scene, camera)
    },
    closeAR,
    inAR() { return !!session },
    async openAR(capture: MineCapture, overlay: HTMLElement, update: (message: string) => void, ended: () => void) {
      if (!navigator.xr || session) return false
      const token = ++xrVersion
      const local = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: { root: overlay } })
      if (token !== xrVersion) { await local.end(); return false }
      session = local
      target.visible = false
      const onEnd = () => {
        hitSource?.cancel(); hitSource = null
        renderer.setAnimationLoop(null)
        if (placed) { xrScene.remove(placed.group); placed.dispose(); placed = null }
        session = null
        renderer.setSize(width, height, false)
        ended()
      }
      local.addEventListener('end', onEnd, { once: true })
      try {
        renderer.xr.setReferenceSpaceType('local')
        await renderer.xr.setSession(local)
        const viewer = await local.requestReferenceSpace('viewer')
        const hit = await local.requestHitTestSource?.({ space: viewer })
        if (!hit) throw new Error('XR hit testing unavailable')
        if (session !== local || token !== xrVersion) { hit.cancel(); return false }
        hitSource = hit
        let ready = false
        renderer.setAnimationLoop((_time, frame) => {
          const reference = renderer.xr.getReferenceSpace()
          const pose = frame && hitSource && reference ? frame.getHitTestResults(hitSource)[0]?.getPose(reference) : null
          target.visible = !!pose
          if (pose) target.matrix.fromArray(pose.transform.matrix).decompose(target.position, target.quaternion, target.scale)
          if (ready !== target.visible) {
            ready = target.visible
            update(ready ? '화면을 눌러 표면에 배치하세요.' : '카메라를 바닥이나 탁자 쪽으로 움직여 주세요.')
          }
          renderer.render(xrScene, camera)
        })
        local.addEventListener('select', () => {
          if (!target.visible) return
          if (placed) { xrScene.remove(placed.group); placed.dispose() }
          placed = panel(capture)
          const eye = renderer.xr.getCamera().position
          placed.group.position.copy(target.position)
          placed.group.rotation.y = Math.atan2(eye.x - target.position.x, eye.z - target.position.z)
          xrScene.add(placed.group)
          update('배치했어요. 다른 표면을 겨냥해 옮길 수 있어요.')
        })
        return true
      } catch (error) {
        if (session === local) await local.end().catch(() => {})
        throw error
      }
    },
  }
}
