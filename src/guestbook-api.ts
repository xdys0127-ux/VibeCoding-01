export type Flower = {
  id: string
  name: string
  message: string
  flower: number
  x: number
  y: number
  created_at: string
}
export type Cursor = Pick<Flower, 'created_at' | 'id'>
export const meadowSize = 6

const project = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
export const guestbookReady = Boolean(project && key)
const fields = 'id,name,message,flower,x,y,created_at'

async function request(query: URLSearchParams, init: RequestInit = {}) {
  return fetch(`${project}/rest/v1/flower_guestbook?${query}`, {
    ...init,
    cache: 'no-store',
    headers: { apikey: key, ...init.headers },
    signal: AbortSignal.timeout(15000),
  })
}

export async function readMeadow(before: Cursor | null, inclusive = false): Promise<Flower[]> {
  const query = new URLSearchParams({ select: fields, order: 'created_at.desc,id.desc', limit: String(meadowSize + 1) })
  if (before) query.set('or', `(created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.${inclusive ? 'lte' : 'lt'}.${before.id}))`)
  const response = await request(query)
  if (!response.ok) throw new Error('read')
  return response.json()
}

export async function plantFlower(id: string, name: string, message: string): Promise<Flower> {
  const query = new URLSearchParams({ select: fields })
  let response = await request(query, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ id, name, message }),
  })
  // A lost response can leave an already-planted flower. Recover that same row on retry.
  if (response.status === 409) {
    query.set('id', `eq.${id}`)
    response = await request(query)
  }
  if (!response.ok) throw new Error('write')
  const [row] = await response.json() as Flower[]
  if (!row || row.id !== id || row.name !== name || row.message !== message) throw new Error('write')
  return row
}
