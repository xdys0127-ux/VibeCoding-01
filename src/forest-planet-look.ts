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
export const eyeStyles = ['콩눈', '졸린 눈', '큰 눈', '올라간 눈'] as const
export const noseStyles = ['단추코', '세모코', '넓적코'] as const
export const mouthStyles = ['동물 입', '동그란 입', '웃는 입'] as const
export type EyeStyle = (typeof eyeStyles)[number]
const eyesBySpecies: Record<Animal, EyeStyle[]> = {
  양: ['졸린 눈', '콩눈'],
  강아지: ['큰 눈', '콩눈'],
  고양이: ['올라간 눈', '졸린 눈'],
  토끼: ['큰 눈', '올라간 눈'],
  너구리: ['졸린 눈', '올라간 눈'],
  햄스터: ['콩눈', '큰 눈'],
  돌고래: ['큰 눈', '올라간 눈'],
  물고기: ['큰 눈', '콩눈'],
  수달: ['콩눈', '졸린 눈'],
  상어: ['올라간 눈', '콩눈'],
}
export type Look = {
  nose: (typeof noseStyles)[number]
  mouth: (typeof mouthStyles)[number]
  eyes: EyeStyle
  top: (typeof tops)[number]
  shirt: string
  accessories: Accessory[]
}
export type Appearance = { animal: Animal; feature: Feature; look: Look }
const signature: Record<Animal, Accessory> = {
  돌고래: '목걸이',
  물고기: '귀걸이',
  수달: '목도리',
  상어: '헤드셋',
  양: '목도리',
  강아지: '헤드셋',
  고양이: '귀걸이',
  토끼: '목걸이',
  너구리: '안경',
  햄스터: '목도리',
}
export function naturalLook(animal: Animal): Look {
  return {
    nose: pick(noseStyles),
    mouth: pick(['동물 입', '동물 입', '동그란 입', '웃는 입'] as const),
    eyes: pick(eyesBySpecies[animal]),
    top: pick(tops),
    shirt: pick(Object.values(swatches)),
    accessories: [signature[animal]],
  }
}
