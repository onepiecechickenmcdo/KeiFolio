import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { FERRY_ROUTE, PIER, SITES } from '../core/sites.ts'
import { ferryAt } from '../core/timetable.ts'
import { fakeCtx } from './fakeCtx.ts'
import { buildEnvironment } from './index.ts'
import { PEAK } from './heightfield.ts'
import { zoneClearance } from './scatter.ts'

const env = buildEnvironment(fakeCtx())
const T: Record<string, number> = {
  palms: 34, palmettos: 16, bushes: 70, hardyTrees: 10, tufts: 450, duneGrass: 120, flowers: 140, hedgeRuns: 4,
  pebbles: 200, stones: 80, boulders: 40, outcropRocks: 24, outcropClusters: 6, seaStacks: 5, stackArches: 1,
  stackCaps: 2, stackNests: 1, tidePools: 3, crabs: 1, driftwood: 5, cairns: 5, cave: 1, flyingGulls: 7,
  walkers: 12, beachPeople: 8, swimmers: 2, jettyFishers: 1, goats: 3, sailboats: 1, bangkas: 1, bangkaFishers: 2,
  kayaks: 2, laneBuoys: 4, mooringBuoys: 1, sprayPuffs: 6,
}

test('counts are at least 0.85 x target', () => {
  for (const [k, v] of Object.entries(T)) assert.ok(env.counts[k] >= Math.ceil(0.85 * v), `${k}: ${env.counts[k]} < 0.85 x ${v}`)
  assert.ok(env.counts.tidePoolDots >= 6)
})

test('no vegetation, rock or beach person inside a site zone; walkers keep 3 m off every zone', () => {
  const p = env.plan
  const all = [
    ...p.palms, ...p.palmettos, ...p.bushes, ...p.trees, ...p.tufts, ...p.dune, ...p.flowers, ...p.pebbles,
    ...p.stones, ...p.boulders, ...p.outcrops.flat(), ...p.cairns, ...p.edging,
  ]
  for (const it of all) assert.ok(zoneClearance(it.x, it.z) > 0, `item at ${it.x.toFixed(1)}, ${it.z.toFixed(1)} in a zone`)
  for (const h of p.hedges) assert.ok(zoneClearance(h.x, h.z) > 0)
  for (const b of p.beachPeople) assert.ok(zoneClearance(b.x, b.z) > 0, b.kind)
  for (const w of p.walkers) for (const q of w.pts) assert.ok(zoneClearance(q[0], q[1]) >= 3, `walker ${q}`)
  for (const id of Object.keys(SITES)) assert.ok(id)
})

test('summit clearing: nothing within 1.5 m of the peak, and the top is flat', () => {
  const p = env.plan
  const near = (x: number, z: number) => Math.hypot(x - PEAK.x, z - PEAK.z) < 1.5
  const pts: { x: number; z: number }[] = [
    ...p.palms, ...p.palmettos, ...p.bushes, ...p.trees, ...p.tufts, ...p.dune, ...p.flowers, ...p.pebbles,
    ...p.stones, ...p.boulders, ...p.outcrops.flat(), ...p.cairns, ...p.edging, ...p.hedges, ...p.goats,
    ...p.walkers.flatMap((w) => w.pts.map((q) => ({ x: q[0], z: q[1] }))),
  ]
  for (const q of pts) assert.ok(!near(q.x, q.z), `item at ${q.x.toFixed(1)}, ${q.z.toFixed(1)} on the summit`)
  const g = fakeCtx().ground
  for (let a = 0; a < 8; a++) assert.ok(Math.abs(g.heightAt(PEAK.x + Math.cos(a) * 1.5, PEAK.z + Math.sin(a) * 1.5) - PEAK.y) < 0.05)
})

test('walkers and beach people stand on slopes under 20 degrees and on dry land (swimmers and the jetty fisher excepted)', () => {
  const g = fakeCtx().ground
  const grad = (x: number, z: number) => Math.hypot(g.heightAt(x + 0.5, z) - g.heightAt(x - 0.5, z), g.heightAt(x, z + 0.5) - g.heightAt(x, z - 0.5))
  const T20 = Math.tan((20 * Math.PI) / 180)
  const check = (x: number, z: number, what: string) => {
    assert.ok(g.shoreDistance(x, z) > 0, `${what} in water at ${x.toFixed(1)}, ${z.toFixed(1)}`)
    assert.ok(grad(x, z) < T20, `${what} on a slope of ${grad(x, z).toFixed(2)} at ${x.toFixed(1)}, ${z.toFixed(1)}`)
  }
  for (const w of env.plan.walkers) for (const q of w.pts) check(q[0], q[1], 'walker')
  for (const b of env.plan.beachPeople) if (b.kind !== 'swimmer' && b.kind !== 'fisher') check(b.x, b.z, b.kind)
  for (const b of env.plan.beachPeople) if (b.kind === 'swimmer') assert.ok(g.shoreDistance(b.x, b.z) < 0, 'swimmer on land')
})

const segD = (px: number, pz: number, a: readonly number[], b: readonly number[]) => {
  const dx = b[0] - a[0]
  const dz = b[1] - a[1]
  const u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(px - (a[0] + dx * u), pz - (a[1] + dz * u))
}
const polyD = (px: number, pz: number, pts: readonly (readonly number[])[]) => {
  let m = Infinity
  for (let i = 0; i + 1 < pts.length; i++) m = Math.min(m, segD(px, pz, pts[i], pts[i + 1]))
  return m
}

test('boats: 4 m hull to hull, clear of the ferry route, pier, swim lane, rocks and stacks, over a full 120 s cycle', () => {
  const boats: { g: THREE.Object3D; r: number }[] = []
  env.root.traverse((o) => {
    if (o.name.startsWith('boat:')) boats.push({ g: o, r: o.name === 'boat:bangka' ? 2.9 : o.name === 'boat:sailboat' ? 2 : 1.8 })
  })
  assert.equal(boats.length, 4)
  const lane = env.plan.buoys.filter((b) => b.kind !== 'mooring')
  assert.equal(lane.length, 4)
  const lanePoly = [lane[0], lane[1], lane[3], lane[2]].map((b) => [b.x, b.z] as const) // can in, can out, cone out, cone in
  const ring = [...lanePoly, lanePoly[0]]
  const ground = fakeCtx().ground
  const moor = env.plan.buoys.find((b) => b.kind === 'mooring')!
  // the ferry travels along FERRY_ROUTE (and sits at the pier head), so the whole polyline stands for ferryAt(t) at every t
  let minHull = Infinity
  for (let t = 0; t < 240; t += 0.5) {
    env.update(t, 0.016)
    assert.ok(['docked', 'leaving', 'out', 'returning'].includes(ferryAt(t).phase))
    for (let i = 0; i < boats.length; i++) {
      const { g, r } = boats[i]
      const x = g.position.x
      const z = g.position.z
      assert.ok(ground.shoreDistance(x, z) < -(r + 1), `${g.name} too near the shore at t=${t}`)
      assert.ok(polyD(x, z, FERRY_ROUTE) > 6 + r, `${g.name} in the ferry corridor at t=${t}`)
      assert.ok(segD(x, z, PIER.root, PIER.head) > 6 + r, `${g.name} near the pier at t=${t}`)
      assert.ok(polyD(x, z, ring) > r + 2, `${g.name} in the swim lane at t=${t}`)
      for (const s of env.plan.stacks) assert.ok(Math.hypot(x - s.x, z - s.z) > r + 5.5, `${g.name} near a stack at t=${t}`)
      for (const cl of env.plan.outcrops) for (const k of cl) assert.ok(Math.hypot(x - k.x, z - k.z) > r + k.s + 1, `${g.name} on an outcrop at t=${t}`)
      assert.ok(Math.hypot(x - moor.x, z - moor.z) > 1.5 || g.name === 'boat:bangka')
      for (let j = i + 1; j < boats.length; j++) minHull = Math.min(minHull, boats[i].g.position.distanceTo(boats[j].g.position) - r - boats[j].r)
    }
  }
  assert.ok(minHull >= 4, `boats come within ${minHull.toFixed(2)} m hull to hull`)
  const f = env.plan.beachPeople.find((b) => b.kind === 'fisher')!
  const tip = env.plan.stones.find((s) => s.v === 104)!
  assert.ok(Math.hypot(f.x - tip.x, f.z - tip.z) < 0.05 && Math.abs(f.y - 0.9) < 1e-9)
})

test('draw calls <= 30, triangles <= 100k, every tick runs', () => {
  assert.ok(env.stats.drawCalls <= 30, `${env.stats.drawCalls}`)
  assert.ok(env.stats.triangles <= 100000, `${env.stats.triangles}`)
  env.update(1200, 0.016)
  env.update(1203.7, 0.016)
  let meshes = 0
  env.root.traverse((o) => (o as THREE.Mesh).isMesh && meshes++)
  assert.equal(meshes, env.stats.drawCalls)
  console.log(`# environment: ${env.stats.drawCalls} draw calls, ${env.stats.triangles} triangles, build ${env.stats.buildMs.toFixed(0)} ms (cold, Node)`)
})
