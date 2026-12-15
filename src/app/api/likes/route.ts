import { cookies } from 'next/headers'

// The visitor heart count, kept in Upstash Redis over its REST API (no client library needed).
// Vercel's Upstash integration sets KV_REST_API_URL / KV_REST_API_TOKEN; plain Upstash sets the UPSTASH_ names.
const URL_ = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const TOKEN = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const KEY = 'island:likes'
const COOKIE = 'island-liked'

export const dynamic = 'force-dynamic'

async function redis(cmd: string): Promise<number> {
  const r = await fetch(`${URL_}/${cmd}/${KEY}`, { headers: { Authorization: `Bearer ${TOKEN}` }, cache: 'no-store' })
  if (!r.ok) throw new Error(`redis ${cmd}: ${r.status}`)
  const { result } = (await r.json()) as { result: string | number | null }
  return Math.max(0, Number(result ?? 0))
}

/** { count, liked }: count is null when no store is connected, so the button shows only the heart. */
export async function GET() {
  const liked = (await cookies()).has(COOKIE)
  if (!URL_ || !TOKEN) return Response.json({ count: null, liked })
  try {
    return Response.json({ count: await redis('get'), liked })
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
    const count = changed ? await redis(body.liked ? 'incr' : 'decr') : await redis('get')
    return Response.json({ count, liked: body.liked })
  } catch {
    return Response.json({ count: null, liked: body.liked }, { status: 502 })
  }
}
