import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITES, SHELLS, COVE } from '../core/sites.ts'
import { COAST_CENTER } from '../core/ground-stub.ts'
import { createGround } from './heightfield.ts'

const ground = createGround()
const ids = Object.keys(SITES) as (keyof typeof SITES)[]

test('every site sits in its shoreline band on the real ground', () => {
  const band: Record<string, [number, number]> = { ferry: [0.5, 6], lifeguard: [3, 8], weather: [3, 8], stall: [10, Infinity], firstaid: [10, Infinity] }
  for (const id of ids) {
    const d = ground.shoreDistance(SITES[id].x, SITES[id].z)
    assert.ok(d >= band[id][0] && d <= band[id][1], `${id} d=${d.toFixed(2)}`)
  }
})

test('14 shells on the sand band of the real ground, outside the cove and every zone', () => {
  SHELLS.forEach((s) => {
    const d = ground.shoreDistance(s.x, s.z)
    assert.ok(d >= 1.8 && d <= 3.5, `${s.id} d=${d.toFixed(2)}`)
    const th = (Math.atan2(s.z - COAST_CENTER.z, s.x - COAST_CENTER.x) * 180) / Math.PI
    assert.ok(Math.abs(th - COVE.thetaDeg) >= COVE.halfWidthDeg, s.id)
    const h = ground.heightAt(s.x, s.z)
    assert.ok(h > 0.05 && h < 0.5, `${s.id} h=${h.toFixed(2)} (sand)`)
    for (const id of ids) assert.ok(Math.hypot(s.x - SITES[id].x, s.z - SITES[id].z) >= SITES[id].footprint + 3, `${s.id} near ${id}`)
  })
})
