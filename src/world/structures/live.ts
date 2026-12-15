import * as THREE from 'three'
import { NO_OUTLINE } from '../core/layers.ts'
import { concatGeometries } from '../core/materials.ts'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import type { MaterialKit } from '../core/types.ts'

export interface LiveItem {
  /** unique name of this range */
  tag: string
  geo: THREE.BufferGeometry
  /** palette key (ignored when the geometry already has `aPal`) */
  key?: ColorKey
}

/**
 * One draw call made of named ranges that stay editable at runtime: move a range with a matrix, recolour it,
 * or deform it vertex by vertex (cloth). Uses the palette-indexed toon material.
 */
export class LiveMesh {
  readonly mesh: THREE.Mesh
  private rest: Float32Array
  private ranges = new Map<string, { s: number; n: number }>()
  private posAttr: THREE.BufferAttribute
  private palAttr: THREE.BufferAttribute
  private v = new THREE.Vector3()

  constructor(mats: MaterialKit, items: LiveItem[], thin = false) {
    let at = 0
    const parts = items.map((it) => {
      const g = it.geo.index ? it.geo.toNonIndexed() : it.geo
      const n = g.getAttribute('position').count
      this.ranges.set(it.tag, { s: at, n })
      at += n
      return { geo: g, pal: it.key ? PALETTE_KEYS.indexOf(it.key) : 0 }
    })
    const geo = concatGeometries(parts)
    this.posAttr = geo.getAttribute('position') as THREE.BufferAttribute
    this.palAttr = geo.getAttribute('aPal') as THREE.BufferAttribute
    this.posAttr.setUsage(THREE.DynamicDrawUsage)
    this.palAttr.setUsage(THREE.DynamicDrawUsage)
    this.rest = Float32Array.from(this.posAttr.array)
    this.mesh = new THREE.Mesh(geo, mats.toonPal())
    this.mesh.frustumCulled = false
    this.mesh.castShadow = !thin
    this.mesh.userData.dynamic = true
    if (thin) this.mesh.layers.set(NO_OUTLINE)
  }

  has(tag: string): boolean {
    return this.ranges.has(tag)
  }

  /** Writes this range's rest positions transformed by `m`. */
  setMatrix(tag: string, m: THREE.Matrix4): void {
    const r = this.ranges.get(tag)
    if (!r) return
    const a = this.posAttr.array as Float32Array
    for (let i = r.s; i < r.s + r.n; i++) {
      this.v.set(this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2]).applyMatrix4(m)
      a[i * 3] = this.v.x
      a[i * 3 + 1] = this.v.y
      a[i * 3 + 2] = this.v.z
    }
    this.posAttr.needsUpdate = true
  }

  /** Deforms a range from its rest positions; `fn` writes the new position into `out`. */
  deform(tag: string, fn: (rx: number, ry: number, rz: number, out: THREE.Vector3) => void): void {
    const r = this.ranges.get(tag)
    if (!r) return
    const a = this.posAttr.array as Float32Array
    for (let i = r.s; i < r.s + r.n; i++) {
      fn(this.rest[i * 3], this.rest[i * 3 + 1], this.rest[i * 3 + 2], this.v)
      a[i * 3] = this.v.x
      a[i * 3 + 1] = this.v.y
      a[i * 3 + 2] = this.v.z
    }
    this.posAttr.needsUpdate = true
  }

  setPal(tag: string, key: ColorKey): void {
    const r = this.ranges.get(tag)
    if (!r) return
    const idx = PALETTE_KEYS.indexOf(key)
    const a = this.palAttr.array as Float32Array
    if (a[r.s] === idx) return
    a.fill(idx, r.s, r.s + r.n)
    this.palAttr.needsUpdate = true
  }

  /** First vertex's palette index (for tests and change detection). */
  palOf(tag: string): number {
    const r = this.ranges.get(tag)
    return r ? (this.palAttr.array as Float32Array)[r.s] : -1
  }
}

/**
 * Cloth made of cells: x runs 0..w from the pole, y is centred. Front and back faces are separate triangles
 * (the material is single-sided). `keyAt(i, j)` picks the palette key of a cell, `hAt(u)` tapers the height.
 */
export function clothGeo(
  w: number,
  h: number,
  nx: number,
  ny: number,
  keyAt: (i: number, j: number) => ColorKey,
  hAt: (u: number) => number = () => 1,
): THREE.BufferGeometry {
  const pos: number[] = []
  const pal: number[] = []
  const P = (i: number, j: number, z: number): number[] => {
    const u = i / nx
    return [u * w, (j / ny - 0.5) * h * hAt(u), z]
  }
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < ny; j++) {
      const idx = PALETTE_KEYS.indexOf(keyAt(i, j))
      const a = P(i, j, 0.004)
      const b = P(i + 1, j, 0.004)
      const c = P(i + 1, j + 1, 0.004)
      const d = P(i, j + 1, 0.004)
      pos.push(...a, ...b, ...c, ...a, ...c, ...d)
      const a2 = P(i, j, -0.004)
      const b2 = P(i + 1, j, -0.004)
      const c2 = P(i + 1, j + 1, -0.004)
      const d2 = P(i, j + 1, -0.004)
      pos.push(...a2, ...c2, ...b2, ...a2, ...d2, ...c2)
      for (let k = 0; k < 12; k++) pal.push(idx)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aPal', new THREE.Float32BufferAttribute(pal, 1))
  g.computeVertexNormals()
  return g
}

/** Flutter along x (pole at x = 0): amplitude grows toward the free edge, a travelling wave runs away from the pole. */
export function flutter(lm: LiveMesh, tag: string, w: number, t: number, hz: number, amp: number, wave = 5.5, ox = 0, dir = 1): void {
  const ph = 2 * Math.PI * hz * t
  lm.deform(tag, (x, y, z, out) => {
    const u = Math.max(0, (dir * (x - ox)) / w)
    out.set(x, y - 0.06 * u * u * w * 0.25, z + amp * u * Math.sin(ph - wave * u) + amp * 0.35 * u * Math.sin(1.7 * ph - 3 * u + y * 2))
  })
}
