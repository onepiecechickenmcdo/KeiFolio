import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { GIRL_SITE, SITES } from '../core/sites.ts'
import { buildFurniture } from './furniture.ts'
import { buildGirl } from './girl.ts'
import { measure } from './kit.ts'
import { stubCtx } from './manifest.test.ts'
import { buildShells } from './shells.ts'

interface Stat { id: string; tris: number; length: number; thickness: number }

test('shells: 12 logo tokens, 0.7-1.0 m, 6-10 cm thick, under 15k tris, 1 draw call', () => {
  const sh = buildShells(stubCtx('solo'))
  const stats = sh.root.userData.shells as Stat[]
  assert.equal(stats.length, 12)
  let tris = 0
  for (const s of stats) {
    tris += s.tris
    assert.ok(s.length >= 0.7 && s.length <= 1.0, `${s.id} length ${s.length}`)
    assert.ok(s.thickness >= 0.06 && s.thickness <= 0.1, `${s.id} thick ${s.thickness}`)
    assert.ok(s.tris >= 12, `${s.id} tris ${s.tris}`)
  }
  assert.ok(tris < 15000, `total tris ${tris}`)
  assert.ok(measure(sh.root).calls <= 2)
})

test('shells: inspectPiece bounds contain its geometry; setHidden hides exactly one logo', () => {
  const sh = buildShells({ ...stubCtx('world'), reducedMotion: true })
  const piece = sh.inspectPiece('react')
  const mesh = piece.root.children[0] as THREE.Mesh
  mesh.geometry.computeBoundingBox()
  assert.ok(piece.bounds.containsBox(mesh.geometry.boundingBox as THREE.Box3))
  const c = piece.bounds.getCenter(new THREE.Vector3())
  assert.ok(c.length() < 1e-6)
  const sz = piece.bounds.getSize(new THREE.Vector3())
  assert.ok(sz.z >= 0.06 && sz.z <= 0.1 && Math.max(sz.x, sz.y) >= 0.7 - 1e-6 && Math.max(sz.x, sz.y) <= 1.0 + 1e-6)
  assert.equal(sh.inspectPiece('react').root, piece.root)
  const pos = (): number[] => Array.from((sh.root.children[0] as THREE.Mesh).geometry.getAttribute('position').array as ArrayLike<number>)
  const a = pos()
  sh.setHidden('react', true)
  const stat = (sh.root.userData.shells as Stat[]).find((s) => s.id === 'react') as Stat
  const moved = pos().filter((v, i) => v !== a[i]).length
  assert.ok(moved > 0 && moved <= stat.tris * 9)
  sh.setHidden('react', false)
  assert.deepEqual(pos(), a)
})

test('shells: setActive changes exactly one shell', () => {
  const sh = buildShells({ ...stubCtx('world'), reducedMotion: true })
  const snap = (): number[][] => {
    const out: number[][] = []
    sh.root.updateMatrixWorld(true)
    sh.root.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.geometry.getAttribute('position')) out.push(Array.from((m.geometry.getAttribute('position') as THREE.BufferAttribute).array as ArrayLike<number>))
    })
    return out
  }
  const id = (sh.root.userData.shells as Stat[])[3].id
  const a = JSON.stringify(snap())
  sh.setActive(id as never)
  for (let i = 0; i < 30; i++) sh.update(i * 0.1 + 1, 0.1)
  const b = JSON.stringify(snap())
  assert.notEqual(a, b)
  const A = JSON.parse(a) as number[][]
  const B = JSON.parse(b) as number[][]
  let moved = 0
  A.forEach((arr, m) => { for (let i = 0; i < arr.length; i += 3) if (arr[i] !== B[m][i] || arr[i + 1] !== B[m][i + 1] || arr[i + 2] !== B[m][i + 2]) moved++ })
  const st = (sh.root.userData.shells as Stat[])[3]
  assert.ok(moved > 0 && moved <= st.tris * 3, `moved ${moved} verts`)
})

test('furniture: inventory, draw calls, outside zones', () => {
  const f = buildFurniture(stubCtx('world'))
  const names = new Set<string>()
  f.root.traverse((o) => {
    const n = o.userData.prop ?? o.userData.part ?? o.name
    if (n) names.add(String(n))
  })
  const has = (re: RegExp, n: number): void => assert.equal([...names].filter((x) => re.test(x)).length >= n, true, `${re} x${n}`)
  has(/path lamp/, 3); has(/path bench/, 3); has(/path bin/, 1); has(/drinking tap/, 1)
  has(/direction post/, 2); has(/rope rail/, 2); has(/telescope/, 1); has(/lookout bench/, 1); has(/lookout flag/, 1); has(/hiker/, 2)
  assert.ok(measure(f.root).calls <= 6, `calls ${measure(f.root).calls}`)
  assert.ok(measure(f.root).tris < 40000)
  for (const key of ['lamps', 'benches', 'bins', 'taps', 'directionPosts', 'ropeRails'] as const) assert.ok(f.counts[key] > 0)
  for (const s of Object.values(SITES)) {
    for (const nm of ['path lamp', 'path bench', 'path bin', 'direction post', 'drinking tap']) {
      f.root.traverse((o) => {
        if (typeof o.name === 'string' && o.name.startsWith(nm)) assert.ok(Math.hypot(o.position.x - s.x, o.position.z - s.z) > s.footprint, `${o.name} in ${JSON.stringify(s.footprint)}`)
      })
    }
  }
  f.update(3, 0.016)
  f.dispose()
})

test('shells: bob/glint moves shells only with motion enabled', () => {
  const run = (reducedMotion: boolean): number => {
    const sh = buildShells({ ...stubCtx('world'), reducedMotion })
    const pos = (): number[] => Array.from((sh.root.children[0] as THREE.Mesh).geometry.getAttribute('position').array as ArrayLike<number>)
    const a = pos()
    for (let i = 0; i < 20; i++) sh.update(0.3 + i * 0.3, 0.3)
    return pos().filter((v, i) => v !== a[i]).length
  }
  assert.equal(run(true), 0)
  assert.ok(run(false) > 0)
})

test('girl: manifest, budgets, bounds, hitbox, reduced motion still', () => {
  const site = { ...GIRL_SITE, x: 0, z: 0, yaw: 0 }
  const h = buildGirl(stubCtx('solo'), site)
  const man = h.root.userData.manifest as { parts: string[]; props: string[] }
  assert.ok(man.parts.length >= 20, `parts ${man.parts.length}`)
  for (const n of ['flag pole', 'red flag', 'summit cairn', 'rock mound']) assert.ok(man.props.includes(n), n)
  const m = measure(h.root)
  // 12: her faces and comic signs share one draw call, her peace-sign fingers another
  assert.ok(m.calls <= 12 && m.tris <= 15000, `calls ${m.calls} tris ${m.tris}`)
  h.root.updateMatrixWorld(true)
  const hb = new THREE.Box3().setFromObject(h.hitbox)
  h.root.traverse((o) => {
    const me = o as THREE.Mesh
    if (!me.isMesh || o === h.hitbox) return
    me.geometry.computeBoundingBox()
    const b = (me.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(me.matrixWorld)
    assert.ok(h.bounds.containsBox(b), `bounds miss ${o.name}`)
    assert.ok(hb.clone().expandByScalar(1e-3).containsBox(b), `hitbox miss ${o.name}`)
  })
  assert.ok(Math.abs(h.height - h.bounds.max.y) < 1e-9)
  // reduced motion: identical pose at any time
  const still = buildGirl({ ...stubCtx('solo'), reducedMotion: true }, site)
  const snap = (): string => {
    still.root.updateMatrixWorld(true)
    const out: number[] = []
    still.root.traverse((o) => {
      out.push(...o.matrixWorld.elements)
      const g = (o as THREE.Mesh).geometry
      if (g && o.userData.dynamic) out.push(...Array.from(g.getAttribute('position').array.slice(0, 60) as ArrayLike<number>))
    })
    return JSON.stringify(out)
  }
  const a = snap()
  for (const t of [3, 9, 13.5]) still.update(t, 0.1)
  assert.equal(snap(), a)
  // inspect jump
  const live = buildGirl(stubCtx('solo'), site)
  live.setInspected(true, true)
  live.update(5, 0.016)
  // a click in the close-up plays a reaction that moves her (same clock time, so only the reaction differs)
  const pose = () => {
    live.root.updateMatrixWorld(true)
    const out: string[] = []
    live.root.traverse((o) => out.push(o.matrixWorld.elements.map((x) => x.toFixed(3)).join()))
    return out.join('|')
  }
  live.update(6, 0.5)
  const calm = pose()
  assert.ok(live.poke, 'the girl reacts to clicks')
  live.poke!()
  live.update(6, 0.5)
  assert.notEqual(pose(), calm, 'a click plays a reaction')
  live.setInspected(false, true)
})
