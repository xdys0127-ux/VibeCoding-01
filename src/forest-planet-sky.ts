import * as T from 'three'
import { localSky } from './forest-planet-world'
import type { Place } from './forest-planet-world'

export function createPlanetSky(
  scene: T.Scene,
  host: HTMLElement,
  season: string,
  origin: Place,
  light: T.DirectionalLight,
  ambient: T.HemisphereLight,
) {
  const surface = host.closest<HTMLElement>('.fp')!,
    canvas = surface.querySelector<HTMLCanvasElement>('.fp-sky')!,
    ctx = canvas.getContext('2d')!
  const cloudParts = Array.from({ length: 9 }, (_, i) => ({
    angle: i * 2.4,
    slope: Math.sin(i * 7) * 0.75,
    height: 4.07 + (i % 3) * 0.16,
  }))
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    new T.MeshLambertMaterial({ color: 0xfff9ec, flatShading: true }),
    cloudParts.length * 4,
  )
  const birds = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshLambertMaterial({ color: 0x57677b }),
    21,
  )
  clouds.castShadow = birds.castShadow = true
  clouds.frustumCulled = birds.frustumCulled = false
  clouds.raycast = birds.raycast = () => {}
  scene.add(clouds, birds)
  const dummy = new T.Object3D(),
    orbit = new T.Object3D(),
    up = new T.Vector3(),
    east = new T.Vector3(),
    north = new T.Vector3()
  const matrix = new T.Matrix4(),
    axis = new T.Vector3(1, 0, 0)
  function basis(a: number, incline: number, r: number) {
    up.set(Math.sin(a), 0, Math.cos(a)).applyAxisAngle(axis, incline)
    east.set(Math.cos(a), 0, -Math.sin(a)).applyAxisAngle(axis, incline)
    north.crossVectors(east, up)
    orbit.position.copy(up).multiplyScalar(r)
    orbit.quaternion.setFromRotationMatrix(matrix.makeBasis(east, up, north))
    orbit.updateMatrix()
  }
  function part(
    mesh: T.InstancedMesh,
    index: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    roll = 0,
  ) {
    dummy.position.set(x, y, z)
    dummy.rotation.set(roll, 0, 0)
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    mesh.setMatrixAt(index, matrix.multiplyMatrices(orbit.matrix, dummy.matrix))
  }
  const seeds = Array.from({ length: 115 }, () => ({
    x: Math.random(),
    y: Math.random(),
    speed: 0.45 + Math.random(),
    phase: Math.random() * 6.28,
  }))
  const home = new T.Vector3(
    Math.sin(origin.lon) * Math.cos(origin.lat),
    Math.sin(origin.lat),
    Math.cos(origin.lon) * Math.cos(origin.lat),
  )
  const localEast = new T.Vector3(Math.cos(origin.lon), 0, -Math.sin(origin.lon))
  const localNorth = new T.Vector3().crossVectors(home, localEast)
  let lastMinute = -1,
    night = false
  return function draw(t: number, extraRadius = 0) {
    cloudParts.forEach((c, i) => {
      basis(c.angle + t * 0.024, c.slope, c.height + extraRadius)
      for (let k = 0; k < 4; k++)
        part(
          clouds,
          4 * i + k,
          (k - 1.5) * 0.14,
          k === 1 ? 0.08 : 0,
          Math.sin(k + i) * 0.055,
          0.17 + (k % 2) * 0.05,
          0.1 + (k % 2) * 0.055,
          0.14,
        )
    })
    for (let i = 0; i < 7; i++) {
      basis(
        i * 0.2 + Math.floor(i / 3) * 1.9 + t * 0.13,
        Math.sin(Math.floor(i / 3) * 2) * 0.65 + 0.24,
        3.91 + extraRadius + (i % 3) * 0.12,
      )
      part(birds, i * 3, 0, 0, 0, 0.1, 0.036, 0.044)
      for (const s of [-1, 1])
        part(
          birds,
          i * 3 + (s < 0 ? 1 : 2),
          -0.017,
          0.025,
          s * 0.076,
          0.055,
          0.018,
          0.099,
          s * Math.sin(t * 7 + i) * 0.65,
        )
    }
    clouds.instanceMatrix.needsUpdate = birds.instanceMatrix.needsUpdate = true
    const date = new Date(),
      minute = date.getHours() * 60 + date.getMinutes()
    if (minute !== lastMinute) {
      lastMinute = minute
      const sky = localSky(date)
      night = sky.night
      surface.dataset.sky = night ? '밤' : sky.twilight ? '노을' : '낮'
      surface.dataset.season = season
      surface.querySelector('.fp-weather small')!.textContent = '행성 관측 일지 · ' + sky.label
      const angle = night ? ((sky.hour + 5) * Math.PI) / 12 : ((sky.hour - 12) * Math.PI) / 14
      light.position
        .copy(home)
        .multiplyScalar(night ? 0.6 : Math.max(0.2, Math.cos(angle) * 0.98))
        .addScaledVector(localEast, Math.sin(angle))
        .addScaledVector(localNorth, 0.44)
        .normalize()
        .multiplyScalar(11)
      light.color.set(night ? 0xc4d7ff : sky.twilight ? 0xffc18d : 0xffefd0)
      light.intensity = night ? 1.22 : season === '여름' ? 2.95 : 2.15
      ambient.color.set(night ? 0xc2d2ee : 0xfff5db)
      ambient.intensity = night ? 1.35 : 1.93
    }
    const w = Math.max(1, Math.round(host.clientWidth * 0.52)),
      h = Math.max(1, Math.round(host.clientHeight * 0.52))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.clearRect(0, 0, w, h)
    if (night) {
      for (const p of seeds) {
        ctx.fillStyle = 'rgba(255,247,215,' + (0.55 + 0.42 * Math.sin(t * p.speed + p.phase)) + ')'
        const x = p.x * w,
          y = p.y * h
        ctx.fillRect(x, y, 1.5, 1.5)
        if (p.speed > 1.29 && Math.sin(t + p.phase) > 0.6) {
          ctx.fillRect(x - 1, y + 0.5, 4, 1)
          ctx.fillRect(x + 0.5, y - 1, 1, 4)
        }
      }
      // A short stream of falling stars crosses the Milky Way at intervals.
      const interval = Math.floor(t / 21),
        local = t % 21
      for (let i = 0; i < 7; i++) {
        const age = local - 3 - i * 0.27
        if (age < 0 || age > 1.1) continue
        const seed = seeds[(interval * 7 + i) % seeds.length],
          x = w * (0.28 + seed.x * 0.6 - age * 0.32),
          y = h * (0.03 + seed.y * 0.21 + age * 0.37)
        const tail = ctx.createLinearGradient(x, y, x + w * 0.095, y - h * 0.11)
        tail.addColorStop(0, '#fff5c9')
        tail.addColorStop(1, '#cde8ff00')
        ctx.strokeStyle = tail
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x + w * 0.095, y - h * 0.11)
        ctx.stroke()
      }
    }
    if (season === '겨울' || season === '가을' || season === '봄') {
      const snow = season === '겨울',
        autumn = season === '가을'
      seeds.slice(0, snow ? 60 : autumn ? 25 : 15).forEach((p, i) => {
        const x = (((p.x * w + Math.sin(t * 0.6 + p.phase) * 9 + t * (autumn ? 5 : 1.6)) % w) + w) % w,
          y = (p.y * h + t * (snow ? 9 : 7) * p.speed) % h
        ctx.fillStyle = snow ? '#f6fcff' : autumn ? (i % 2 ? '#c68449' : '#dbac5f') : '#f4c7d4'
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(p.phase + t * (snow ? 0.1 : 0.83))
        ctx.fillRect(-1, -1, snow ? 2 : 3, snow ? 2 : 1.6)
        ctx.restore()
      })
    }
  }
}
