import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITES, SHELLS, PATH, STREAM, FERRY_ROUTE, SEA_STACKS, MOUNTAIN, SUMMIT2, PIER, SPACING_GAP, COVE } from './sites.ts'
import { createStubGround, coastRadius, COAST_CENTER } from './ground-stub.ts'

const ground = createStubGround()
const ids = Object.keys(SITES) as (keyof typeof SITES)[]

test('stall stands at (8, 0)', () => {
  assert.deepEqual([SITES.stall.x, SITES.stall.z], [8, 0])
})

test('zone radii', () => {
  assert.deepEqual(
    Object.fromEntries(ids.map((i) => [i, SITES[i].footprint])),
    { ferry: 10, lifeguard: 9, stall: 9, weather: 9, firstaid: 7 },
  )
})

test('spacing: centre distance >= rA + rB + 4', () => {
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const a = SITES[ids[i]]
      const b = SITES[ids[j]]
      const d = Math.hypot(a.x - b.x, a.z - b.z)
      assert.ok(d >= a.footprint + b.footprint + SPACING_GAP, `${ids[i]}-${ids[j]} ${d.toFixed(1)}`)
    }
})

test('every site sits in its shoreline band on the stub ground', () => {
  const band: Record<string, [number, number]> = {
    ferry: [0.5, 6], // pier root on the cove shore
    lifeguard: [3, 8],
    weather: [3, 8],
    stall: [10, Infinity],
    firstaid: [10, Infinity],
  }
  for (const id of ids) {
    const d = ground.shoreDistance(SITES[id].x, SITES[id].z)
    assert.ok(d >= band[id][0] && d <= band[id][1], `${id} d=${d.toFixed(2)}`)
  }
})

test('13 shells on the sand band, >= 6 m apart, >= 3 m outside every zone, outside the cove sector', () => {
  assert.equal(SHELLS.length, 13)
  assert.equal(new Set(SHELLS.map((s) => s.id)).size, 13)
  let lastTheta = -Infinity
  SHELLS.forEach((s, i) => {
    const d = ground.shoreDistance(s.x, s.z)
    assert.ok(d >= 1.8 && d <= 3.5, `${s.id} d=${d.toFixed(2)}`)
    const theta = (Math.atan2(s.z - COAST_CENTER.z, s.x - COAST_CENTER.x) * 180) / Math.PI
    assert.ok(theta >= -150 && theta <= 170, `${s.id} theta=${theta.toFixed(1)}`)
    assert.ok(Math.abs(theta - COVE.thetaDeg) >= COVE.halfWidthDeg, `${s.id} in cove`)
    assert.ok(theta > lastTheta, `${s.id} out of coast order`)
    lastTheta = theta
    for (const id of ids) {
      const z = SITES[id]
      assert.ok(Math.hypot(s.x - z.x, s.z - z.z) >= z.footprint + 3, `${s.id} near ${id}`)
    }
    for (let j = i + 1; j < SHELLS.length; j++)
      assert.ok(Math.hypot(s.x - SHELLS[j].x, s.z - SHELLS[j].z) >= 6, `${s.id}-${SHELLS[j].id}`)
  })
  assert.ok(coastRadius(0) > 0)
})

function cross(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): boolean {
  const o = (p: readonly number[], q: readonly number[], r: readonly number[]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}

test('no PATH segment crosses the STREAM', () => {
  for (const line of PATH)
    for (let i = 0; i + 1 < line.length; i++)
      for (let j = 0; j + 1 < STREAM.length; j++)
        assert.ok(!cross(line[i], line[i + 1], STREAM[j], STREAM[j + 1]), `path ${i} x stream ${j}`)
})

test('everything is inside |x|, |z| <= 56', () => {
  const pts: (readonly number[])[] = [
    ...ids.map((i) => [SITES[i].x, SITES[i].z]),
    ...SHELLS.map((s) => [s.x, s.z]),
    ...PATH.flat(),
    ...STREAM,
    ...FERRY_ROUTE,
    ...SEA_STACKS,
    [MOUNTAIN.x, MOUNTAIN.z],
    [SUMMIT2.x, SUMMIT2.z],
    PIER.root,
    PIER.head,
  ]
  for (const p of pts) assert.ok(Math.abs(p[0]) <= 56 && Math.abs(p[1]) <= 56, `(${p})`)
})

test('ferry route starts and ends at the same berth', () => {
  assert.deepEqual(FERRY_ROUTE[0], FERRY_ROUTE[FERRY_ROUTE.length - 1])
})
