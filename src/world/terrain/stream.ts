import * as THREE from 'three'
import { NO_OUTLINE } from '../core/layers.ts'
import { waterMaterial } from './water.ts'
import type { ShoreField } from './shoreField.ts'
import { STREAM } from '../core/sites.ts'
import type { Ground, Tick, WorldCtx } from '../core/types.ts'
import { POOL, streamBed } from './heightfield.ts'
import { polyAt, polyLength } from './noise.ts'
import { ico, Soup } from './shapes.ts'

const material = (ctx: WorldCtx, shore: ShoreField, speed: number, fall: number, aux = 0) => waterMaterial(ctx, shore, 2, speed, fall, aux)

function ribbon(ground: Ground, s0: number, s1: number, w0: number, w1: number, step: number, lift: number): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  let n = 0
  for (let s = s0; s <= s1 + 1e-6; s += step) {
    const p = polyAt(STREAM, s)
    const w = (w0 + (w1 - w0) * ((s - s0) / Math.max(0.001, s1 - s0))) / 2
    const y = streamBed(s) + lift
    pos.push(p.x - p.dz * w, y, p.z + p.dx * w, p.x + p.dz * w, y, p.z - p.dx * w)
    uv.push(0, s, 1, s)
    if (n > 0) {
      const a = (n - 1) * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
    n++
  }
  void ground
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

export function buildStream(ctx: WorldCtx, shore: ShoreField): { group: THREE.Group; update: Tick; puffs: number } {
  const group = new THREE.Group()
  const total = polyLength(STREAM)
  const sFall0 = polyLength(STREAM.slice(0, 2)) // lip
  const sPool = polyLength(STREAM.slice(0, 3))
  // end where the stream meets the sea
  let sEnd = total
  for (let s = sPool; s < total; s += 0.5) {
    const p = polyAt(STREAM, s)
    if (ctx.ground.shoreDistance(p.x, p.z) < 0.3) {
      sEnd = s
      break
    }
  }
  const river = new THREE.Mesh(ribbon(ctx.ground, sPool + 1.6, sEnd, 1.5, 2.6, 0.9, 0.1), material(ctx, shore, 0.55, 0))
  river.name = 'stream'
  const upper = new THREE.Mesh(ribbon(ctx.ground, 0, sFall0, 1.3, 1.5, 0.75, 0.1), material(ctx, shore, 0.6, 0))
  // waterfall: drapes over the carved cliff, widening toward the base; uv.y is the 3D length along the face
  const fallGeo = fallRibbon(ctx.ground, sFall0 - 0.35, sPool - 0.1)
  const fallLen = fallGeo.getAttribute('uv').getY(fallGeo.getAttribute('uv').count - 1)
  const fall = new THREE.Mesh(fallGeo, material(ctx, shore, 1.7, 1, fallLen - 1.8))
  fall.name = 'waterfall'
  // plunge pool: irregular fan following POOL.radius, rim foam from uv.x
  const pp = polyAt(STREAM, sPool)
  const N = 28
  const ppos: number[] = [pp.x, POOL.y + 0.06, pp.z]
  const puv: number[] = [0.5, 0]
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2
    const r = POOL.radius(th) + 0.35
    ppos.push(pp.x + Math.cos(th) * r, POOL.y + 0.06, pp.z + Math.sin(th) * r)
    puv.push(1, th * 2)
  }
  const pidx: number[] = []
  for (let i = 1; i <= N; i++) pidx.push(0, i + 1, i, 0, i, i + 1)
  const pool = new THREE.BufferGeometry()
  pool.setAttribute('position', new THREE.Float32BufferAttribute(ppos, 3))
  pool.setAttribute('uv', new THREE.Float32BufferAttribute(puv, 2))
  pool.setIndex(pidx)

  const merged = mergeRibbons([upper.geometry, river.geometry, pool])
  const stream = new THREE.Mesh(merged, river.material)
  stream.name = 'stream'
  stream.frustumCulled = false
  fall.frustumCulled = false
  group.add(stream, fall)

  // spray: 6 foam puffs at the foot of the fall, pulsing every 1.2 s
  const s = new Soup()
  ico(s, [0, 0, 0], 0.5, 'foam')
  const puffGeo = s.build()
  const puffs = new THREE.InstancedMesh(puffGeo, ctx.mats.toonPal(), 6)
  puffs.layers.set(NO_OUTLINE)
  puffs.frustumCulled = false
  const dirx = -polyAt(STREAM, sFall0 + 0.5).dz
  const dirz = polyAt(STREAM, sFall0 + 0.5).dx
  const baseY = POOL.y + 0.3
  const fx = polyAt(STREAM, sFall0 + 0.5).dx
  const fz = polyAt(STREAM, sFall0 + 0.5).dz
  const m = new THREE.Matrix4()
  const update: Tick = (t) => {
    for (let i = 0; i < 6; i++) {
      const ph = (t / 1.2 + i / 6) % 1
      const sc = 0.45 + 0.55 * Math.sin(ph * Math.PI)
      const a = (i / 6) * 6.283
      m.makeScale(sc, sc * 0.8, sc)
      m.setPosition(pp.x + dirx * 0.5 - fx * 0.9 + Math.cos(a) * 0.9, baseY + 0.25 * ph, pp.z + dirz * 0.5 - fz * 0.9 + Math.sin(a) * 0.9)
      puffs.setMatrixAt(i, m)
    }
    puffs.instanceMatrix.needsUpdate = true
  }
  update(0, 0)
  group.add(puffs)
  return { group, update, puffs: 6 }
}

function mergeRibbons(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  let base = 0
  for (const g of gs) {
    const p = g.getAttribute('position')
    const t = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i))
      uv.push(t.getX(i), t.getY(i))
    }
    const ix = g.getIndex()!
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base)
    base += p.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  out.setIndex(idx)
  return out
}

/** Water sheet down the cliff: follows the carved bed, 1.5 m wide at the lip to 2.7 m at the base, with a slightly ragged edge. */
function fallRibbon(ground: Ground, s0: number, s1: number): THREE.BufferGeometry {
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const rows = 14
  let len = 0
  let prev: { x: number; y: number; z: number } | null = null
  for (let i = 0; i <= rows; i++) {
    const t = i / rows
    const s = s0 + (s1 - s0) * t
    const p = polyAt(STREAM, s)
    const bed = Math.max(streamBed(s), ground.heightAt(p.x, p.z))
    // lift grows with steepness so the sheet clears the face; 0.1 at the lip
    const y = bed + 0.12 + 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * Math.min(1, t * 3)
    if (prev) len += Math.hypot(p.x - prev.x, y - prev.y, p.z - prev.z)
    prev = { x: p.x, y, z: p.z }
    const w = (1.5 + 1.2 * t * t + 0.12 * Math.sin(i * 2.3)) / 2
    pos.push(p.x - p.dz * w, y, p.z + p.dx * w, p.x + p.dz * w, y, p.z - p.dx * w)
    uv.push(0, len, 1, len)
    if (i > 0) {
      const a = (i - 1) * 2
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2, a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}
