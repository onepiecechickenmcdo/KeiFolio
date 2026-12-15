import * as THREE from 'three'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import { hash2 } from './noise.ts'

const P = (k: ColorKey) => PALETTE_KEYS.indexOf(k)

type V3 = [number, number, number]

/** Triangle soup builder: per-vertex palette index and shade, flat normals. */
export class Soup {
  pos: number[] = []
  pal: number[] = []
  shade: number[] = []
  nor: number[] = []
  tri(a: V3, b: V3, c: V3, key: ColorKey, sh = 0, keyB?: ColorKey, keyC?: ColorKey): void {
    const ux = b[0] - a[0]
    const uy = b[1] - a[1]
    const uz = b[2] - a[2]
    const vx = c[0] - a[0]
    const vy = c[1] - a[1]
    const vz = c[2] - a[2]
    let nx = uy * vz - uz * vy
    let ny = uz * vx - ux * vz
    let nz = ux * vy - uy * vx
    const l = Math.hypot(nx, ny, nz) || 1
    nx /= l
    ny /= l
    nz /= l
    this.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz)
    this.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2])
    this.pal.push(P(key), P(keyB ?? key), P(keyC ?? key))
    this.shade.push(sh, sh, sh)
  }
  /** both windings, for single-sided cards */
  card(a: V3, b: V3, c: V3, key: ColorKey, sh = 0, keyC?: ColorKey): void {
    this.tri(a, b, c, key, sh, key, keyC)
    this.tri(a, c, b, key, sh, keyC, key)
  }
  quad(a: V3, b: V3, c: V3, d: V3, key: ColorKey, sh = 0): void {
    this.tri(a, b, c, key, sh)
    this.tri(a, c, d, key, sh)
  }
  quad2(a: V3, b: V3, c: V3, d: V3, key: ColorKey, sh = 0): void {
    this.quad(a, b, c, d, key, sh)
    this.quad(a, d, c, b, key, sh)
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('aPal', new THREE.Float32BufferAttribute(this.pal, 1))
    g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.shade, 1))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    return g
  }
}

/** Coconut palm, 5 m tall, leaning along +x. Authored at real size (wind uses local y / 4). */
export function palmGeometry(variant: number): THREE.BufferGeometry {
  const s = new Soup()
  const segs = 8
  const H = variant ? 5.7 : 5
  const lean = variant ? 0.5 : 0.9
  const ring = (i: number): V3[] => {
    const t = i / segs
    const cx = lean * Math.pow(t, 1.7)
    const y = t * H
    const r = 0.17 - 0.07 * t + (i === 0 ? 0.04 : 0)
    return [0, 1, 2, 3, 4, 5].map((k) => [cx + Math.cos((k / 6) * 6.283) * r, y, Math.sin((k / 6) * 6.283) * r] as V3)
  }
  for (let i = 0; i < segs; i++) {
    const a = ring(i)
    const b = ring(i + 1)
    for (let k = 0; k < 6; k++) {
      const k2 = (k + 1) % 6
      s.quad2(a[k2], a[k], b[k], b[k2], 'trunk', i % 2 ? -0.06 : 0.05)
    }
  }
  const crown: V3 = [lean, H, 0]
  const fronds = variant ? 8 : 7
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * 6.283 + variant * 0.4
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const L = 2.1 + 0.25 * hash2(f, variant, 3)
    const key: ColorKey = f % 2 ? 'leafLight' : 'leaf'
    let prev: V3[] | null = null
    for (let i = 0; i <= 4; i++) {
      const t = i / 4
      const out = t * L
      const y = H + 0.55 * Math.sin(t * 2.2) - 1.1 * t * t
      const w = 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.14))
      const cx = crown[0] + dx * out
      const cz = crown[2] + dz * out
      const cur: V3[] = [
        [cx - dz * w, y - 0.07, cz + dx * w],
        [cx, y + 0.04, cz],
        [cx + dz * w, y - 0.07, cz - dx * w],
      ]
      if (prev) {
        s.quad2(prev[0], prev[1], cur[1], cur[0], key, -0.03)
        s.quad2(prev[1], prev[2], cur[2], cur[1], key, 0.03)
      }
      prev = cur
    }
  }
  for (let k = 0; k < 3; k++) {
    const a = k * 2.1
    const c: V3 = [lean + Math.cos(a) * 0.2, H - 0.18, Math.sin(a) * 0.2]
    ico(s, c, 0.13, 'trunk')
  }
  return s.build()
}

/** Little icosahedron (20 tris) into a soup. */
export function ico(s: Soup, c: V3, r: number, key: ColorKey, sy = 1): void {
  const g = new THREE.IcosahedronGeometry(r, 0).getAttribute('position')
  for (let i = 0; i < g.count; i += 3) {
    const p = [0, 1, 2].map((k) => [c[0] + g.getX(i + k), c[1] + g.getY(i + k) * sy, c[2] + g.getZ(i + k)] as V3)
    s.tri(p[0], p[1], p[2], key)
  }
}

/** Palmetto: a fan of 9 leaves; authored 4 m high so the shared wind chunk reads. */
export function palmettoGeometry(): THREE.BufferGeometry {
  const s = new Soup()
  const n = 9
  for (let f = 0; f < n; f++) {
    const a = (f / n) * 6.283
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const key: ColorKey = f % 2 ? 'leafLight' : 'leaf'
    const elev = 0.9 + 0.25 * (f % 3)
    let prev: V3[] | null = null
    for (let i = 0; i <= 3; i++) {
      const t = i / 3
      const out = t * 2.2 * Math.cos(elev * 0.5)
      const y = 0.3 + 4 * (0.46 * Math.sin(elev * t * 1.3) * 1.0) * (1 - 0.15 * t)
      const w = 0.55 * Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.15))
      const cx = dx * out
      const cz = dz * out
      const cur: V3[] = [[cx - dz * w, y, cz + dx * w], [cx + dz * w, y, cz - dx * w]]
      if (prev) s.quad2(prev[0], prev[1], cur[1], cur[0], key, i % 2 ? 0.03 : -0.03)
      prev = cur
    }
  }
  return s.build()
}

/** Round shrub: 3 squashed blobs, two-tone. Authored about 4 m high (instance scale brings it to 0.8-2 m). */
export function bushGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = []
  const blobs: [number, number, number, number, number][] = [
    [0, 1.7, 0, 1.9, 1],
    [1.9, 1.2, 0.5, 1.4, 0],
    [-1.5, 1.1, -0.9, 1.3, 1],
  ]
  const s = new Soup()
  blobs.forEach(([x, y, z, r, d], bi) => {
    const g = new THREE.IcosahedronGeometry(r, d)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i += 3) {
      const t = [0, 1, 2].map((k) => {
        const jx = 0.9 + 0.2 * hash2(Math.round(p.getX(i + k) * 20), Math.round(p.getZ(i + k) * 20), bi)
        return [x + p.getX(i + k) * jx, y + p.getY(i + k) * 0.82 * jx, z + p.getZ(i + k) * jx] as V3
      })
      const ny = (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][0] - t[0][0])
      const nrm = Math.hypot(
        (t[1][1] - t[0][1]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][1] - t[0][1]),
        ny,
        (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]),
      )
      const up = -ny / (nrm || 1)
      s.tri(t[0], t[1], t[2], up > 0.35 ? 'bush' : 'leaf', (hash2(i, bi, 5) - 0.5) * 0.06)
    }
  })
  void parts
  return s.build()
}

/** Crossed blade card tuft, authored 4 m high (instance scale about 0.1). */
export function tuftGeometry(): THREE.BufferGeometry {
  const s = new Soup()
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * 6.283 + 0.4
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const h = 3.2 + 0.9 * hash2(k, 3, 3)
    const lean = 0.5 + 0.4 * hash2(k, 4, 3)
    const base = 0.35
    const key: ColorKey = k % 2 ? 'grassShade' : 'leafLight'
    s.card([dx * 0.25 - dz * base, 0, dz * 0.25 + dx * base], [dx * 0.25 + dz * base, 0, dz * 0.25 - dx * base], [dx * (0.25 + lean), h, dz * (0.25 + lean)], key, 0, k % 2 ? 'leafLight' : 'grass')
  }
  return s.build()
}

/** Dune grass: tall thin blades, sand tipped. */
export function duneGrassGeometry(): THREE.BufferGeometry {
  const s = new Soup()
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * 6.283
    const dx = Math.cos(a)
    const dz = Math.sin(a)
    const h = 3.4 + 0.8 * hash2(k, 8, 3)
    const lean = 0.7 + 0.5 * hash2(k, 9, 3)
    const base = 0.16
    s.card([dx * 0.2 - dz * base, 0, dz * 0.2 + dx * base], [dx * 0.2 + dz * base, 0, dz * 0.2 - dx * base], [dx * (0.2 + lean), h, dz * (0.2 + lean)], 'leafLight', 0, 'sand')
  }
  return s.build()
}
