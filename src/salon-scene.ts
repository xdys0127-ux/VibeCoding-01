import * as THREE from 'three'
import { createSalonAvatar, createSalonMap } from './salon-models'
import { MEDITATION_GUIDE, nearestStation, STATIONS } from './salon-world'
import type { SalonPlayer, SalonSnapshot } from './salon-world'
import { characters } from './characters'
import { CHARACTER_INK_COLORS } from './salon-colors'
import { CONSTELLATIONS } from './constellations'
import { publicAsset } from './public-asset'
import { createFollowMotion } from './salon-follow-motion'
import { solveSalonCameraOrbit } from './salon-camera-orbit'

export function createSalonScene(canvas: HTMLCanvasElement, labels: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-12, 12, 9, -9, .1, 100)
  const followCamera = new THREE.PerspectiveCamera(50, 1, .05, 100)
  let activeCamera: THREE.Camera = camera
  const ambient = new THREE.HemisphereLight(0xfff1de, 0xb5a8c6, 2.5); scene.add(ambient)
  const sun = new THREE.DirectionalLight(0xffe8c8, 2.6); sun.position.set(-8, 18, 10); sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 14, bottom: -14, far: 55 }); sun.shadow.normalBias = .035; sun.shadow.bias = -.0003; scene.add(sun)
  const fill = new THREE.DirectionalLight(0xd9d5ff, .9); fill.position.set(8, 6, -6); scene.add(fill)
  // A single unshadowed ceiling light keeps the enclosed room warm without
  // adding another shadow pass on phones. The shell does not block the sun map.
  const ceilingLight = new THREE.PointLight(0xffe6bf, 18, 18, 2); ceilingLight.position.set(0, 3.8, 0); ceilingLight.visible = false; scene.add(ceilingLight)
  const map = createSalonMap(); scene.add(map.root)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.ShadowMaterial({ opacity: .1, color: 0x8f769f })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.72; ground.receiveShadow = true; scene.add(ground)
  const readers = [3.2, 6.65].map((x, i) => {
    const avatar = createSalonAvatar({ color: i ? 4 : 0, outfit: 2, hat: 1, skin: i ? 2 : 0, hair: i ? 1 : 4 }); avatar.root.position.set(x, .2, -5.2); avatar.update('sit', 0, false); scene.add(avatar.root); return avatar
  })
  const meditationGuide = createSalonAvatar({ color: 1, outfit: 2, hat: 0, skin: 1, hair: 0 })
  meditationGuide.root.position.set(MEDITATION_GUIDE.x, 0, MEDITATION_GUIDE.z); meditationGuide.root.rotation.y = 0
  meditationGuide.update('meditate', 0, false); scene.add(meditationGuide.root)
  const guideName = document.createElement('div'); guideName.className = 'salon-name'; guideName.dataset.role = 'meditation-guide'; guideName.textContent = '명상 선생님'; labels.append(guideName)
  const zones = [
    { x: -5.6, y: 2.9, z: -5.2, text: '수정구슬', icon: '◉', sub: '나의 치이카와 찾기' },
    { x: 4.95, y: 2.75, z: -5.8, text: '오늘의 타로', icon: '✧', sub: '별빛 선생님과 한 장' },
    { x: MEDITATION_GUIDE.x, y: .25, z: 5.9, text: '달빛 명상', icon: '☾', sub: '선생님과 숨 고르기 · 8석' },
    { x: 5, y: 1.1, z: .7, text: '별자리 그리기', icon: '✦', sub: '별을 이어 나만의 별자리' },
  ].map(zone => {
    const el = document.createElement('div'); el.className = 'salon-zone-label'; const title = document.createElement('strong'); title.textContent = `${zone.icon} ${zone.text}`; const sub = document.createElement('small'); sub.textContent = zone.sub; el.append(title, sub); labels.append(el); return { ...zone, el }
  })
  type VisiblePlayer = { player: SalonPlayer; model: ReturnType<typeof createSalonAvatar>; label: HTMLDivElement; phase: number; effect: HTMLElement | null; effectKey: string }
  const players = new Map<string, VisiblePlayer>()
  let snapshot: SalonSnapshot = { now: 0, players: [] }, selfId = '', overview = false, width = 1, height = 1
  let followView = false, followReady = false, framingReady = false, yaw = 0, orbitYaw = 0, orbitRadius = 5.2, followHeight = 3
  const followMotion = createFollowMotion()
  let shadowDirty = true
  const look = new THREE.Vector3(0, 1.5, 0), cameraOffset = new THREE.Vector3(12, 20, 18), projected = new THREE.Vector3()
  const followTarget = new THREE.Vector3(), desiredTarget = new THREE.Vector3(), framingPoint = new THREE.Vector3()
  const followTargetHeight = () => width < 760 ? .55 : .9
  function prepareFollowView(me: VisiblePlayer) {
    if (followReady) return
    yaw = me.player.angle; followHeight = 3
    followMotion.reset(yaw)
    const { x, z } = me.model.root.position
    const orbit = solveSalonCameraOrbit(x, z, yaw, yaw, 0, true)
    orbitYaw = orbit.yaw; orbitRadius = orbit.radius
    followCamera.position.set(orbit.x, followHeight, orbit.z)
    followTarget.set(x, followTargetHeight(), z)
    followReady = true; framingReady = false
  }
  function projectedIsVisible() {
    return Number.isFinite(projected.x) && Number.isFinite(projected.y)
      && Math.abs(projected.x) <= 1.08 && Math.abs(projected.y) <= 1.08 && projected.z >= -1 && projected.z <= 1
  }
  function positionLabel(el: HTMLElement, x: number, y: number, z: number) {
    projected.set(x, y, z).project(activeCamera)
    const screenY = (1 - projected.y) * height / 2
    el.hidden = !projectedIsVisible() || (width < 800 && screenY < 80)
    if (!el.hidden) el.style.transform = `translate(${(projected.x + 1) * width / 2}px,${(1 - projected.y) * height / 2}px) translate(-50%,-100%)`
  }
  function resultArt(kind: 'tarot' | 'crystal' | 'constellation', value: number) {
    const art = document.createElement('div'); art.className = 'salon-overhead-result'; art.dataset.kind = kind
    if (kind === 'tarot') {
      const image = new Image(); image.src = publicAsset(`tarot/${String(value).padStart(2, '0')}.webp`); image.alt = '뽑은 타로 카드'; image.draggable = false; art.append(image)
    }
    else if (kind === 'constellation') {
      const constellation = CONSTELLATIONS[value]!
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('aria-label', constellation.name)
      for (const stroke of constellation.strokes) {
        const line = document.createElementNS(svg.namespaceURI, 'polyline')
        line.setAttribute('points', stroke.map(index => constellation.stars[index]!.join(',')).join(' ')); line.setAttribute('fill', 'none'); line.setAttribute('stroke', '#f6dc97'); line.setAttribute('stroke-width', '1.3'); svg.append(line)
      }
      for (const [x, y] of constellation.stars) {
        const dot = document.createElementNS(svg.namespaceURI, 'circle'); dot.setAttribute('cx', String(x)); dot.setAttribute('cy', String(y)); dot.setAttribute('r', '2'); dot.setAttribute('fill', '#fff5d5'); svg.append(dot)
      }
      const title = document.createElement('span'); title.textContent = constellation.name; art.append(svg, title)
    } else {
      const drawing = document.createElement('canvas'); drawing.width = drawing.height = 256; const ctx = drawing.getContext('2d')!
      ctx.fillStyle = CHARACTER_INK_COLORS[value]!
      for (const point of characters[value]!.points) { ctx.beginPath(); ctx.arc(128 + point.x * 108, 128 + point.y * 108, 1.55 + point.weight * .35, 0, Math.PI * 2); ctx.fill() }
      drawing.setAttribute('aria-label', characters[value]!.name); art.append(drawing)
    }
    return art
  }
  function setState(next: SalonSnapshot, id: string) {
    if (selfId !== id) followReady = false
    snapshot = next; selfId = id
    const ids = new Set(next.players.map(p => p.id))
    for (const [pid, item] of players) if (!ids.has(pid)) { scene.remove(item.model.root); item.model.dispose(); item.label.remove(); item.effect?.remove(); players.delete(pid); shadowDirty = true }
    for (const p of next.players) {
      let item = players.get(p.id)
      if (!item) {
        const model = createSalonAvatar(p.avatar); model.root.position.set(p.x, 0, p.z); model.root.rotation.y = p.angle; scene.add(model.root)
        const label = document.createElement('div'); label.className = 'salon-name'; label.textContent = p.nickname; label.dataset.player = p.id; labels.append(label)
        item = { model, label, player: p, phase: 0, effect: null, effectKey: '' }; players.set(p.id, item); shadowDirty = true
      }
      if (item.player.pose !== p.pose) shadowDirty = true
      item.player = p; item.label.classList.toggle('is-me', p.id === id)
      const effectKey = p.effect ? `${p.effect.kind}-${p.effect.value}` : ''
      if (effectKey !== item.effectKey) {
        if (item.effect) { item.effect.remove(); item.effect = null }
        if (p.effect) {
          item.effect = resultArt(p.effect.kind, p.effect.value); item.effect.dataset.player = p.id; labels.append(item.effect)
        }
        item.effectKey = effectKey
      }
    }
  }
  function render(dt: number, time: number) {
    const lerp = 1 - Math.exp(-dt * 16), me = players.get(selfId)
    for (const item of players.values()) {
      const { model, player } = item, distance = Math.hypot(model.root.position.x - player.x, model.root.position.z - player.z), moving = distance > .018 && player.pose === 'walk'
      model.root.position.x += (player.x - model.root.position.x) * lerp; model.root.position.z += (player.z - model.root.position.z) * lerp
      let angle = player.angle - model.root.rotation.y; angle = Math.atan2(Math.sin(angle), Math.cos(angle)); model.root.rotation.y += angle * lerp
      if (moving) { item.phase += dt * 12; shadowDirty = true } else item.phase = time * .001
      model.update(player.pose, item.phase, moving)
    }
    const narrow = width < 760, follow = me && (narrow ? !overview : overview)
    const desired = follow ? new THREE.Vector3(Math.max(-7.3, Math.min(7.3, me.model.root.position.x)), 0, Math.max(-5.5, Math.min(5.5, me.model.root.position.z))) : new THREE.Vector3(0, 1.5, 0)
    look.lerp(desired, 1 - Math.exp(-dt * 6))
    // The cutaway includes the new full-height back wall as well as the floor.
    const aspect = width / height, viewHeight = follow ? 10.8 : Math.max(20.5, 26 / aspect)
    camera.left = -viewHeight * aspect / 2; camera.right = viewHeight * aspect / 2; camera.top = viewHeight / 2; camera.bottom = -viewHeight / 2
    camera.position.copy(look).add(cameraOffset); camera.lookAt(look); camera.updateProjectionMatrix(); camera.updateMatrixWorld()
    activeCamera = camera
    if (followView && me) {
      prepareFollowView(me)
      yaw = followMotion.update(me.model.root.rotation.y, dt)
      const initialize = !framingReady
      const { x, z } = me.model.root.position, smoothing = 1 - Math.exp(-dt * 7)
      // Keep a steady world height instead of inheriting the avatar's steps or
      // seated pose. The wider trailing view leaves the whole character visible.
      desiredTarget.set(x, followTargetHeight(), z)
      followTarget.lerp(desiredTarget, smoothing)
      // Follow an arc inside the room, rather than lerping a chord through the
      // avatar. The minimum distance prevents sudden overhead flips near walls.
      const orbit = solveSalonCameraOrbit(followTarget.x, followTarget.z, yaw, orbitYaw, dt)
      orbitYaw = orbit.yaw
      orbitRadius = Math.min(orbit.radius, THREE.MathUtils.lerp(orbitRadius, orbit.radius, smoothing))
      followCamera.position.set(
        followTarget.x - Math.sin(orbitYaw) * orbitRadius,
        THREE.MathUtils.lerp(followCamera.position.y, followHeight, smoothing),
        followTarget.z - Math.cos(orbitYaw) * orbitRadius,
      )
      followCamera.lookAt(followTarget); followCamera.updateMatrixWorld()
      // Fit the whole body even when the safe wall orbit shortens the distance.
      const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(followCamera.fov / 2))
      let extent = 0
      for (const dx of [-.45, .45]) for (const dy of [-.15, 2.1]) for (const dz of [-.45, .45]) {
        framingPoint.set(x + dx, dy, z + dz).applyMatrix4(followCamera.matrixWorldInverse)
        const depth = Math.max(.1, -framingPoint.z)
        extent = Math.max(extent, Math.abs(framingPoint.x) / (depth * tanHalfFov * followCamera.aspect), Math.abs(framingPoint.y) / (depth * tanHalfFov))
      }
      const zoom = Math.min(1, .84 / Math.max(.01, extent))
      followCamera.zoom = initialize || zoom < followCamera.zoom ? zoom : THREE.MathUtils.lerp(followCamera.zoom, zoom, smoothing)
      followCamera.updateProjectionMatrix()
      framingReady = true
      activeCamera = followCamera
    } else followReady = false
    for (const item of players.values()) {
      positionLabel(item.label, item.model.root.position.x, 1.85 + item.model.root.position.y, item.model.root.position.z)
      if (item.effect) {
        // Keep the artwork in a higher DOM layer than every name tag. Fixed pixel
        // sizing and a shared layout prevent overlap at either camera zoom level.
        const screenX = (projected.x + 1) * width / 2, screenY = (1 - projected.y) * height / 2
        const kind = item.effect.dataset.kind
        const artHeight = kind === 'tarot' ? 116 : kind === 'constellation' ? 120 : 100, artWidth = kind === 'tarot' ? 74 : kind === 'constellation' ? 112 : 100
        const safeTop = width < 800 && !followView ? 82 : 8, gap = 8, nameHeight = 24
        const x = Math.max(artWidth / 2 + 8, Math.min(width - artWidth / 2 - 8, screenX))
        const bottom = Math.max(safeTop + artHeight, Math.min(height - nameHeight - gap - 8, screenY - nameHeight - gap))
        const visible = projectedIsVisible()
        item.effect.hidden = item.label.hidden = !visible
        if (visible) {
          item.effect.style.transform = `translate(${x}px,${bottom}px) translate(-50%,-100%)`
          item.label.style.transform = `translate(${x}px,${bottom + gap + nameHeight}px) translate(-50%,-100%)`
        }
      }
    }
    for (const zone of zones) positionLabel(zone.el, zone.x, zone.y, zone.z)
    meditationGuide.update('meditate', time * .001, false)
    positionLabel(guideName, MEDITATION_GUIDE.x, 1.85 + meditationGuide.root.position.y, MEDITATION_GUIDE.z)
    const nearest = me && !me.player.seat ? nearestStation(me.player.x, me.player.z) : undefined
    for (const station of STATIONS) {
      const marker = map.markers.get(station.id)!, material = marker.material as THREE.MeshBasicMaterial
      const occupied = snapshot.players.some(p => p.seat === station.id)
      if (station.kind === 'crystal') {
        material.color.setHex(nearest?.id === station.id ? 0xe6c77e : 0xd3bfeb)
        material.opacity = nearest?.id === station.id ? .3 : .18
      } else {
        material.color.setHex(occupied ? 0xa5c7b9 : nearest?.id === station.id ? 0xffd58a : 0xffedba)
        material.opacity = nearest?.id === station.id ? .85 : occupied ? .18 : .36
      }
    }
    map.crystalCore.rotation.y = time * .00045; map.crystalCore.rotation.z = Math.sin(time * .0008) * .15
    for (let i = 0; i < 4; i++) {
      const person = snapshot.players.find(p => p.seat === `stars-${i}`), lit = person?.effect?.kind === 'constellation'
      const star = map.starLights[i]!, material = star.material as THREE.MeshStandardMaterial
      material.emissiveIntensity = lit ? 1.8 : person ? .6 : .1; star.rotation.y = time * .001; star.position.y = lit ? 1.35 + Math.sin(time * .002 + i) * .08 : .99
    }
    ;(map.constellation.material as THREE.LineBasicMaterial).opacity = .4
    for (const reader of readers) reader.update('sit', time * .001, false)
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false }
    renderer.render(scene, activeCamera)
  }
  return { setState, render,
    resize() {
      const rect = canvas.getBoundingClientRect(); width = Math.max(1, rect.width); height = Math.max(1, rect.height); renderer.setSize(width, height, false)
      followCamera.aspect = width / height; followCamera.updateProjectionMatrix(); shadowDirty = true
    },
    setOverview(value: boolean) { overview = value },
    setFollowView(value: boolean) {
      if (followView === value) return
      followView = value; followReady = false
      map.setInteriorView(value)
      ambient.intensity = value ? 1.65 : 2.5; sun.intensity = value ? 1.4 : 2.6; fill.intensity = value ? .35 : .9
      ceilingLight.visible = value; shadowDirty = true
      const me = players.get(selfId)
      if (followView && me) prepareFollowView(me)
      else followMotion.reset(me?.player.angle ?? 0)
    },
    beginLook() {
      const me = players.get(selfId)
      if (!followView || !me) return
      prepareFollowView(me); followMotion.beginLook()
    },
    endLook() { followMotion.endLook() },
    endMovement() { followMotion.endMovement() },
    lookAround(dx: number, dy: number) {
      const me = players.get(selfId)
      if (!followView || !me || !Number.isFinite(dx) || !Number.isFinite(dy)) return
      prepareFollowView(me)
      followMotion.orbit(-dx * .002)
      followHeight = Math.max(2.4, Math.min(3.8, followHeight + dy * .003))
    },
    movementVector(sx: number, sz: number): { x: number; z: number } {
      const me = players.get(selfId)
      if (!followView || !me) { followMotion.endMovement(); return { x: sx * .83205 + sz * .5547, z: sx * -.5547 + sz * .83205 } }
      prepareFollowView(me)
      // Hold the movement basis for the gesture, so the following camera never
      // steers a held direction into a circle as it catches up with the avatar.
      return followMotion.movement(sx, sz, orbitYaw)
    },
  }
}
