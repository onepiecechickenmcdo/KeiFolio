import test from 'node:test'
import assert from 'node:assert/strict'
import { DEG, boxCorners, fitWorld, polyOverlapsRect, project, siteToWorld, slabTopPx, terrainOccludes } from './frame.ts'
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
