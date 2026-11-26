import { pick } from './forest-planet-world'
import type { Animal, Feature } from './forest-planet-world'

export const accessories = ['안경', '헤드셋', '목걸이', '귀걸이', '목도리'] as const
export type Accessory = (typeof accessories)[number]
export const tops = ['티셔츠', '줄무늬 니트', '단추 셔츠', '후드티'] as const
export const swatches: Record<string, string> = {
  세이지: '#77a38c',
  라일락: '#a298c4',
  살구: '#db986e',
  딸기: '#d88c9e',
  바다: '#779fbe',
  밤색: '#976e61',
}
export type Look = { top: (typeof tops)[number]; shirt: string; accessories: Accessory[] }
export type Appearance = { animal: Animal; feature: Feature; look: Look }
const signature: Record<Animal, Accessory> = {
  양: '목도리',
  강아지: '헤드셋',
  고양이: '귀걸이',
  토끼: '목걸이',
  너구리: '안경',
  햄스터: '목도리',
}
export function naturalLook(animal: Animal): Look {
  return { top: pick(tops), shirt: pick(Object.values(swatches)), accessories: [signature[animal]] }
}
