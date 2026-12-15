import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITES } from '../core/sites.ts'
import { fakeCtx } from '../terrain/fakeCtx.ts'
import { buildFurniture } from './furniture.ts'
import { STRUCTURES } from './index.ts'
import type { Placed } from './kit.ts'

const ctx = fakeCtx()
const g = ctx.ground

function slope(x: number, z: number): number {
  const d = 0.6
  const dx = (g.heightAt(x + d, z) - g.heightAt(x - d, z)) / (2 * d)
  const dz = (g.heightAt(x, z + d) - g.heightAt(x, z - d)) / (2 * d)
  return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI
}

// Intentional composites: a thing and what it sits on, hangs over or is used with.
const TOGETHER: [RegExp, RegExp][] = [
  [/towel/, /sunbather|umbrella|sandal|flip|lounger|cooler/],
  [/umbrella/, /sunbather|towel|chair|table|diner|lounger|flip|sandal|cooler/],
  [/table|chair|diner/, /table|chair|diner|umbrella/],
  [/bucket/, /measuring|spade|kid|sandcastle/],
  [/kid|sandcastle/, /kid|sandcastle|bucket|spade|ball/],
  [/crate|sack/, /crate|sack|builder|bollard/],
  [/lectern|researcher/, /lectern|researcher/],
  [/builder|site crate|site lead/, /builder|site|crate|scaffold|ladder|mixer|barrow|bucket|stick|lamp|tank|skip|plank|pile|cone|tool/],
  [/bench/, /bench|couple|hiker|bin|telescope/],
  [/direction post|lamp/, /lamp|post|bench|bin|tap/],
  [/hiker|telescope|lookout/, /hiker|telescope|lookout|bench/],
  [/seller|booth/, /seller|booth/],
  [/vendor|customer|child/, /vendor|customer|child|bike|dog/],
  [/passenger|waiting/, /passenger|waiting|child|trolley|bench|canopy/],
  [/fisher|fishing/, /fisher|fishing|bucket|rod|coil/],
  [/swim|float/, /swim/],
  [/mooring/, /coil|crate|sack|rope/],
  [/photographer/, /equipment/],
]
// long runs, cloth and swim lines are checked as parts of their structure, not as footprints
const SKIP = /rail|flag|float line|fence|swim|gull|dinghy|rope|wire|crane|scaffold|stick/

function props(placed: Placed[]): Placed[] {
  return placed.filter((p) => p.kind === 'prop' && !SKIP.test(p.name) && p.r > 0 && p.r < 1.6)
}

function overlaps(list: Placed[]): string[] {
  const bad: string[] = []
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]
      const b = list[j]
      if (a.name.startsWith(b.name) || b.name.startsWith(a.name)) continue // a group and its body
      if (a.y0 > b.y1 - 0.05 || b.y0 > a.y1 - 0.05) continue // one is above the other (on a pier deck, a stack, a roof)
      const d = Math.hypot(a.cx - b.cx, a.cz - b.cz)
      if (d >= (a.r + b.r) * 0.8) continue
      if (TOGETHER.some(([p, q]) => (p.test(a.name) && q.test(b.name)) || (p.test(b.name) && q.test(a.name)))) continue
      bad.push(`${a.name} / ${b.name} (${d.toFixed(2)} m)`)
    }
  }
  return bad
}

for (const m of STRUCTURES) {
  test(`${m.id}: props do not overlap and sit on gentle, dry ground`, () => {
    const site = SITES[m.id]
    const h = m.build(ctx, site)
    const placed = h.root.userData.placed as Placed[]
    assert.deepEqual(overlaps(props(placed)), [])
    const c = Math.cos(site.yaw)
    const s = Math.sin(site.yaw)
    for (const p of props(placed)) {
      if (p.free || /swimmer|swim ring|ferry|deckhand/.test(p.name) || p.y0 > g.heightAt(site.x, site.z) + 1.2) continue
      const wx = site.x + p.x * c + p.z * s
      const wz = site.z - p.x * s + p.z * c
      assert.ok(slope(wx, wz) <= 20, `${p.name} on ${slope(wx, wz).toFixed(0)} degrees`)
      assert.ok(g.shoreDistance(wx, wz) >= 0.5, `${p.name} at the waterline (${g.shoreDistance(wx, wz).toFixed(1)} m)`)
    }
  })
}

test('furniture: gentle dry ground, no overlaps', () => {
  const f = buildFurniture(ctx)
  const placed = f.root.userData.placed as Placed[]
  assert.deepEqual(overlaps(props(placed)), [])
  for (const p of placed) {
    if (p.kind !== 'prop' || /lookout|hiker|telescope|rope rail/.test(p.name)) continue
    assert.ok(slope(p.x, p.z) <= 20, `${p.name} on ${slope(p.x, p.z).toFixed(0)} degrees`)
    assert.ok(g.shoreDistance(p.x, p.z) >= 0.5, `${p.name} at the waterline`)
  }
})
