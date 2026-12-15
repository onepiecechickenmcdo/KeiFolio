import * as THREE from 'three'
import type { Ground } from '../core/types.ts'

export const SHORE_N = 192
export const SHORE_SEA_RANGE = 16
export const SHORE_LAND_RANGE = 4

const INF = 1e20

/** Felzenszwalb 1-D squared distance transform (in place over f, length n). */
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0
  v[0] = 0
  z[0] = -INF
  z[1] = INF
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    while (s <= z[k]) {
      k--
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k])
    }
    k++
    v[k] = q
    z[k] = s
    z[k + 1] = INF
  }
  k = 0
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]
  }
}

/**
 * Exact Euclidean distance transform: for every texel, the distance (in texels) to the nearest texel
 * where `mask` is 1. Texels with no such texel get a large value.
 */
export function edt(mask: Uint8Array, w: number, h: number): Float32Array {
  const g = new Float64Array(w * h)
  const n = Math.max(w, h)
  const f = new Float64Array(n)
  const d = new Float64Array(n)
  const v = new Int32Array(n)
  const z = new Float64Array(n + 1)
  for (let i = 0; i < w * h; i++) g[i] = mask[i] ? 0 : INF
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x]
    edt1d(f, h, d, v, z)
    for (let y = 0; y < h; y++) g[y * w + x] = d[y]
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x]
    edt1d(f, w, d, v, z)
    for (let x = 0; x < w; x++) g[y * w + x] = d[x]
  }
  const out = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(g[i])
  return out
}

export interface LandStamp {
  x: number
  z: number
  r: number
}

export interface ShoreField {
  texture: THREE.DataTexture
  /** distance to land in metres for a sea point (0 on land); bilinear */
  seaDistance(x: number, z: number): number
  texel: number
}

/**
 * Packs R = sea distance / 16 m, G = land distance / 4 m into an RG8 texture over the slab.
 * `stamps` are rocks standing in the sea (stacks, outcrops): they count as land, so they get foam rings.
 */
export function buildShoreField(ground: Ground, stamps: LandStamp[], n = SHORE_N): ShoreField {
  const size = ground.size
  const texel = size / n
  const land = new Uint8Array(n * n)
  for (let j = 0; j < n; j++) {
    const z = (j + 0.5) * texel - size / 2
    for (let i = 0; i < n; i++) land[j * n + i] = ground.shoreDistance((i + 0.5) * texel - size / 2, z) > 0 ? 1 : 0
  }
  for (const s of stamps) {
    const i0 = Math.max(0, Math.floor((s.x - s.r + size / 2) / texel))
    const i1 = Math.min(n - 1, Math.ceil((s.x + s.r + size / 2) / texel))
    const j0 = Math.max(0, Math.floor((s.z - s.r + size / 2) / texel))
    const j1 = Math.min(n - 1, Math.ceil((s.z + s.r + size / 2) / texel))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * texel - size / 2
        const z = (j + 0.5) * texel - size / 2
        if ((x - s.x) ** 2 + (z - s.z) ** 2 < s.r * s.r) land[j * n + i] = 1
      }
  }
  const sea = new Uint8Array(n * n)
  for (let i = 0; i < n * n; i++) sea[i] = land[i] ? 0 : 1
  const toLand = edt(land, n, n) // for sea texels
  const toSea = edt(sea, n, n) // for land texels
  const data = new Uint8Array(n * n * 2)
  const seaD = new Float32Array(n * n)
  for (let i = 0; i < n * n; i++) {
    const sd = land[i] ? 0 : Math.max(0, toLand[i] - 0.5) * texel
    const ld = land[i] ? Math.max(0, toSea[i] - 0.5) * texel : 0
    seaD[i] = sd
    data[i * 2] = Math.round(Math.min(1, sd / SHORE_SEA_RANGE) * 255)
    data[i * 2 + 1] = Math.round(Math.min(1, ld / SHORE_LAND_RANGE) * 255)
  }
  const texture = new THREE.DataTexture(data, n, n, THREE.RGFormat, THREE.UnsignedByteType)
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping
  texture.needsUpdate = true
  return {
    texture,
    texel,
    seaDistance(x, z) {
      const fx = Math.min(n - 1.001, Math.max(0, (x + size / 2) / texel - 0.5))
      const fz = Math.min(n - 1.001, Math.max(0, (z + size / 2) / texel - 0.5))
      const i = Math.floor(fx)
      const j = Math.floor(fz)
      const tx = fx - i
      const tz = fz - j
      const a = seaD[j * n + i]
      const b = seaD[j * n + i + 1]
      const c = seaD[(j + 1) * n + i]
      const d = seaD[(j + 1) * n + i + 1]
      return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz
    },
  }
}
