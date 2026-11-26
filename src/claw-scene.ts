import * as THREE from 'three'
import { createClaw, createGantry, createMachine, createPlush } from './claw-models'
import type { ClawGame } from './claw-game'

export function createClawScene(canvas: HTMLCanvasElement, game: ClawGame) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.1
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.setClearColor(0x000000, 0)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, .1, 50)
  const ambient = new THREE.HemisphereLight(0xfffbef, 0xd5bdd1, 2.6); scene.add(ambient)
  const key = new THREE.DirectionalLight(0xfff8e8, 2.3); key.position.set(-3, 8, 6); key.castShadow = true
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -5; key.shadow.camera.right = 5; key.shadow.camera.top = 7; key.shadow.camera.bottom = -4
  key.shadow.normalBias = .025; key.shadow.bias = -.0003; key.shadow.camera.far = 24; scene.add(key)
  const fill = new THREE.DirectionalLight(0xccecff, 1.3); fill.position.set(5, 4, -3); scene.add(fill)
  const machine = createMachine(); scene.add(machine)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: .12, color: 0x8e6381 }))
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.015; floor.receiveShadow = true; scene.add(floor)
  const claw = createClaw(); const gantry = createGantry(); scene.add(claw.root, gantry.root)
  const models = game.plushes.map(p => { const model = createPlush(p.kind); scene.add(model); return model })
  const target = new THREE.Group(); scene.add(target)
  const aimMaterial = new THREE.MeshBasicMaterial({ color: 0xd576a5, transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide })
  const ring = new THREE.Mesh(new THREE.RingGeometry(.33, .35, 48), aimMaterial); ring.rotation.x = -Math.PI / 2; target.add(ring)
  for (const angle of [0, Math.PI / 2]) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(.15, .016), aimMaterial); bar.rotation.set(-Math.PI / 2, 0, angle); target.add(bar)
  }
  const guide = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]), new THREE.LineDashedMaterial({ color: 0xc275a1, transparent: true, opacity: .32, dashSize: .035, gapSize: .035, depthWrite: false }))
  guide.computeLineDistances(); scene.add(guide)
  let width = 1, height = 1, overhead = false
  function updateCamera() {
    const aspect = width / height
    // Fit all eight projected cabinet/tray bounds, including the protruding prize tray.
    camera.position.set(overhead ? 2.1 : 6.3, overhead ? 10 : 6.1, overhead ? 7.5 : 10)
    camera.lookAt(0, 2.65, .35); camera.updateMatrixWorld()
    const bounds = new THREE.Box3().setFromObject(machine)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
      const point = new THREE.Vector3(x, y, z).applyMatrix4(camera.matrixWorldInverse)
      minX = Math.min(minX, point.x); maxX = Math.max(maxX, point.x); minY = Math.min(minY, point.y); maxY = Math.max(maxY, point.y)
    }
    const viewHeight = Math.max(maxY - minY, (maxX - minX) / aspect) * 1.04
    const centerX = (minX + maxX) / 2, centerY = (minY + maxY) / 2
    camera.left = centerX - viewHeight * aspect / 2; camera.right = centerX + viewHeight * aspect / 2
    camera.top = centerY + viewHeight / 2; camera.bottom = centerY - viewHeight / 2
    camera.updateProjectionMatrix()
  }
  function draw() {
    for (const p of game.plushes) {
      const model = models[p.id]!
      model.visible = p.status !== 'collected'; model.position.set(p.x, p.y, p.z)
      model.rotation.set(p.tiltX, p.yaw, p.tiltZ); model.scale.setScalar(p.scale)
    }
    claw.root.position.set(game.claw.x, game.claw.y, game.claw.z); claw.close(game.claw.closed)
    gantry.update(game.claw.x, game.claw.y, game.claw.z)
    target.position.set(game.claw.x, 1.411, game.claw.z); target.visible = !game.busy
    guide.position.copy(target.position); guide.scale.y = game.claw.y - 1.75; guide.visible = !game.busy
    renderer.shadowMap.needsUpdate = true
    renderer.render(scene, camera)
  }
  return {
    draw,
    resize() {
      const rect = canvas.getBoundingClientRect(); width = Math.max(1, rect.width); height = Math.max(1, rect.height)
      renderer.setSize(width, height, false); updateCamera(); draw()
    },
    setView(value: boolean) { overhead = value; (machine.userData.roof as THREE.Group).visible = !value; updateCamera(); draw() },
  }
}
