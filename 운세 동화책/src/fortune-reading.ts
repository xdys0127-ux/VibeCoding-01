import { signs } from './fortune-story'
import type { FortuneReading, StorySign } from './fortune-story'

export const monthlyEndpoint = 'https://freehoroscopeapi.com/api/v1/get-horoscope/monthly'
export const seoulDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' })
export const currentMonth = () => seoulDate.format(new Date()).slice(0, 7)

export function sourceURL(sign: StorySign) {
  return monthlyEndpoint + '?sign=' + sign[0]
}

export async function fetchMonthly(sign: StorySign, signal: AbortSignal): Promise<FortuneReading> {
  const response = await fetch(sourceURL(sign), {
    cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  })
  if (!response.ok) throw new Error('Reading unavailable')
  const { data } = await response.json()
  if (typeof data?.sign !== 'string' || data.sign.toLowerCase() !== sign[0] ||
      data.period !== 'monthly' || data.date !== currentMonth() ||
      typeof data.horoscope !== 'string' || !data.horoscope.trim()) throw new Error('Unexpected reading')
  return data
}

// The provider's Explorer can copy either its request URL or its JSON response.
// Only extract the sign; always retrieve the canonical reading directly.
export function signFromSource(value: string) {
  let sign: unknown
  try {
    if (value.trimStart().startsWith('{')) {
      const { data } = JSON.parse(value)
      if (data?.period === 'monthly' && data.date === currentMonth() && typeof data.horoscope === 'string') sign = data.sign
    } else {
      const url = new URL(value.trim(), monthlyEndpoint)
      if (url.origin + url.pathname === monthlyEndpoint) sign = url.searchParams.get('sign')
    }
  } catch { return undefined }
  return typeof sign === 'string' ? signs.find(item => item[0] === sign.toLowerCase()) : undefined
}
