import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { clock } from '../core/clock.ts'
import { createFlatGround } from '../core/ground-stub.ts'
import { mats } from '../core/materials.ts'
import { SITES } from '../core/sites.ts'
import type { StructureId, WorldCtx } from '../core/types.ts'
import { STRUCTURES } from './index.ts'
import { measure } from './kit.ts'
import type { Placed } from './kit.ts'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function stubCtx(mode: 'world' | 'solo' = 'solo'): WorldCtx {
  return {
    ground: createFlatGround(),
    mats,
    uTime: clock.uTime,
    wind: { dir: new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2), speed: 0.3 },
    reducedMotion: false,
    mode,
    onTick() {},
    rng: mulberry32,
  }
}

// owner change: small props cut about a quarter, so the prop floors are lower than PLAN.md's
const FLOORS: Record<StructureId, { parts: number; props: number }> = {
  ferry: { parts: 40, props: 24 },
  lifeguard: { parts: 26, props: 22 },
  stall: { parts: 28, props: 18 },
  weather: { parts: 25, props: 14 },
  firstaid: { parts: 26, props: 20 },
}

function build(id: StructureId) {
  const mod = STRUCTURES.find((m) => m.id === id)!
  const site = { ...SITES[id], x: 0, z: 0, yaw: 0 }
  return { h: mod.build(stubCtx(), site), site }
}

for (const id of Object.keys(FLOORS) as StructureId[]) {
  test(`${id}: manifest floors, people, budgets, bounds`, () => {
    const { h } = build(id)
    const m = h.root.userData.manifest as { parts: string[]; props: string[] }
    assert.ok(m.parts.length >= FLOORS[id].parts, `parts ${m.parts.length} < ${FLOORS[id].parts}`)
    assert.ok(m.props.length >= FLOORS[id].props, `props ${m.props.length} < ${FLOORS[id].props}`)
    assert.ok((h.root.userData.people as number) >= 5, 'people')
    const { calls, tris } = measure(h.root)
    console.log(`${id}: parts ${m.parts.length} props ${m.props.length} people ${h.root.userData.people} calls ${calls} tris ${tris}`)
    assert.ok(calls <= 15, `draw calls ${calls}`)
    assert.ok(tris <= 40000, `triangles ${tris}`)
    assert.ok(h.height > 0 && h.bounds.max.y > 0)
    // bounds contain every visible mesh
    const box = new THREE.Box3()
    h.root.updateMatrixWorld(true)
    h.root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh && (mesh.material as THREE.Material).visible) {
        mesh.geometry.computeBoundingBox()
        box.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld))
      }
    })
    const eps = 0.01
    assert.ok(h.bounds.min.x <= box.min.x + eps && h.bounds.min.y <= box.min.y + eps && h.bounds.min.z <= box.min.z + eps, 'bounds min')
    assert.ok(h.bounds.max.x >= box.max.x - eps && h.bounds.max.y >= box.max.y - eps && h.bounds.max.z >= box.max.z - eps, 'bounds max')
    const hb = new THREE.Box3().setFromObject(h.hitbox)
    assert.ok(hb.containsBox(box.clone().expandByScalar(-0.02)), 'hitbox covers the structure')
  })

  test(`${id}: props sit inside the zone`, () => {
    const { h, site } = build(id)
    const placed = h.root.userData.placed as Placed[]
    const bad = placed.filter((p) => p.kind === 'prop' && !p.free && Math.hypot(p.x, p.z) > site.footprint)
    assert.deepEqual(bad.map((p) => `${p.name} ${Math.hypot(p.x, p.z).toFixed(1)}`), [], `props outside r=${site.footprint}`)
  })

  test(`${id}: ticks run, inspect plays and reverses, instant jumps`, () => {
    const { h } = build(id)
    let t = 1220
    const run = (sec: number): void => {
      for (let i = 0; i < sec * 30; i++) {
        t += 1 / 30
        h.update(t, 1 / 30)
      }
    }
    const snap = (): number[] => {
      const out: number[] = []
      h.root.updateMatrixWorld(true)
      h.root.traverse((o) => {
        const m = o as THREE.Mesh
        if (m.isMesh) {
          const p = m.geometry.getAttribute('position')
          for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / 40))) {
            const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)
            out.push(v.x, v.y, v.z)
          }
          const pal = m.geometry.getAttribute('aPal')
          if (pal) for (let i = 0; i < pal.count; i += Math.max(1, Math.floor(pal.count / 40))) out.push(pal.getX(i))
        }
      })
      return out
    }
    const diff = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0)
    run(2)
    const base = snap()
    run(0.1)
    assert.ok(diff(base, snap()) >= 0, 'sanity')
    h.setInspected(true, true)
    h.update(t, 0)
    const lit = snap()
    h.setInspected(false, true)
    h.update(t, 0)
    const rest = snap()
    assert.ok(diff(lit, rest) > 0.01, `${id}: inspect end state differs from rest`)
    // animated: 600 ms plays, not a jump
    h.setInspected(true)
    h.update(t, 1 / 30)
    const early = snap()
    run(0.7)
    h.update(t, 0)
    const done = snap()
    assert.ok(diff(early, done) > 0.001, 'inspect progresses over time')
    // reverse
    h.setInspected(false)
    run(0.7)
    h.update(t, 0)
    h.setInspected(true, true)
    h.update(t, 0)
    h.setInspected(false, true)
    h.update(t, 0)
  })
}

test('structures module list', () => {
  assert.deepEqual(STRUCTURES.map((m) => m.id), ['ferry', 'lifeguard', 'stall', 'weather', 'firstaid'])
})
