import { cookies } from 'next/headers'

// The visitor heart count, kept in Upstash Redis over its REST API (no client library needed).
// Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN; plain Upstash sets the UPSTASH_ names.
const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const KEY = 'island:likes'
const COOKIE = 'island-liked'

export const dynamic = 'force-dynamic'

async function redis(...args: (string | number)[]): Promise<number> {
  const r = await fetch(`${URL_}/${[args[0], KEY, ...args.slice(1)].join('/')}`, { headers: { Authorization: `Bearer ${TOKEN}` }, cache: 'no-store' })
  if (!r.ok) throw new Error(`redis ${args[0]}: ${r.status}`)
  const { result } = (await r.json()) as { result: string | number | null }
  return Number(result ?? 0)
}

/** Counts a heart given (+1) or taken back (-1), never letting the total sink below what that step allows. */
async function step(up: boolean): Promise<number> {
  const n = await redis(up ? 'incr' : 'decr')
  // a browser that liked before the store existed can take back a heart that was never counted; heal instead of going negative
  const floor = up ? 1 : 0
  if (n >= floor) return n
  await redis('set', floor)
  return floor
}

/** { count, liked }: count is null when no store is connected, so the button shows only the heart. */
export async function GET() {
  const liked = (await cookies()).has(COOKIE)
  if (!URL_ || !TOKEN) return Response.json({ count: null, liked })
  try {
    return Response.json({ count: Math.max(0, await redis('get')), liked })
  } catch {
    return Response.json({ count: null, liked })
  }
}

/** Body { liked: boolean }. One heart per browser: the cookie stops repeat increments. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { liked?: unknown } | null
  if (typeof body?.liked !== 'boolean') return Response.json({ error: 'liked must be true or false' }, { status: 400 })
  const jar = await cookies()
  const had = jar.has(COOKIE)
  if (body.liked) jar.set(COOKIE, '1', { httpOnly: true, sameSite: 'lax', secure: true, maxAge: 60 * 60 * 24 * 365, path: '/' })
  else jar.delete(COOKIE)
  if (!URL_ || !TOKEN) return Response.json({ count: null, liked: body.liked })
  try {
    const changed = body.liked !== had
    const count = changed ? await step(body.liked) : Math.max(0, await redis('get'))
    return Response.json({ count, liked: body.liked })
  } catch {
    return Response.json({ count: null, liked: body.liked }, { status: 502 })
  }
}
