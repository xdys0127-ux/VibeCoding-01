export const typingWords = [
  'cloud', 'dream', 'star', 'moon', 'hello', 'happy', 'river', 'forest',
  'apple', 'puppy', 'music', 'sunny', 'ocean', 'green', 'light', 'flower',
  'smile', 'dance', 'paper', 'spring', 'magic', 'cocoa', 'pixel', 'heart',
  '강아지', '나무', '바다', '별빛', '구름', '달빛', '봄날', '여름',
  '가을', '겨울', '마음', '사랑', '산책', '행복', '우주', '노을',
  '초록', '음악', '고양이', '사과', '바람', '하늘', '포도', '미소',
] as const

export type TypingMode = 'mixed' | 'english' | 'korean' | 'sentence' | 'free'

export const koreanSentences = [
  '오늘도 나만의 속도로 걸어요.',
  '강아지가 초록 들판을 달려요.',
  '작은 구름이 하늘을 떠다녀요.',
  '따뜻한 차를 마시며 쉬어 가요.',
  '반짝이는 별에게 소원을 빌어요.',
  '새로운 하루가 천천히 시작돼요.',
  '산책길에서 예쁜 꽃을 만났어요.',
  '좋아하는 음악을 함께 들어요.',
  '시원한 바람이 마음을 간질여요.',
  '작은 행복을 하나씩 모아 봐요.',
  '비가 그치면 무지개가 떠올라요.',
  '괜찮아요. 잠깐 쉬어 가도 돼요.',
] as const

export function getTypingPrompts(mode: TypingMode): readonly string[] {
  if (mode === 'free') return []
  if (mode === 'sentence') return koreanSentences
  if (mode === 'english') return typingWords.filter(word => /^[a-z]+$/.test(word))
  if (mode === 'korean') return typingWords.filter(word => /^[가-힣]+$/.test(word))
  return typingWords
}

/** The inserted range also handles selection replacement, deletion and paste. */
export function getTypingEdit(previous: string, next: string) {
  const before = Array.from(previous), after = Array.from(next)
  let start = 0, end = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start++
  while (end < before.length - start && end < after.length - start && before[before.length - end - 1] === after[after.length - end - 1]) end++
  return after.slice(start, after.length - end).join('')
}

const initials = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ']
const vowels = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const finals = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
const compounds: Record<string, string> = {
  'ㅘ':'ㅗㅏ', 'ㅙ':'ㅗㅐ', 'ㅚ':'ㅗㅣ', 'ㅝ':'ㅜㅓ', 'ㅞ':'ㅜㅔ', 'ㅟ':'ㅜㅣ', 'ㅢ':'ㅡㅣ',
  'ㄳ':'ㄱㅅ', 'ㄵ':'ㄴㅈ', 'ㄶ':'ㄴㅎ', 'ㄺ':'ㄹㄱ', 'ㄻ':'ㄹㅁ', 'ㄼ':'ㄹㅂ',
  'ㄽ':'ㄹㅅ', 'ㄾ':'ㄹㅌ', 'ㄿ':'ㄹㅍ', 'ㅀ':'ㄹㅎ', 'ㅄ':'ㅂㅅ',
}
const englishKeys: Record<string, string> = Object.fromEntries([
  ...[...'ㅂㅃㅈㅉㄷㄸㄱㄲㅅㅆㅛㅕㅑㅐㅒㅔㅖㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ']
    .map((jamo, index) => [jamo, [...'qQwWeErRtTyuioOpPasdfghjklzxcvbnm'][index]!]),
])

/** Read the same physical keys even when a Korean IME is active for an English word. */
export function getEnglishKeys(text: string): string {
  return getTypingUnits(text).map(unit => englishKeys[unit] ?? unit).join('').toLowerCase()
}

/** Compare Hangul by its composing units: 받 is a valid intermediate of 바다. */
export function getTypingUnits(text: string): string[] {
  const units: string[] = []
  const add = (jamo: string) => units.push(...(compounds[jamo] ?? jamo))
  for (const char of text.normalize('NFC').toLowerCase()) {
    const code = char.charCodeAt(0)
    if (code >= 0xac00 && code <= 0xd7a3) {
      const syllable = code - 0xac00
      add(initials[Math.floor(syllable / 588)]!)
      add(vowels[Math.floor(syllable / 28) % 21]!)
      add(finals[syllable % 28]!)
    } else if (code >= 0x1100 && code <= 0x1112) add(initials[code - 0x1100]!)
    else if (code >= 0x1161 && code <= 0x1175) add(vowels[code - 0x1161]!)
    else if (code >= 0x11a8 && code <= 0x11c2) add(finals[code - 0x11a7]!)
    else add(char)
  }
  return units
}
