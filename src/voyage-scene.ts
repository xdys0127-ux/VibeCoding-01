import {
  AmbientLight, Color, DirectionalLight, Fog, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'
import { voyageBoat, voyageCloud, voyageGull, voyageIslandMesh } from './voyage-scenery'
import { voyageIslands } from './voyage-world'
import type { VoyageShip } from './voyage-world'

const sky = '#a1d9d9'

function ocean() {
  const water = new Mesh(new PlaneGeometry(500, 500), new ShaderMaterial({
    uniforms: {
      tick: { value: 0 },
      daylight: { value: new Color('#299eab') },
      shadow: { value: new Color('#197d9c') },
      haze: { value: new Color(sky) },
      shoal: { value: new Color('#69cbb1') },
      foam: { value: new Color('#b4e6cd') },
      islands: { value: voyageIslands.map(({ x, z, radius }) => new Vector3(x, z, radius)) },
    },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float tick;
      uniform vec3 daylight, shadow, haze, shoal, foam, islands[7];
      varying vec3 world;
      float hash(vec2 cell) { return fract(sin(dot(cell, vec2(92.7, 47.3))) * 43758.53); }
      void main() {
        vec2 p = floor(world.xz * 6.0) / 6.0;
        float time = floor(tick * 8.0) / 8.0;
        float wave = sin(p.x * .27 + p.y * .38 - time * 1.64) + sin(p.x * .39 - p.y * .18 + time * .69);
        vec3 color = mix(shadow, daylight, floor((wave + 2.0) * 1.4) / 5.0 * .75 + .18);
        float beach = 300.0;
        for (int i = 0; i < 7; i++) {
          beach = min(beach, length(p - islands[i].xy) - islands[i].z);
        }
        float ripples = sin(p.x * 1.2 + p.y * .7 - time) * .38 + sin(p.y * 1.5) * .24;
        float coast = beach + ripples;
        if (coast < 5.8) {
          color = mix(color, shoal, coast < 2.3 ? .94 : .47);
          if (coast < 1.1 || (coast > 2.45 && coast < 2.73 && wave > -.48)) color = mix(color, foam, .77);
        }
        vec2 local = vec2((p.x + p.y * .28) / 3.8, p.y / 1.8);
        vec2 cell = floor(local), f = fract(local);
        float chance = hash(cell), crest = hash(cell + vec2(3.0, 8.0));
        float line = .26 + floor((sin(time * 1.02 + chance * 18.0) + 1.0) * 2.0) * .065;
        if (f.y > line && f.y < line + .073 && f.x > .12 + crest * .42 &&
            f.x < .43 + crest * .41 && wave > -.86 && chance > .28) color = mix(color, foam, .19 + .26 * crest);
        float distanceToEye = length(world.xz - cameraPosition.xz);
        gl_FragColor = vec4(mix(color, haze, smoothstep(53.0, 185.0, distanceToEye)), 1.0);
        #include <colorspace_fragment>
      }
    `,
  }))
  water.rotation.x = -Math.PI / 2
  return water
}

export function createVoyageScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'low-power' })
  const scene = new Scene(), camera = new PerspectiveCamera(54, 1, .13, 260)
  scene.background = new Color(sky)
  scene.fog = new Fog(sky, 62, 177)
  const key = new DirectionalLight('#fff1d5', 2.0)
  key.position.set(-22, 38, 14)
  scene.add(new AmbientLight('#fff5df', 1.45), key)
  const water = ocean(), { boat, rig } = voyageBoat()
  scene.add(water, boat, ...voyageIslands.map(voyageIslandMesh))

  for (let i = 0; i < 17; i++) {
    const angle = i * Math.PI * 2 / 17 + .16
    const radius = 96 + i % 3 * 20
    scene.add(voyageCloud(Math.sin(angle) * radius, 17 + (i * 13 % 22), Math.cos(angle) * radius, 14 + i * 7 % 19, i))
  }
  const gulls = Array.from({ length: 7 }, () => voyageGull())
  gulls.forEach(({ gull }) => scene.add(gull))
  const wake = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: '#bbe6ca', transparent: true, opacity: .76, depthWrite: false }), 38)
  wake.frustumCulled = false
  scene.add(wake)
  const ripples = Array.from({ length: wake.count }, () => ({ x: 0, z: 0, angle: 0, age: 10 }))
  const matrix = new Matrix4(), stretch = new Matrix4(), eye = new Vector3(), aim = new Vector3(), wakeScale = new Vector3()
  let foamTime = 0, next = 0, last = -1
  let width = 1, height = 1, currentMode = '', lastX = 0, lastZ = 0

  return {
    reset() {
      currentMode = ''
      foamTime = next = 0
      for (const ripple of ripples) ripple.age = 10
    },
    resize(w: number, h: number) {
      if (w === width && h === height) return
      width = w
      height = h
      const scale = Math.min(.43, 475 / Math.max(w, h))
      renderer.setSize(Math.max(1, Math.round(w * scale)), Math.max(1, Math.round(h * scale)), false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    draw(ship: VoyageShip, now: number, mode: 'first' | 'third', intro: boolean, reduced: boolean) {
      const t = now / 1000, dt = last < 0 ? 0 : Math.min(t - last, .06)
      last = t
      water.material.uniforms.tick.value = reduced ? 0 : t
      const heading = ship.heading, fx = Math.sin(heading), fz = -Math.cos(heading)
      const rx = -fz, rz = fx, bob = reduced ? 0 : Math.sin(t * 2.4) * .13
      boat.position.set(ship.x, bob, ship.z)
      boat.rotation.set(reduced ? 0 : Math.cos(t * 1.8) * .023, -heading, -ship.rudder * .061, 'YXZ')
      rig.visible = mode === 'third'
      boat.visible = true
      if (mode === 'first') {
        eye.set(ship.x - fx * 2.35, 3.55 + bob, ship.z - fz * 2.35)
        aim.set(ship.x + fx * 17, 2.45 + bob, ship.z + fz * 17)
      } else {
        const lateral = (intro ? 7.2 : 5.6) * Math.min(1, Math.max(.58, camera.aspect))
        const back = intro ? 16.5 : 15.4
        eye.set(ship.x - fx * back + rx * lateral, (intro ? 12.0 : 10.8) + bob * .5, ship.z - fz * back + rz * lateral)
        aim.set(ship.x + fx * 7.5, 3.05, ship.z + fz * 7.5)
      }
      const snap = currentMode !== mode || Math.hypot(lastX - ship.x, lastZ - ship.z) > 10 || reduced
      camera.position.lerp(eye, snap ? 1 : 1 - Math.exp(-7 * dt))
      camera.up.set(mode === 'first' ? ship.rudder * .035 : 0, 1, 0)
      camera.lookAt(aim)
      currentMode = mode
      lastX = ship.x
      lastZ = ship.z

      gulls.forEach(({ gull, wings }, i) => {
        const angle = (reduced ? 0 : t * .25) + i * 2
        const r = 10 + i % 3 * 7
        gull.position.set(Math.sin(angle) * r - 7, 7.5 + i % 4 * 1.7 + Math.sin(angle * 2.1) * .7, Math.cos(angle) * r - 22)
        gull.rotation.y = -angle - Math.PI / 2
        const flap = reduced ? 0 : Math.sin(t * 6 + i * .9) * .53
        wings[0].rotation.z = -flap
        wings[1].rotation.z = flap
      })

      foamTime += dt
      if (ship.speed > .8 && foamTime > .073) {
        foamTime = 0
        for (const side of [-1, 1]) {
          const ripple = ripples[next]
          next = (next + 1) % ripples.length
          const spread = 1.13 + (next % 5) * .16
          Object.assign(ripple, { x: ship.x - fx * 3.35 + rx * spread * side, z: ship.z - fz * 3.35 + rz * spread * side,
            angle: -heading + side * .33, age: 0 })
        }
      }
      ripples.forEach((ripple, i) => {
        ripple.age += dt
        const a = ripple.age > 2 ? 0 : 1 - ripple.age / 2
        matrix.makeRotationY(ripple.angle).multiply(stretch.makeRotationX(-Math.PI / 2))
        matrix.scale(wakeScale.set((.42 + ((i * 9) % 7) * .095) * a, .25 * a, 1))
        matrix.setPosition(ripple.x, .035, ripple.z)
        wake.setMatrixAt(i, matrix)
      })
      wake.instanceMatrix.needsUpdate = true
      renderer.render(scene, camera)
    },
  }
}
