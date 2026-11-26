export const species = {
  rabbit: { name: '토끼', tone: '#f0ded0' },
  frog: { name: '개구리', tone: '#a6c777' },
  bear: { name: '곰', tone: '#c79571' },
  cat: { name: '고양이', tone: '#b4a2c5' },
  dog: { name: '강아지', tone: '#d5aa78' },
}
export type Species = keyof typeof species
export const studioSpecies = Object.keys(species) as Species[]
export const eyeOptions = { dot: '콩눈', happy: '웃는 눈', oval: '동그란 눈', sleepy: '졸린 눈' }
export const mouthOptions = { smile: '미소', open: '활짝', tiny: '작은 입', w: '고양이 입' }
export const patternOptions = { plain: '없음', patch: '한쪽 얼룩', spots: '점박이', stripe: '줄무늬' }
export const accessoryOptions = { phone: '핸드폰', buds: '이어폰', headphones: '헤드폰', earring: '귀걸이', necklace: '목걸이' }
export const studioPalette = ['#f0ded0', '#a6c777', '#c79571', '#b4a2c5', '#d5aa78', '#e6a7a6', '#89b5bc', '#716c7d']
export const studioBuiltins = { lamp: '버섯 조명', plant: '작은 화분', stool: '노랑 의자' }
export type Accessory = keyof typeof accessoryOptions
export type StudioLook = {
  tone: string; eyes: keyof typeof eyeOptions; mouth: keyof typeof mouthOptions
  pattern: keyof typeof patternOptions; accessories: Accessory[]
}
export type StudioSpace = 'room' | 'garden' | 'ar'
export const roomSurfaces = {
  floor: { label: '바닥', x: 0, z: 0, w: 6.2, d: 4.55, height: 0 },
  desk: { label: '책상', x: -1.58, z: -1.36, w: 2.64, d: 1.28, height: 1.10 },
  shelf: { label: '아래 선반', x: 1.76, z: -1.99, w: 2.12, d: .69, height: 1.33 },
  upper: { label: '위 선반', x: 1.76, z: -1.99, w: 2.12, d: .69, height: 2.41 },
}
export type StudioSurface = keyof typeof roomSurfaces
export type StudioPoint = { x: number; z: number; surface?: StudioSurface }
export type StudioTransform = StudioPoint & { turn: number; size: number }
export type StudioObject = StudioTransform & { id: string; item: string }
export type StudioLayout = { pet: StudioTransform; objects: StudioObject[]; hidePet?: boolean }
export type StudioSprite = { width: number; height: number; pixels: string }
export type StudioProp = StudioSprite & { id: string; name: string }
export type StudioState = { animal: Species; looks: Record<Species, StudioLook>; props: StudioProp[]; layouts: Record<StudioSpace, StudioLayout> }
export const studioKey = 'pixel-studio.v1'
export const studioPropLimit = 24
export const studioObjectLimit = 32
export const studioSpaces = ['room', 'garden', 'ar'] as const
export const defaultTransform = (x: number, z: number): StudioTransform => ({ x, z, turn: 0, size: 1 })
export const studioClamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function studioSurfacePoint(surface: StudioSurface, x: number, z: number): StudioPoint {
  const area = roomSurfaces[surface]
  const inset = surface === 'floor' ? .24 : .12
  return {
    surface,
    x: studioClamp(x, area.x - area.w / 2 + inset, area.x + area.w / 2 - inset),
    z: studioClamp(z, area.z - area.d / 2 + inset, area.z + area.d / 2 - inset),
  }
}

function defaultLook(animal: Species): StudioLook {
  return { tone: species[animal].tone, eyes: animal === 'rabbit' ? 'happy' : 'dot',
    mouth: animal === 'cat' ? 'w' : 'smile', pattern: 'plain', accessories: animal === 'rabbit' ? ['headphones'] : [] }
}

const defaultPets: Record<StudioSpace, StudioTransform> = {
  room: { ...defaultTransform(-.45, .7), surface: 'floor' },
  garden: defaultTransform(-.75, .55),
  ar: { ...defaultTransform(-.34, -.34), size: .58 },
}

export function defaultStudioLayout(space: StudioSpace): StudioLayout {
  return { pet: { ...defaultPets[space] }, objects: [] }
}

function emptyState(): StudioState {
  return {
    animal: 'rabbit',
    looks: Object.fromEntries(studioSpecies.map(animal => [animal, defaultLook(animal)])) as Record<Species, StudioLook>,
    props: [],
    layouts: {
      room: defaultStudioLayout('room'),
      garden: defaultStudioLayout('garden'),
      ar: defaultStudioLayout('ar'),
    },
  }
}

function isOption<T extends string>(value: unknown, options: Record<T, unknown>): value is T {
  return typeof value === 'string' && Object.hasOwn(options, value)
}
const numeric = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === 'number' && Number.isFinite(value) ? studioClamp(value, min, max) : fallback

function readTransform(value: Partial<StudioTransform> | undefined, fallback: StudioTransform, space: StudioSpace): StudioTransform {
  const at = {
    x: numeric(value?.x, fallback.x, -4.1, 4.1),
    z: numeric(value?.z, fallback.z, -3.3, 3.3),
    turn: numeric(value?.turn, fallback.turn, -Math.PI * 4, Math.PI * 4),
    size: numeric(value?.size, fallback.size, .35, 2),
  }
  if (space !== 'room') return at
  if (value && isOption(value.surface, roomSurfaces)) return { ...at, ...studioSurfacePoint(value.surface, at.x, at.z) }
  if (Math.abs(at.x + 2.64) <= 1.32 && Math.abs(at.z + 2.38) <= .64) {
    return { ...at, ...studioSurfacePoint('desk', at.x + 1.06, at.z + 1.02) }
  }
  if (Math.abs(at.x) > 2.8 || Math.abs(at.z) > 2.03) {
    return { ...at, ...studioSurfacePoint('floor', at.x * .68, at.z * .62) }
  }
  return { ...at, ...studioSurfacePoint('floor', at.x, at.z) }
}

function isProp(prop: unknown): prop is StudioProp {
  const p = prop as StudioProp | undefined
  return !!p && typeof p.id === 'string' && /^shot-[\w-]{1,64}$/.test(p.id) && typeof p.name === 'string' &&
    Number.isInteger(p.width) && Number.isInteger(p.height) && p.width > 0 && p.height > 0 &&
    p.width <= 56 && p.height <= 56 && typeof p.pixels === 'string' &&
    p.pixels.length === Math.ceil(p.width * p.height * 4 / 3) * 4 && /^[A-Za-z\d+/]+={0,2}$/.test(p.pixels)
}

export function readStudioState(raw: string | null): StudioState {
  const state = emptyState()
  if (!raw) return state
  try {
    const saved = JSON.parse(raw) as Partial<StudioState> | null
    if (!saved || typeof saved !== 'object') return state
    if (isOption<Species>(saved.animal, species)) state.animal = saved.animal
    for (const animal of studioSpecies) {
      const look = saved.looks?.[animal], input = state.looks[animal]
      if (!look) continue
      if (typeof look.tone === 'string' && /^#[\da-f]{6}$/i.test(look.tone)) input.tone = look.tone
      if (isOption(look.eyes, eyeOptions)) input.eyes = look.eyes
      if (isOption(look.mouth, mouthOptions)) input.mouth = look.mouth
      if (isOption(look.pattern, patternOptions)) input.pattern = look.pattern
      if (Array.isArray(look.accessories)) input.accessories = [...new Set(look.accessories.filter(x => isOption(x, accessoryOptions)))]
    }
    if (Array.isArray(saved.props)) {
      const seen = new Set()
      for (const p of saved.props.slice(0, studioPropLimit)) {
        if (isProp(p) && !seen.has(p.id)) {
          try {
            if (atob(p.pixels).length !== p.width * p.height * 4) continue
          } catch { continue }
          state.props.push({ ...p, name: p.name.trim().slice(0, 24) || '찍은 소품' })
          seen.add(p.id)
        }
      }
    }
    const valid = new Set([...Object.keys(studioBuiltins), ...state.props.map(p => p.id)])
    for (const space of studioSpaces) {
      const layout = saved.layouts?.[space]
      if (!layout) continue
      state.layouts[space].pet = readTransform(layout.pet, state.layouts[space].pet, space)
      if (layout.hidePet === true) state.layouts[space].hidePet = true
      if (Array.isArray(layout.objects)) {
        const seen = new Set()
        for (const obj of layout.objects.slice(0, studioObjectLimit)) {
          if (!obj || typeof obj.id !== 'string' || obj.id === 'pet' || seen.has(obj.id) || !valid.has(obj.item)) continue
          state.layouts[space].objects.push({ id: obj.id, item: obj.item, ...readTransform(obj, defaultTransform(0, 0), space) })
          seen.add(obj.id)
        }
      }
    }
  } catch { /* A broken record should not prevent opening the studio. */ }
  return state
}

export function studioPixels(sprite: StudioSprite) {
  return Uint8ClampedArray.from(atob(sprite.pixels), byte => byte.charCodeAt(0))
}
