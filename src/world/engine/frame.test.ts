import test from 'node:test'
import assert from 'node:assert/strict'
import { DEG, boxCorners, fitWorld, polyOverlapsRect, project, restLocal, siteToWorld, slabTopPx, terrainOccludes } from './frame.ts'
import type { V3 } from './frame.ts'
import { leftPanelBox, STRIP_H } from '../core/layout.ts'
import { SLAB } from '../core/sites.ts'

const slab = { half: SLAB.size / 2, depth: SLAB.waterDepth + SLAB.soilDepth }

for (const [w, h] of [[1100, 700], [1280, 720], [1440, 900], [1920, 1080]]) {
  test(`slab top clears the left panel at ${w}x${h}`, () => {
    const v = fitWorld(w, h, 45 * DEG, 30 * DEG, slab, { margin: 32, top: 32, cx: w / 2 + 0.06 * w, avoid: leftPanelBox(w, h) })
    assert.equal(polyOverlapsRect(slabTopPx(v, slab.half), leftPanelBox(w, h)), false)
    for (const p of boxCorners([-60, -9, -60], [60, 0, 60])) {
      const [x, y] = project(v, p)
      assert.ok(x >= 32 - 0.5 && x <= w - 31.5 && y >= 31.5 && y <= h - 31.5, `${x},${y}`)
    }
    assert.ok(v.scale > 3, `scale ${v.scale}`)
  })
}

test('phone: every slab corner stays under the strip', () => {
  const v = fitWorld(390, 844, 45 * DEG, 30 * DEG, slab, { margin: 16, top: STRIP_H + 16, cx: 195 })
  for (const p of boxCorners([-60, -9, -60], [60, 0, 60])) {
    const [x, y] = project(v, p)
    assert.ok(y >= STRIP_H && x >= 0 && x <= 390)
  }
})

test('overlap test detects an obvious overlap', () => {
  assert.equal(polyOverlapsRect([[0, 0], [10, 0], [10, 10], [0, 10]], { x: 5, y: 5, w: 10, h: 10 }), true)
  assert.equal(polyOverlapsRect([[0, 0], [10, 0], [10, 10], [0, 10]], { x: 20, y: 20, w: 5, h: 5 }), false)
})

test('siteToWorld follows three rotation.y: local +z turns toward (sin yaw, cos yaw), then adds the site position', () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`)
  let p = siteToWorld({ x: 10, z: -4, yaw: Math.PI / 2 }, 3, [0, 2, 1])
  near(p[0], 11)
  near(p[1], 5)
  near(p[2], -4)
  p = siteToWorld({ x: 0, z: 0, yaw: Math.PI / 2 }, 0, [1, 0, 0]) // local +x goes to world -z
  near(p[0], 0)
  near(p[2], -1)
})

test('terrainOccludes: a hill between the camera and the point hides it, open ground does not', () => {
  const hill = (x: number, z: number) => (Math.hypot(x, z - 20) < 8 ? 15 : 0) // camera at az 0 looks along -z from +z
  assert.equal(terrainOccludes(hill, [0, 2, 0], 0, 30 * DEG), true)
  assert.equal(terrainOccludes(hill, [30, 2, 0], 0, 30 * DEG), false)
  assert.equal(terrainOccludes(() => 0, [0, 2, 0], 0, 30 * DEG), false)
})

test('restLocal inverts siteToWorld whatever the yaw', () => {
  for (const yaw of [0, 0.7, -2.1, 3.1]) {
    const site = { x: 12, z: -7, yaw }
    const w = siteToWorld(site, 3, [1.5, 2, -4])
    const l = restLocal(site, 3, w)
    assert.ok(Math.abs(l[0] - 1.5) < 1e-9 && Math.abs(l[1] - 2) < 1e-9 && Math.abs(l[2] + 4) < 1e-9)
  }
})

test('a cut parented at its rest offset keeps its place while the root is lifted, and opening twice changes nothing', async () => {
  const THREE = await import('three')
  const site = { x: 20, z: -9, yaw: 1.1 }
  const y0 = 2.5
  const cut: V3 = [22.5, 3.1, -7]
  const hold = (lift: [number, number, number]) => {
    const root = new THREE.Object3D()
    root.position.set(site.x + lift[0], y0 + lift[1], site.z + lift[2])
    root.rotation.y = site.yaw
    const c = new THREE.Object3D()
    for (let i = 0; i < 2; i++) {
      const l = restLocal(site, y0, cut) // the same call on every open
      c.position.set(l[0], l[1], l[2])
      c.rotation.set(0, -site.yaw, 0)
      root.add(c)
    }
    root.updateMatrixWorld(true)
    return { p: c.getWorldPosition(new THREE.Vector3()), q: c.getWorldQuaternion(new THREE.Quaternion()) }
  }
  const rest = hold([0, 0, 0])
  assert.ok(Math.abs(rest.p.x - cut[0]) < 1e-9 && Math.abs(rest.p.y - cut[1]) < 1e-9 && Math.abs(rest.p.z - cut[2]) < 1e-9)
  assert.ok(Math.abs(rest.q.w - 1) < 1e-9) // axes stay world-aligned
  const up = hold([0.3, 1.4, -1.6]) // hover lift and inspect lift: the cut travels with the root by exactly that much
  assert.ok(Math.abs(up.p.x - cut[0] - 0.3) < 1e-9 && Math.abs(up.p.y - cut[1] - 1.4) < 1e-9 && Math.abs(up.p.z - cut[2] + 1.6) < 1e-9)
})
