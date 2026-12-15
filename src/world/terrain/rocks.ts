import * as THREE from 'three'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import type { Ground } from '../core/types.ts'
import { hash2 } from './noise.ts'
import type { Item, Plan } from './scatter.ts'

const P = (k: ColorKey) => PALETTE_KEYS.indexOf(k)
const ICO = [0, 1].map((d) => new THREE.IcosahedronGeometry(1, d).getAttribute('position').array as Float32Array)

/** Direction toward the key light (azimuth -35, elevation 55). */
const L = new THREE.Vector3(Math.sin(-0.61) * Math.cos(0.96), Math.sin(0.96), Math.cos(-0.61) * Math.cos(0.96))

/** Collects world-space geometry into one flat-shaded palette-indexed geometry (one typed-array merge at the end). */
/** Plain typed arrays for one rock: skips building a BufferGeometry per rock. */
export interface RawGeo {
  pos: Float32Array
  nor: Float32Array
  pal: Float32Array
  shade: Float32Array
}
const isRaw = (g: unknown): g is RawGeo => !(g instanceof THREE.BufferGeometry)
const rawAsGeo = (r: RawGeo): THREE.BufferGeometry => r as unknown as THREE.BufferGeometry

export class Parts {
  private gs: THREE.BufferGeometry[] = []
  private ts: THREE.BufferGeometry[] = []
  thin = { push: (p: { geo: THREE.BufferGeometry }) => this.ts.push(this.flat(p.geo)) }
  list = { push: (p: { geo: THREE.BufferGeometry }) => this.gs.push(this.flat(p.geo)) }
  add(g: THREE.BufferGeometry | RawGeo): void {
    this.gs.push(g instanceof THREE.BufferGeometry ? this.flat(g) : rawAsGeo(g))
  }
  private flat(g0: THREE.BufferGeometry): THREE.BufferGeometry {
    const g = g0.index ? g0.toNonIndexed() : g0
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    return g
  }
  build(thin: boolean): THREE.BufferGeometry {
    const gs = thin ? this.ts : this.gs
    let n = 0
    for (const g of gs) n += isRaw(g) ? g.pal.length : g.getAttribute('position').count
    const pos = new Float32Array(n * 3)
    const nor = new Float32Array(n * 3)
    const pal = new Float32Array(n)
    const shade = new Float32Array(n)
    let o = 0
    for (const g of gs) {
      if (isRaw(g)) {
        pos.set(g.pos, o * 3)
        nor.set(g.nor, o * 3)
        pal.set(g.pal, o)
        shade.set(g.shade, o)
        o += g.pal.length
        continue
      }
      const c = g.getAttribute('position').count
      pos.set(g.getAttribute('position').array, o * 3)
      nor.set(g.getAttribute('normal').array, o * 3)
      const ap = g.getAttribute('aPal')
      const as = g.getAttribute('aShade')
      if (ap) pal.set(ap.array, o)
      if (as) shade.set(as.array, o)
      o += c
    }
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    out.setAttribute('aPal', new THREE.BufferAttribute(pal, 1))
    out.setAttribute('aShade', new THREE.BufferAttribute(shade, 1))
    out.computeBoundingSphere()
    out.computeBoundingBox()
    return out
  }
}

interface RockOpts {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  yaw: number
  detail: 0 | 1
  seed: number
  /** fraction of the height sunk below y (0.2 to 0.35) */
  sink?: number
  jitter?: number
  /** force one colour instead of the two-tone rule */
  key?: ColorKey
}

interface IcoKeys {
  /** vertex -> unique position id */
  uid: Int32Array
  /** hash keys (2 per unique position) */
  keys: Int32Array
}
const KEYS: (IcoKeys | undefined)[] = []
/** Hash keys of the shared icosphere, deduplicated by position, computed once. */
function icoKeys(d: 0 | 1): IcoKeys {
  let k = KEYS[d]
  if (!k) {
    const src = ICO[d]
    const n = src.length / 3
    const uid = new Int32Array(n)
    const keys: number[] = []
    const seen = new Map<string, number>()
    for (let i = 0; i < n; i++) {
      const a = Math.round(src[i * 3] * 40) + 997 * Math.round(src[i * 3 + 1] * 40)
      const b = Math.round(src[i * 3 + 2] * 40)
      const id = `${a},${b}`
      let u = seen.get(id)
      if (u === undefined) {
        u = keys.length / 2
        keys.push(a, b)
        seen.set(id, u)
      }
      uid[i] = u
    }
    k = { uid, keys: Int32Array.from(keys) }
    KEYS[d] = k
  }
  return k
}

/** One faceted rock: jittered icosahedron, two-tone by facet normal. */
export function rockGeometry(o: RockOpts): RawGeo {
  const src = ICO[o.detail]
  const n = src.length / 3
  const pos = new Float32Array(n * 3)
  const pal = new Float32Array(n)
  const shade = new Float32Array(n)
  const jit = o.jitter ?? 0.26
  const { uid, keys } = icoKeys(o.detail)
  const jt = new Float32Array(keys.length / 2)
  for (let u = 0; u < jt.length; u++) jt[u] = 1 - jit * 0.5 + jit * hash2(keys[u * 2], keys[u * 2 + 1], o.seed)
  const cy = Math.cos(o.yaw)
  const sy = Math.sin(o.yaw)
  const cyc = o.y + o.ry * (1 - 2 * (o.sink ?? 0.28))
  for (let i = 0; i < n; i++) {
    const px = src[i * 3]
    const py = src[i * 3 + 1]
    const pz = src[i * 3 + 2]
    const j = jt[uid[i]]
    const lx = px * o.rx * j
    const ly = py * o.ry * j
    const lz = pz * o.rz * j
    pos[i * 3] = o.x + lx * cy + lz * sy
    pos[i * 3 + 1] = cyc + ly
    pos[i * 3 + 2] = o.z - lx * sy + lz * cy
  }
  const nor = new Float32Array(n * 3)
  for (let t = 0; t < n; t += 3) {
    const o9 = t * 3
    const ux = pos[o9 + 3] - pos[o9]
    const uy = pos[o9 + 4] - pos[o9 + 1]
    const uz = pos[o9 + 5] - pos[o9 + 2]
    const vx = pos[o9 + 6] - pos[o9]
    const vy = pos[o9 + 7] - pos[o9 + 1]
    const vz = pos[o9 + 8] - pos[o9 + 2]
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l
    ny /= l
    nz /= l
    const lit = nx * L.x + ny * L.y + nz * L.z
    const key: ColorKey = o.key ?? (lit < 0.05 ? 'rockDark' : ny > 0.5 ? 'rockLight' : 'rock')
    const sh = (hash2(t, o.seed, 4) - 0.5) * 0.08
    for (let k = 0; k < 3; k++) {
      pal[t + k] = P(key)
      shade[t + k] = sh
      const q = (t + k) * 3
      nor[q] = nx
      nor[q + 1] = ny
      nor[q + 2] = nz
    }
  }
  return { pos, nor, pal, shade }
}

/** Lowest ground height under a footprint, so a rock never floats on a slope. */
function lowest(ground: Ground, x: number, z: number, r: number): number {
  let m = ground.heightAt(x, z)
  for (let i = 0; i < 6; i++) m = Math.min(m, ground.heightAt(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r))
  return m
}

function onGround(parts: Parts, ground: Ground, it: Item, radius: number, flat: number, detail: 0 | 1, seed: number, sink = 0.28, key?: ColorKey): void {
  const ry = radius * flat
  parts.add(
    rockGeometry({
      x: it.x, y: lowest(ground, it.x, it.z, radius * 0.7), z: it.z,
      rx: radius, ry, rz: radius * (0.8 + 0.3 * hash2(seed, 1, 1)), yaw: it.yaw, detail, seed, sink, key,
    }),
  )
}

/** A column of faceted rock: tapered, banded, jittered. */
function column(parts: Parts, x: number, z: number, y0: number, h: number, rBot: number, rTop: number, seed: number): void {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, 7, 3).toNonIndexed()
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const j = 0.82 + 0.36 * hash2(Math.round(p.getX(i) * 30), Math.round(p.getY(i) * 30) + Math.round(p.getZ(i) * 977), seed)
    p.setXYZ(i, p.getX(i) * j, p.getY(i), p.getZ(i) * j)
  }
  g.translate(x, y0 + h / 2, z)
  const pal = new Float32Array(p.count)
  const shade = new Float32Array(p.count)
  for (let t = 0; t < p.count; t += 3) {
    const cy = (p.getY(t) + p.getY(t + 1) + p.getY(t + 2)) / 3 - y0
    const band = Math.floor(cy / 1.3)
    const top = t / 3 % 2 === 0 && cy > h - 0.2
    const key: ColorKey = top ? 'rockLight' : band % 2 ? 'rockDark' : 'rock'
    for (let k = 0; k < 3; k++) {
      pal[t + k] = P(key)
      shade[t + k] = (hash2(t, seed, 2) - 0.5) * 0.06
    }
  }
  g.setAttribute('aPal', new THREE.BufferAttribute(pal, 1))
  g.setAttribute('aShade', new THREE.BufferAttribute(shade, 1))
  g.computeVertexNormals()
  parts.add(g)
}

function box(parts: Parts, key: ColorKey, sx: number, sy: number, sz: number, x: number, y: number, z: number, yaw = 0, tiltZ = 0): void {
  const g = new THREE.BoxGeometry(sx, sy, sz).toNonIndexed()
  g.rotateZ(tiltZ)
  g.rotateY(yaw)
  g.translate(x, y, z)
  g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(P(key)), 1))
  g.computeVertexNormals()
  parts.add(g)
}

export function addRocks(parts: Parts, ground: Ground, plan: Plan): void {
  plan.boulders.forEach((b, i) => onGround(parts, ground, b, b.s / 2, 0.8, 1, 200 + i, 0.25 + 0.1 * hash2(i, 1, 6)))
  plan.stones.forEach((s, i) => {
    const r = s.s / 2
    const water = ground.heightAt(s.x, s.z) < 0.05
    if (water) parts.add(rockGeometry({ x: s.x, y: 0, z: s.z, rx: r * 1.1, ry: r * 0.9, rz: r, yaw: s.yaw, detail: r > 0.45 ? 1 : 0, seed: 400 + i, sink: 0.15 }))
    else onGround(parts, ground, s, r, 0.75, r > 0.42 ? 1 : 0, 400 + i, 0.3)
  })
  plan.pebbles.forEach((s, i) => onGround(parts, ground, s, s.s / 2, 0.7, 0, 700 + i, 0.25))
  plan.edging.forEach((s, i) => onGround(parts, ground, s, s.s, 0.55, 0, 900 + i, 0.3))

  // outcrops: 6 clusters, half in the water (tall rock plus lower companions)
  plan.outcrops.forEach((cl, ci) =>
    cl.forEach((r, i) => {
      const base = lowest(ground, r.x, r.z, r.s * 0.6)
      parts.add(
        rockGeometry({ x: r.x, y: Math.min(base, 0) - 0.2, z: r.z, rx: r.s, ry: r.s * (i === 0 ? 1.0 : 0.7), rz: r.s * 0.85, yaw: r.yaw, detail: 1, seed: 1200 + ci * 9 + i, sink: 0.1, jitter: 0.32 }),
      )
    }),
  )

  // sea stacks
  plan.stacks.forEach((st, si) => {
    const seed = 1500 + si * 31
    const wl = -1.4
    if (st.arch) {
      const sep = 2.1
      column(parts, st.x - sep, st.z, wl, st.h, 1.5, 0.95, seed)
      column(parts, st.x + sep, st.z, wl, st.h * 0.78, 1.45, 0.9, seed + 1)
      parts.add(rockGeometry({ x: st.x, y: 2.5, z: st.z, rx: 3.5, ry: 0.95, rz: 1.25, yaw: 0, detail: 1, seed: seed + 2, sink: 0.5, jitter: 0.2 }))
    } else {
      column(parts, st.x, st.z, wl, st.h, 1.9 + st.h * 0.1, 1.0 + st.h * 0.04, seed)
      if (st.h > 5) column(parts, st.x + 1.6, st.z + 1.0, wl, st.h * 0.45, 1.1, 0.7, seed + 3)
    }
    if (st.cap) {
      const top = st.h + wl
      parts.add(rockGeometry({ x: st.x + (st.arch ? -2.1 : 0), y: top - 0.15, z: st.z, rx: 1.35, ry: 0.5, rz: 1.25, yaw: 0, detail: 0, seed: seed + 4, sink: 0, jitter: 0.12, key: 'grass' }))
    }
    if (st.nest) {
      const top = st.h + wl + 0.35
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * 6.28
        box(parts, 'trunk', 0.5, 0.1, 0.1, st.x + Math.cos(a) * 0.55, top, st.z + Math.sin(a) * 0.55, -a)
      }
      for (const dx of [-0.12, 0.14]) parts.add(rockGeometry({ x: st.x + dx, y: top - 0.04, z: st.z + dx * 0.4, rx: 0.1, ry: 0.13, rz: 0.1, yaw: 0, detail: 0, seed: seed + 9, sink: 0, jitter: 0.05, key: 'canvasWhite' }))
    }
    st.foot.forEach((f, i) => parts.add(rockGeometry({ x: f.x, y: -0.4, z: f.z, rx: f.s, ry: f.s * 0.8, rz: f.s * 0.9, yaw: f.yaw, detail: 1, seed: seed + 10 + i, sink: 0.1 })))
  })

  // cairns: 3 stacked stones
  plan.cairns.forEach((c, i) => {
    const y = ground.heightAt(c.x, c.z)
    let top = y - 0.04
    ;[0.34, 0.25, 0.17].forEach((r, k) => {
      parts.add(rockGeometry({ x: c.x + (k - 1) * 0.03, y: top, z: c.z, rx: r * 1.15, ry: r * 0.55, rz: r, yaw: c.yaw + k, detail: 0, seed: 1800 + i * 3 + k, sink: 0, jitter: 0.18, key: 'rockLight' }))
      top += r * 1.1
    })
  })

  // cave: rock frame around a dark recess facing down the slope
  if (plan.cave) {
    const c = plan.cave
    const fx = Math.sin(c.yaw)
    const fz = Math.cos(c.yaw)
    const px = fz
    const pz = -fx
    parts.add(rockGeometry({ x: c.x + fx * 0.5, y: c.y + 0.1, z: c.z + fz * 0.5, rx: 1.45, ry: 1.2, rz: 1.1, yaw: c.yaw, detail: 1, seed: 2000, sink: 0.5, jitter: 0.06, key: 'rockDark' }))
    parts.add(rockGeometry({ x: c.x + fx * 0.85, y: c.y + 0.05, z: c.z + fz * 0.85, rx: 0.9, ry: 0.7, rz: 0.6, yaw: c.yaw, detail: 0, seed: 2001, sink: 0.5, jitter: 0.04, key: 'ink' }))
    for (const [k, s] of [[-1.7, 1], [1.7, 1], [0, 1.25]] as const) {
      parts.add(rockGeometry({ x: c.x + fx * 0.7 + px * k, y: c.y + (k === 0 ? 1.15 : 0.1), z: c.z + fz * 0.7 + pz * k, rx: 0.9 * s, ry: 0.75 * s, rz: 0.85, yaw: c.yaw + k, detail: 1, seed: 2010 + k * 3, sink: 0.15 }))
    }
  }

  // scree fans: small rockLight chips below the two steepest cliff feet near the cave
  const fans = plan.cave ? [{ x: plan.cave.x - 6, z: plan.cave.z + 3 }, { x: plan.cave.x + 7, z: plan.cave.z + 5 }] : []
  fans.forEach((f, fi) => {
    for (let i = 0; i < 16; i++) {
      const a = hash2(fi, i, 70) * 6.28
      const r = 0.4 + hash2(fi, i, 71) * 2.6
      const x = f.x + Math.cos(a) * r
      const z = f.z + Math.sin(a) * r
      const hh = ground.heightAt(x, z)
      if (hh < 0.4 || ground.shoreDistance(x, z) < 3) continue
      parts.add(rockGeometry({ x, y: hh, z, rx: 0.12 + 0.12 * hash2(fi, i, 72), ry: 0.08, rz: 0.12, yaw: a, detail: 0, seed: 2100 + fi * 20 + i, sink: 0.2, key: 'rockLight' }))
    }
  })

  // jetty: the five stones already sit in plan.stones; the outermost gets a flat capstone (top y 0.9) for the fisher
  const tip = plan.stones.find((s) => s.v === 104)
  if (tip) parts.add(rockGeometry({ x: tip.x, y: 0.7, z: tip.z, rx: 0.55, ry: 0.1, rz: 0.55, yaw: tip.yaw, detail: 0, seed: 77, sink: 0, jitter: 0.02, key: 'rockLight' }))
  void box
}

export { box as boxPart }
