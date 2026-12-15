import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { store } from '../core/store.ts'
import { createInspect } from './inspect.ts'

test('a logo opens, reaches open, closes and hands focus back to its shell button', () => {
  const calls: string[] = []
  const root = new THREE.Group()
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1)))
  const ins = createInspect({
    handles: new Map(),
    baseY: () => 0,
    siteYaw: () => 0,
    sitePos: () => [0, 0, 0],
    worldView: () => ({ az: 0.8, el: 0.5, target: [0, 0, 0], scale: 5, cx: 400, cy: 300 }),
    box: () => ({ x: 100, y: 100, w: 600, h: 400 }),
    viewportH: () => 800,
    reduced: () => false,
    focusMirror: (id, ext) => calls.push(`focus ${id} ${ext}`),
    shellOpen: (id) => (calls.push(`open ${id}`), { root, bounds: new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.05), new THREE.Vector3(0.5, 0.5, 0.05)) }),
    shellClose: (id) => calls.push(`close ${id}`),
  })
  ins.openShell('python' as never, 0)
  assert.equal(store.get().phase, 'opening')
  assert.equal(store.get().shell, 'python')
  assert.equal(store.get().target, null)
  ins.update(1000, 0.016)
  assert.equal(store.get().phase, 'open')
  const fv = ins.fgView()!
  assert.ok(fv.scale * 1 <= 0.3 * 800 + 1e-6, `logo capped at 30% of the viewport height, got ${fv.scale}`)
  ins.close(1100)
  assert.equal(store.get().phase, 'closing')
  ins.update(2200, 0.016)
  assert.equal(store.get().phase, 'idle')
  assert.equal(store.get().shell, null)
  assert.deepEqual(calls, ['open python', 'close python', 'focus shell:python false'])
  assert.equal(root.children[0].layers.mask, 1) // layers restored
})

test('the summit figure opens with figure set (target and shell null), and an external open leaves focus to the caller', () => {
  const calls: string[] = []
  const root = new THREE.Group()
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1)))
  const handle = { root, hitbox: new THREE.Object3D(), bounds: new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 3, 1)), inspectView: { yaw: 0, pitch: 0 }, setInspected: (on: boolean) => calls.push(`inspected ${on}`) }
  const ins = createInspect({
    handles: new Map([['girl', handle as never]]),
    baseY: () => 0,
    siteYaw: () => 0,
    sitePos: () => [0, 0, 0],
    worldView: () => ({ az: 0.8, el: 1.3, target: [0, 0, 0], scale: 5, cx: 400, cy: 300 }), // world camera nearly top-down
    box: () => ({ x: 100, y: 100, w: 600, h: 400 }),
    viewportH: () => 800,
    reduced: () => false,
    focusMirror: (id, ext) => calls.push(`focus ${id} ${ext}`),
  })
  ins.open('girl', 0, true)
  assert.equal(store.get().figure, 'girl')
  assert.equal(store.get().target, null)
  assert.equal(store.get().shell, null)
  ins.update(1000, 0.016)
  const fv = ins.fgView()!
  assert.ok(Math.abs(fv.el - (20 * Math.PI) / 180) < 1e-6, `inspect opens at 20 deg whatever the world pitch, got ${fv.el}`)
  // same orbit as the island: free yaw, pitch clamped to 6..85 deg
  for (let i = 0; i < 60; i++) ins.drag(-400, 900)
  ins.release()
  ins.update(1500, 0.016)
  const hi = ins.fgView()!
  assert.ok(hi.el <= (85 * Math.PI) / 180 && hi.el > (75 * Math.PI) / 180, `pitch ${hi.el}`)
  for (let i = 0; i < 120; i++) ins.drag(400, -900)
  assert.ok(ins.fgView()!.el >= (6 * Math.PI) / 180 - 1e-9)
  ins.release()
  ins.close(1100)
  ins.update(2200, 0.016)
  assert.equal(store.get().figure, null)
  assert.ok(calls.includes('focus girl true'))
})
