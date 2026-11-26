import {
  BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh,
  MeshLambertMaterial,
} from 'three'
import type { VoyageIsland } from './voyage-world'

const cube = new BoxGeometry(1, 1, 1)
const solid = new MeshLambertMaterial({ color: '#ffffff' })
type Box = [x: number, y: number, z: number, width: number, height: number, depth: number, color: string]
const timber = ['#422b29', '#63372c', '#8a4931', '#ad633c', '#cc864a', '#edb773']

function boxes(group: Group, cells: Box[]) {
  const mesh = new InstancedMesh(cube, solid, cells.length)
  const matrix = new Matrix4(), color = new Color()
  cells.forEach(([x, y, z, w, h, d, tint], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(w, h, d).setPosition(x, y, z))
    mesh.setColorAt(i, color.set(tint))
  })
  group.add(mesh)
}

function mix(x: number, z: number, seed = 0) {
  const sample = Math.sin(x * 118.31 + z * 62.39 + seed * 39.53) * 43815.143
  return sample - Math.floor(sample)
}

const terrain = {
  lantern: ['#635750', '#9d7a5e', '#edc98b', '#55895b', '#8ab85d'],
  coral: ['#7c5357', '#ac6c6c', '#ebae89', '#9b697f', '#d9929b'],
  bamboo: ['#425d47', '#687752', '#e3d49a', '#417b49', '#7eaf58'],
  embers: ['#3f343d', '#52505a', '#bc886e', '#62515b', '#8b6b68'],
  frost: ['#4f828e', '#80b3c1', '#d8eef0', '#a2cdd8', '#edf7eb'],
  ruins: ['#4d465f', '#766781', '#d3b3a1', '#655b80', '#9183a8'],
  palms: ['#4b5c4f', '#9c8061', '#f7d98d', '#659e55', '#a6c961'],
}

function palm(cells: Box[], x: number, y: number, z: number, lean: number) {
  for (let i = 0; i < 6; i++) {
    cells.push([x + lean * i * .17, y + .4 + i * .55, z, .53, .68, .54, timber[3 + i % 2]])
  }
  x += lean * .85
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    for (let j = 0; j < 4; j++) {
      const r = .34 + j * .46
      cells.push([x + Math.cos(a) * r, y + 3.68 - (j - 1) ** 2 * .11, z + Math.sin(a) * r, .69, .33, .66,
        ['#809f43', '#69ad50', '#459153', '#2e6e4e'][j]])
    }
  }
  cells.push([x, y + 3.62, z, .9, .7, .85, '#83b753'])
}

export function voyageIslandMesh(island: VoyageIsland) {
  const group = new Group(), cells: Box[] = []
  group.position.set(island.x, 0, island.z)
  const step = .76, rows = Math.ceil(island.radius / step)
  const palette = terrain[island.id]
  const surface = (x: number, z: number) => {
    const radius = island.radius - .3 + (mix(Math.round(x / step), Math.round(z / step)) - .5) * .65
    return Math.round((Math.sqrt(Math.max(0, radius ** 2 - x ** 2 - z ** 2)) * .78 - 1.8) / step) * step
  }
  for (let iz = -rows; iz <= rows; iz++) for (let ix = -rows; ix <= rows; ix++) {
    const x = ix * step, z = iz * step
    if (Math.hypot(x, z) > island.radius - .18 + (mix(ix, iz) - .5) * 1.1) continue
    const y = surface(x, z)
    const shade = mix(ix, iz, 9)
    const soil = y > 1.65 ? palette[shade > .3 ? 4 : 3] : palette[y > .3 ? 2 : 1]
    const bottom = Math.min(y - step, Math.max(-1.65, y - 2.6))
    const side = y > 1 ? palette[shade > .37 ? 1 : 0] : palette[2]
    cells.push([x, y - step * .36, z, step + .012, step * .74, step + .012, soil])
    cells.push([x, (y - step * .72 + bottom) / 2, z, step + .008, y - step * .72 - bottom, step + .008, side])
    if (y > 1.9 && shade > .85) {
      cells.push([x + .18, y + .08, z - .09, .19, .17, .27, palette[2]])
    }
  }

  switch (island.id) {
    case 'lantern': {
      palm(cells, 4.6, surface(4.6, .8), .8, 1)
      palm(cells, -4, surface(-4, 1.8), 1.8, -1)
      const y = surface(0, 0)
      cells.push([0, y + .27, 0, 3.3, .54, 3.05, '#be9c73'])
      for (let i = 0; i < 6; i++) cells.push([0, y + .78 + i * .55, 0, 2.35 - i * .095, .55, 2.12 - i * .08, i === 1 || i === 4 ? '#c65842' : '#f7e9c8'])
      cells.push([0, y + 4.13, 0, 2.38, .31, 2.19, '#703d37'],
        [0, y + 4.51, 0, 1.55, .65, 1.45, '#ffd97f'],
        [0, y + 4.94, 0, 2.38, .36, 2.19, '#ab4940'],
        [0, y + 5.26, 0, 1.58, .32, 1.47, '#ce6347'],
        [0, y + 5.62, 0, .55, .45, .55, '#e98253'],
        [0, y + 1.11, 1.08, .62, .95, .16, '#523e38'])
      for (const x of [-.72, .72]) for (const z of [-.64, .64]) cells.push([x, y + 4.55, z, .14, .74, .14, '#683c34'])
      break
    }
    case 'coral': {
      const colors = ['#e56f88', '#edaa66', '#ea9da8', '#9e78b0']
      for (let i = 0; i < 29; i++) {
        const a = i * 2.39996, r = .75 + mix(i, 8) * 5.9
        const x = Math.cos(a) * r, z = Math.sin(a) * r, y = surface(x, z)
        const h = .8 + mix(i, 2) * 2.4, tone = colors[i % colors.length]
        cells.push([x, y + h * .5, z, .44, h, .48, tone])
        for (const sign of [-1, 1]) {
          cells.push([x + sign * .4, y + h * .46, z, .6, .34, .38, tone],
            [x + sign * .66, y + h * .63, z, .34, h * .5, .38, tone])
        }
      }
      break
    }
    case 'bamboo':
      for (let i = 0; i < 38; i++) {
        const a = i * 2.39996, r = 1.2 + mix(i, 9) * 6.2
        const x = Math.cos(a) * r, z = Math.sin(a) * r, y = surface(x, z)
        const stems = 4 + Math.floor(mix(i, 1) * 4)
        const color = i % 4 === 2 ? '#aabd5a' : '#6a9b4f'
        for (let j = 0; j < stems; j++) cells.push([x, y + .36 + j * .67, z, .30, .69, .31, color],
          [x, y + .63 + j * .67, z, .36, .10, .36, '#517242'])
        const tip = y + stems * .67
        cells.push([x + .32, tip - .68, z, .81, .22, .34, '#3c8b55'],
          [x - .34, tip - .31, z, .81, .22, .46, '#5ca653'], [x + .36, tip, z + .12, .95, .24, .40, '#8eb659'])
      }
      break
    case 'embers': {
      const y = surface(0, 0)
      for (let layer = 0; layer < 6; layer++) {
        const width = 8 - layer * 1.08
        const tone = ['#55434d', '#674851', '#785051', '#6d4850', '#8d5150', '#aa6053'][layer]
        cells.push([0, y - .3 + layer * .7, 0, width, .72, width * .88, tone])
      }
      cells.push([0, y + 3.6, 0, 1.98, .28, 1.78, '#f68c48'],
        [-.44, y + 3.8, .15, .52, .18, .69, '#ffe17d'],
        [1, y + 2.95, .94, .46, .75, .44, '#f48c49'],
        [1.2, y + 2.25, 1.52, .62, .73, .45, '#e36a46'],
        [1.62, y + 1.57, 2.09, .48, .75, .54, '#e57449'],
        [1.75, y + .83, 2.52, .86, .76, .52, '#d85b47'])
      break
    }
    case 'frost':
      for (let i = 0; i < 14; i++) {
        const a = i * 2.39996, r = 1 + mix(i, 7) * 6
        const x = Math.cos(a) * r, z = Math.sin(a) * r, y = surface(x, z)
        const size = 2 + Math.floor(mix(i, 1) * 5)
        for (let j = 0; j < size; j++) {
          const w = .63 + (size - j) * .22
          cells.push([x + j * .13, y + j * .77, z, w, .79, w * .8, j % 3 === 0 ? '#8cc7ce' : '#a6e6e5'])
          cells.push([x + j * .13 + w * .37, y + j * .77, z + w * .34, .24, .78, .24, '#e3f8ed'])
        }
      }
      break
    case 'ruins': {
      const y = surface(0, .4), stone = ['#756a81', '#95859b', '#b6a0b4']
      for (const sign of [-1, 1]) for (let i = 0; i < 6; i++) {
        cells.push([sign * (2.29 - Math.max(0, i - 2) * .37), y + i * .74, .4, 1.38, .77, 1.63, stone[i % 3]])
      }
      cells.push([0, y + 4.06, .4, 2.49, .68, 1.63, '#c5aec2'],
        [0, y + 4.48, .4, 1.48, .28, 1.32, '#d3baca'],
        [0, y + 4.08, 1.25, .45, .44, .24, '#e8c78f'])
      for (let i = 0; i < 17; i++) {
        const a = i * 2.39996, r = 3 + mix(i, 7) * 4, x = Math.cos(a) * r, z = Math.sin(a) * r
        cells.push([x, surface(x, z) + .22, z, .72 + mix(i, 4), .55 + mix(i, 1), .72, stone[i % 3]])
      }
      break
    }
    case 'palms':
      for (let i = 0; i < 10; i++) {
        const a = i * 2.39996, r = 2.3 + mix(i, 8) * 3.9
        const x = Math.cos(a) * r, z = Math.sin(a) * r
        palm(cells, x, surface(x, z), z, i % 3 ? 1 : -1)
      }
      break
  }
  boxes(group, cells)

  const dock = new Group(), planks: Box[] = []
  dock.rotation.y = Math.atan2(-island.x, -island.z)
  for (let i = 0; i < 10; i++) {
    planks.push([0, .29, island.radius - .8 + i * .38, 2.15, .23, .36, timber[3 + i % 3]])
  }
  for (const x of [-.99, .99]) for (const z of [island.radius + .17, island.radius + 2.5]) {
    planks.push([x, .29, z, .27, 1.08, .27, timber[2]], [x, .82, z, .35, .14, .35, timber[5]])
  }
  planks.push([-.99, 1.35, island.radius + 2.5, .16, 1.2, .16, timber[1]],
    [-.54, 1.8, island.radius + 2.5, .95, .4, .16, island.color],
    [-.2, 1.56, island.radius + 2.5, .46, .23, .16, island.color])
  boxes(dock, planks)
  group.add(dock)
  return group
}

function sail(group: Group, cx: number, cy: number, cz: number, w: number, h: number) {
  const positions: number[] = [], colors: number[] = []
  const swatches = ['#e4ae73', '#f1d7a0', '#fff1cd', '#fff9e3', '#f8e4b1'].map(tone => new Color(tone))
  function vertex(u: number, v: number) {
    const spread = 1 - .27 * v + Math.sin(v * Math.PI) * .09
    return [cx + u * w * spread, cy + h * (v - .5) + .1 * w * u ** 2,
      cz - (1 - 3.25 * u ** 2) * Math.sin(v * Math.PI) * w * .33 + u * .23]
  }
  for (let row = 0; row < 7; row++) for (let column = 0; column < 12; column++) {
    const u = column / 12 - .5, v = row / 7
    positions.push(...vertex(u, v), ...vertex(u + 1 / 12, v), ...vertex(u, v + 1 / 7),
      ...vertex(u + 1 / 12, v), ...vertex(u + 1 / 12, v + 1 / 7), ...vertex(u, v + 1 / 7))
    const color = swatches[row === 0 || row === 6 || column === 0 || column === 11 ? 0 :
      column === 4 || column === 8 ? 1 : row < 2 || column < 3 ? 4 : column > 6 ? 2 : 3]
    for (let point = 0; point < 6; point++) colors.push(color.r, color.g, color.b)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  group.add(new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })))
}

export function voyageBoat() {
  const boat = new Group(), hull = new Group(), rig = new Group(), cells: Box[] = []
  for (let i = 0; i < 21; i++) {
    const z = (i - 10) * .34
    const breadth = i < 10 ? Math.sin((.16 + .84 * (i / 10)) * Math.PI / 2) : 1 - .24 * ((i - 10) / 10) ** 2
    const w = 3.65 * breadth, sheer = .34 * ((i - 10) / 10) ** 2 + (i > 16 ? .12 : 0)
    cells.push([0, -.19, z, w * .67, .54, .348, timber[0]],
      [0, .27 + sheer * .36, z, w * .88, .43, .348, timber[1]],
      [0, .66 + sheer, z, w, .42, .348, timber[2 + Number(i % 3 === 0)]],
      [0, .9 + sheer, z, w * 1.01, .12, .348, timber[4]],
      [0, .96 + sheer, z, w * .90, .1, .32, timber[3 + i % 2]])
    for (const sign of [-1, 1]) {
      cells.push([sign * w * .484, 1.26 + sheer, z, .24, .15, .354, timber[5]])
      if (i % 3 === 1) cells.push([sign * w * .484, 1.10 + sheer, z, .14, .31, .15, timber[2]])
      if (i > 4 && i < 20 && i % 4 === 2) cells.push([sign * w * .501, .66 + sheer, z, .11, .29, .34, '#342c31'])
    }
  }
  cells.push([0, 1.21, 3.45, 2.72, .49, .27, timber[2]], [0, 1.5, 3.48, 2.95, .15, .38, timber[5]],
    [0, 1.61, -3.42, .44, .42, .74, timber[3]], [0, 1.85, -4.01, .22, .20, 1.7, timber[4]],
    [0, 2.03, -4.72, .25, .21, .33, timber[5]])
  for (const x of [-.68, 0, .68]) cells.push([x, .86, 3.60, .32, .33, .15, '#492d28'], [x, .89, 3.69, .19, .19, .13, '#e6ae61'])
  boxes(hull, cells)
  const spars: Box[] = [
    [0, 3.86, -.57, .23, 5.77, .23, timber[2]], [-.11, 3.88, -.57, .08, 5.8, .14, timber[5]],
    [0, 5.88, -.61, 4.22, .13, .17, timber[1]], [0, 3.62, -.62, 4.75, .15, .16, timber[2]],
    [0, 2.0, 1.95, .16, 2.2, .16, timber[3]], [0, 3.2, 1.92, 2.56, .12, .13, timber[2]],
    [0, 6.24, -.57, .81, .25, .76, timber[3]], [0, 6.40, -.57, .91, .12, .85, timber[5]],
    [0, 7.06, -.57, .10, 1.34, .10, timber[2]],
  ]
  for (let i = 0; i < 7; i++) {
    const y = 7.36 + Math.sin(i * .76) * .1 - i * .037
    spars.push([.09 + i * .22, y, -.57 + i * .067, .25, .46 - i * .027, .12, i % 3 === 1 ? '#3b454b' : '#292f39'])
  }
  spars.push([.53, 7.35, -.39, .18, .17, .17, '#d6cba8'])
  boxes(rig, spars)
  sail(rig, 0, 4.65, -.65, 4.22, 2.35)
  sail(rig, .08, 2.5, 1.89, 2.28, 1.48)
  boat.add(hull, rig)
  return { boat, rig }
}

export function voyageCloud(x: number, y: number, z: number, width: number, seed: number) {
  const cloud = new Group(), cells: Box[] = []
  for (let i = 0; i < 7; i++) {
    const peak = Math.sin((i + .4) * Math.PI / 7)
    const h = (peak * .14 + mix(i, seed) * .10) * width
    cells.push([(i - 3) * width / 7, h * .43, 0, width * .16, h, width * .17, '#fff9de'],
      [(i - 3) * width / 7, -.085 * width, .07 * width, width * .16, .045 * width, width * .11, '#abd9da'])
  }
  boxes(cloud, cells)
  cloud.position.set(x, y, z)
  return cloud
}

export function voyageGull() {
  const gull = new Group()
  boxes(gull, [[0, 0, 0, .27, .22, .55, '#fff8e5'], [0, -.04, -.33, .14, .10, .2, '#e9a265']])
  const wings = [-1, 1].map(sign => {
    const wing = new Group()
    boxes(wing, [[sign * .36, .025, .045, .65, .14, .40, '#fffae7'],
      [sign * .78, .07, .20, .37, .13, .22, '#7b9ea9'],
      [sign * 1.02, .06, .29, .24, .12, .16, '#3d6b81']])
    gull.add(wing)
    return wing
  })
  return { gull, wings }
}
