import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITES, STREAM, SUMMIT2 } from '../core/sites.ts'
import { createGround, mountainRaw, padWeightAt, PEAK } from './heightfield.ts'

const ground = createGround()
function lcg(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0
    return a / 4294967296
  }
}

test('no height step > 0.25 m between samples 0.5 m apart on the sand-to-grass band', () => {
  const r = lcg(7)
  let n = 0
  let worst = 0
  while (n < 2000) {
    const x = -50 + r() * 100
    const z = -50 + r() * 100
    const d = ground.shoreDistance(x, z)
    if (d < 1 || d > 12 || mountainRaw(x, z) > 0.05) continue
    const a = r() * Math.PI * 2
    const step = Math.abs(ground.heightAt(x, z) - ground.heightAt(x + Math.cos(a) * 0.5, z + Math.sin(a) * 0.5))
    worst = Math.max(worst, step)
    assert.ok(step <= 0.25, `step ${step.toFixed(3)} at (${x.toFixed(1)}, ${z.toFixed(1)})`)
    n++
  }
  assert.ok(worst > 0)
})

test('peak 24-28 m, second summit 19-23 m', () => {
  let peak = 0
  let s2 = 0
  for (let x = -50; x <= 50; x += 0.5)
    for (let z = -50; z <= 50; z += 0.5) {
      const h = ground.heightAt(x, z)
      peak = Math.max(peak, h)
      if (Math.hypot(x - SUMMIT2.x, z - SUMMIT2.z) < 4) s2 = Math.max(s2, h)
    }
  assert.ok(peak >= 24 && peak <= 28, `peak ${peak.toFixed(2)}`)
  assert.ok(s2 >= 19 && s2 <= 23, `summit 2 ${s2.toFixed(2)}`)
})

test('every site pad is flat within 0.10 m across its zone radius (dry land)', () => {
  for (const id of Object.keys(SITES) as (keyof typeof SITES)[]) {
    const s = SITES[id]
    const h0 = ground.heightAt(s.x, s.z)
    let n = 0
    for (let a = 0; a < 360; a += 10)
      for (let r = 0.5; r <= s.footprint; r += 0.75) {
        const x = s.x + Math.cos((a * Math.PI) / 180) * r
        const z = s.z + Math.sin((a * Math.PI) / 180) * r
        if (ground.shoreDistance(x, z) < 0.5) continue // water and the wet strip belong to the shore
        n++
        assert.ok(Math.abs(ground.heightAt(x, z) - h0) <= 0.1, `${id} at r=${r} a=${a}: ${ground.heightAt(x, z).toFixed(3)} vs ${h0.toFixed(3)}`)
      }
    assert.ok(n > 20, id)
  }
  assert.ok(padWeightAt(SITES.stall.x, SITES.stall.z) === 1)
})

test('shoreDistance sign matches heightAt > 0 at >= 98% of 5 000 points', () => {
  const r = lcg(11)
  let ok = 0
  const N = 5000
  for (let i = 0; i < N; i++) {
    const x = -58 + r() * 116
    const z = -58 + r() * 116
    if (ground.shoreDistance(x, z) > 0 === ground.heightAt(x, z) > 0) ok++
  }
  assert.ok(ok / N >= 0.98, `${ok / N}`)
})

test('the waterfall drops at least 6 m from the spring to the pool', () => {
  const drop = ground.heightAt(STREAM[0][0], STREAM[0][1]) - ground.heightAt(STREAM[2][0], STREAM[2][1])
  assert.ok(drop >= 6, `drop ${drop.toFixed(2)}`)
})

test('the stream only runs downhill from spring to shore', () => {
  let prev = Infinity
  for (let i = 0; i < STREAM.length - 1; i++) {
    const h = ground.heightAt(STREAM[i][0], STREAM[i][1])
    assert.ok(h < prev, `vertex ${i}`)
    prev = h
  }
})

test('the summit is flat within 3 cm out to 2.4 m so the girl, flag and cairn stand on it', () => {
  for (let a = 0; a < 360; a += 15)
    for (let r = 0; r <= 2.4; r += 0.3) {
      const y = ground.heightAt(PEAK.x + r * Math.cos((a * Math.PI) / 180), PEAK.z + r * Math.sin((a * Math.PI) / 180))
      assert.ok(Math.abs(y - PEAK.y) <= 0.03, `y ${y} at r ${r}`)
    }
})
