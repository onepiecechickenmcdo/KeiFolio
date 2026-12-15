import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { fakeCtx } from './fakeCtx.ts'
import { buildCut } from './index.ts'

const ctx = fakeCtx()

for (const [name, cx, cz, hx, hz, yaw] of [['ferry', -9.5, 17, 6, 5, 0.6], ['stall', 8, 0, 4, 4, 0], ['shell', -18.25, -17, 2.5, 2.5, 1.2]] as const) {
  test(`cut at ${name}: heights match the ground, sides present, at most 4 draw calls`, () => {
    const cut = buildCut(ctx, cx, cz, hx, hz, yaw)
    const yc = ctx.ground.heightAt(cx, cz)
    let calls = 0
    cut.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) calls++
    })
    assert.ok(calls >= 2 && calls <= 4, `${calls} draw calls`)
    const terrain = cut.root.getObjectByName('cut-terrain') as THREE.Mesh
    const pos = terrain.geometry.getAttribute('position')
    assert.ok(pos.count > 100)
    const co = Math.cos(yaw)
    const si = Math.sin(yaw)
    for (let i = 0; i < pos.count; i += 7) {
      const lx = pos.getX(i)
      const lz = pos.getZ(i)
      assert.ok(Math.abs(lx) <= hx + 1e-4 && Math.abs(lz) <= hz + 1e-4)
      const h = ctx.ground.heightAt(cx + lx * co + lz * si, cz - lx * si + lz * co)
      assert.ok(Math.abs(h - yc - pos.getY(i)) < 1e-3, `vertex ${i}`)
    }
    const stat = cut.root.getObjectByName('cut-static') as THREE.Mesh
    assert.ok(stat.geometry.getAttribute('position').count > 4 * 6, 'soil sides present')
    assert.equal(cut.root.position.y, yc)
    cut.dispose()
  })
}

test('a cut on the beach has water sides and a sea top', () => {
  const cut = buildCut(ctx, -9.5, 17, 6, 5, 0)
  assert.ok(cut.root.getObjectByName('cut-sea'))
  assert.ok(cut.root.getObjectByName('cut-water-sides'))
})
