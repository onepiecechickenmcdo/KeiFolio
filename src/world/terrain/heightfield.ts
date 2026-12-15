import { COAST_CENTER, coastRadius } from '../core/ground-stub.ts'
import { MOUNTAIN, PATH, SITES, STREAM, SUMMIT2 } from '../core/sites.ts'
import type { Ground, StructureId } from '../core/types.ts'
import { fbm2, mix, polyDist, polyLength, ridged, smooth, vnoise } from './noise.ts'

// Pure maths, no three import. The coastline is the core stub's radial R(theta), so site and shell bands agree.

// R(theta) as a lookup table: the same coastline as the core stub, about 10x cheaper per call.
const LUT_N = 2048
const LUT = new Float32Array(LUT_N + 2)
for (let i = 0; i <= LUT_N + 1; i++) LUT[i] = coastRadius((i / LUT_N) * Math.PI * 2 - Math.PI)

/** Signed metres inland of the coast (+ land, - sea). */
export function shoreDist(x: number, z: number): number {
  const dx = x - COAST_CENTER.x
  const dz = z - COAST_CENTER.z
  const f = ((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * LUT_N
  const i = Math.floor(f)
  const r = LUT[i] + (LUT[i + 1] - LUT[i]) * (f - i)
  return r - Math.hypot(dx, dz)
}

/** Lookout ledge: B puts the deck here. */
export const LOOKOUT = { x: -12, z: -17, y: 16 } as const
const SE = { x: 0.406, z: 0.914 } // the mountain falls away faster toward the stream and the path

interface Pad {
  id: StructureId | 'lookout'
  x: number
  z: number
  flat: number // flat radius
  blend: number
  y: number
  /** pad applies only on land (d > 0) */
  landOnly: boolean
}

function beach(d: number): number {
  return d < 0 ? Math.max(-3, -0.4 + 0.18 * d) : d < 9 ? 0.07 * d : 0.63 + 0.05 * (d - 9)
}

/** Base height (sand slope, rolling grass), without mountain, pads, path or stream. */
function baseHeight(x: number, z: number, d: number): number {
  if (d < 0) return beach(d)
  const roll = 0.9 * fbm2(x / 18, z / 18, 5) * smooth(5, 13, d)
  return beach(d) + roll
}

const PEAK_XZ = { x: -18.25, z: -17 } // the summit clearing; PEAK below reads its height
const PEAK_TOP = 24.8 // mountain height above the base ground at the summit

/** Radial ridge and gully field around the summit: 1 on a crest or spur, 0 on a gully floor. Seam-free in the angle. */
function streak(x: number, z: number): number {
  const dx = x - PEAK_XZ.x
  const dz = z - PEAK_XZ.z
  const r = Math.hypot(dx, dz) || 0.001
  const cx = dx / r
  const cz = dz / r
  return 0.65 * ridged(cx * 2.6 + r * 0.025 * cz, cz * 2.6 - r * 0.025 * cx, 31) + 0.35 * ridged(cx * 6.2 - r * 0.05 * cz, cz * 6.2 + r * 0.05 * cx, 37)
}

/** How wet a mountain spot is: 1 in a gully, 0 on a ridge. Zero off the mountain. Vegetation follows this. */
export function gullyness(x: number, z: number): number {
  return Math.max(ravine(x, z), Math.max(0, Math.min(1, 1.9 - streak(x, z) * 2.2)))
}

// Back spurs (degrees around the summit, seen from above with +z = 90): strong ridges with ravines between them.
const SPURS: [number, number][] = [[196, 9], [238, 12], [283, 8], [330, 11]] // centre, half width

/** 0 on a spur crest, 1 on a ravine floor, only on the back of the mountain (zero toward the front). */
function ravine(x: number, z: number): number {
  const dx = x - PEAK_XZ.x
  const dz = z - PEAK_XZ.z
  const rp = Math.hypot(dx, dz) || 0.001
  const bk = smooth(0.35, -0.35, (dx * SE.x + dz * SE.z) / rp)
  if (bk <= 0) return 0
  const th = (Math.atan2(dz, dx) * 180) / Math.PI + 360
  let best = 0
  for (let k = 0; k < SPURS.length; k++) {
    const [c, w] = SPURS[k]
    const t = th + 10 * Math.sin(rp * 0.16 + k * 2.1) + 7 * fbm2(x / 9, z / 9, 71 + k)
    const d = Math.abs(((t - c + 540) % 360) - 180)
    best = Math.max(best, Math.exp(-((d / (w * (1 + 0.25 * Math.sin(rp * 0.3 + k)))) ** 2)))
  }
  return (1 - best) * bk * smooth(2.5, 8, rp)
}

const KNOBS: [number, number, number, number][] = [[-29, -27, 14, 9], [-13, -34, 10, 7]] // rock knobs on the back shoulders: x, z, height, radius

const BANDS: [number, number][] = [[0.2, 3.4], [0.36, 2.6], [0.52, 3.6], [0.68, 3.0], [0.84, 2.4]] // u centre, cliff height

/**
 * Natural mountain: a smooth envelope, then radial spurs and gullies, then cliff bands that fade in and out in patches
 * at uneven heights (never a full ring), then a crowned summit and a lower second summit.
 */
function mountainRaw(x: number, z: number): number {
  if (Math.abs(x - MOUNTAIN.x) > 36 || Math.abs(z - MOUNTAIN.z) > 36) return 0
  const dx = x - MOUNTAIN.x
  const dz = z - MOUNTAIN.z
  const r = Math.hypot(dx, dz)
  if (r > 31 && Math.abs(x - SUMMIT2.x) + Math.abs(z - SUMMIT2.z) > 16) return 0 // outside every ledge and the skirt
  const c = r > 0.001 ? Math.max(0, (dx * SE.x + dz * SE.z) / r) : 0
  const wob = 2.6 * fbm2(x / 8, z / 8, 21) + 1.6 * (ridged(x / 6, z / 6, 11) - 0.5)
  const ang = r > 0.001 ? fbm2(dx / r * 1.6 + 5, dz / r * 1.6, 61, 2) : 0 // spurs and bays in the outline
  const bkw = smooth(0.2, -0.5, c)
  const reff = r * (1 + 0.4 * c + (1.1 + 0.5 * bkw) * ang) + wob
  const u = Math.min(1, (26 - reff) / 22)
  let h = u > 0 ? PEAK_TOP * (1 - Math.pow(1 - u, 1.6)) * smooth(0, 0.4, u) ** 2 : 0 // a gentle foot, then the climb
  const w = smooth(0.1, 0.4, u) * (1 - smooth(0.88, 1.0, u))
  h += (streak(x, z) - 0.62) * 19 * w
  h *= 1 - 0.74 * ravine(x, z)
  for (let k = 0; k < BANDS.length; k++) {
    const [uc, a] = BANDS[k]
    const uw = u + 0.08 * fbm2(x / 10, z / 10, 41 + k)
    const m = smooth(0.42, 0.62, vnoise(x / 7 + k * 13, z / 7, 51 + k))
    h += a * m * (smooth(uc - 0.018, uc + 0.018, uw) - smooth(uc - 0.1, uc + 0.1, uw))
  }
  const rp = Math.hypot(x - PEAK_XZ.x, z - PEAK_XZ.z)
  h = Math.min(h, PEAK_TOP - 0.6 * Math.max(0, rp - 1.5)) // the summit is the single highest point
  h = Math.max(h, (PEAK_TOP - 0.8 * Math.max(0, rp - 1.5)) * (1 - smooth(3, 6, rp))) // and has a solid crown
  const r2 = Math.hypot(x - SUMMIT2.x, z - SUMMIT2.z) + wob * 0.5
  h = Math.min(h, 19.6 + 0.6 * Math.max(0, r2 - 4)) // second summit stays below the first
  const h2 = (15 + 5.4 * smooth(6.2, 4.2, r2)) * (1 - smooth(5.5, 10, r2)) ** 2 // a rounded second summit, no cut-off edge
  let hk = 0
  for (const [kx, kz, kh, kr] of KNOBS) {
    const rk = Math.hypot(x - kx, z - kz) + wob * 0.6
    hk = Math.max(hk, kh * (1 - smooth(kr * 0.3, kr, rk)) ** 2 * (0.85 + 0.3 * vnoise(x / 3, z / 3, 83)))
  }
  return Math.max(h, h2, hk)
}

const pads: Pad[] = (Object.keys(SITES) as StructureId[]).map((id) => ({
  id,
  x: SITES[id].x,
  z: SITES[id].z,
  flat: SITES[id].footprint,
  blend: 4,
  y: NaN,
  landOnly: id === 'ferry' || id === 'lifeguard' || id === 'weather',
}))
pads.push({ id: 'lookout', x: LOOKOUT.x, z: LOOKOUT.z, flat: 3.2, blend: 3, y: LOOKOUT.y, landOnly: false })

const PATH_MAIN = PATH
const SPUR = PATH[2]
const SPUR_LEN = polyLength(SPUR)
const STREAM_LEN = polyLength(STREAM)

function spurHeight(s: number): number {
  const a = 3
  return LOOKOUT.y * Math.min(1, Math.max(0, (s - a) / (SPUR_LEN - a)))
}

/** Raw height with mountain, but no pads, path or stream. */
function rawHeight(x: number, z: number): number {
  const d = shoreDist(x, z)
  let h = baseHeight(x, z, d)
  if (d > 0) h += mountainRaw(x, z) * smooth(4, 12, d)
  return h
}

// Stream bed profile: heights at the polyline vertices, always descending.
const streamY: number[] = (() => {
  const y: number[] = [LOOKOUT.y - 0.2, LOOKOUT.y - 1.2]
  const raw2 = rawHeight(STREAM[2][0], STREAM[2][1])
  y.push(Math.max(3, Math.min(raw2, 5)) - 0.2) // plunge pool
  for (let i = 3; i < STREAM.length; i++) {
    const r = i === STREAM.length - 1 ? 0.04 : rawHeight(STREAM[i][0], STREAM[i][1]) - 0.45
    y.push(Math.min(r, y[i - 1] - (i === 3 ? 0.7 : 0.35))) // the first step clears the pool basin
  }
  return y
})()

export function streamBed(s: number): number {
  let acc = 0
  for (let i = 0; i + 1 < STREAM.length; i++) {
    const len = Math.hypot(STREAM[i + 1][0] - STREAM[i][0], STREAM[i + 1][1] - STREAM[i][1])
    if (s <= acc + len) {
      const t = (s - acc) / len
      // the fall segment stays level at the lip, drops steeply, then eases into the pool
      return mix(streamY[i], streamY[i + 1], i === 1 ? smooth(0.1, 0.92, t) : t)
    }
    acc += len
  }
  return streamY[streamY.length - 1]
}
export { STREAM_LEN }

/** Summit clearing: a flat, standable top about 3 m across, left free for a figure. */
export const PEAK = { x: -18.25, z: -17, y: 0 }
PEAK.y = rawHeight(PEAK.x, PEAK.z) - 0.1

/** Plunge pool: irregular outline R(theta), open toward the outflow stream. */
const OUT_DIR = Math.atan2(STREAM[3][1] - STREAM[2][1], STREAM[3][0] - STREAM[2][0])
export const POOL = {
  x: STREAM[2][0],
  z: STREAM[2][1],
  y: streamY[2],
  outDir: OUT_DIR,
  radius(th: number): number {
    return 2.5 * (1 + 0.22 * Math.sin(3 * th + 1.3) + 0.11 * Math.sin(5 * th + 0.4)) + 0.9 * Math.max(0, Math.cos(th - OUT_DIR))
  },
}
const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

function padWeight(p: Pad, x: number, z: number): number {
  const r = Math.hypot(x - p.x, z - p.z)
  return 1 - smooth(p.flat, p.flat + p.blend, r)
}

function rawCentre(p: Pad): number {
  const d = shoreDist(p.x, p.z)
  let y = baseHeight(p.x, p.z, d)
  if (p.id === 'weather') y += 0.9 // the dune top
  return Math.max(0.12, y)
}
for (const p of pads) if (p.id !== 'lookout') p.y = rawCentre(p)

export const PADS: readonly Pad[] = pads

function bbox(lines: readonly (readonly (readonly number[])[])[], m: number) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const l of lines) for (const p of l) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]) }
  return { x0: x0 - m, x1: x1 + m, z0: z0 - m, z1: z1 + m }
}
const inBox = (b: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1
const PATH_BOX = bbox(PATH_MAIN, 8)
const STREAM_BOX = bbox([STREAM], 8)
const SPUR_BOX = bbox([SPUR], 9)

/** Distance to the nearest worn path (0 inside a zone: zones are not lowered). */
export function pathDistance(x: number, z: number): number {
  if (!inBox(PATH_BOX, x, z)) return 99
  let best = Infinity
  for (const line of PATH_MAIN) best = Math.min(best, polyDist(x, z, line).d)
  return best
}

export function streamDistance(x: number, z: number): number {
  if (!inBox(STREAM_BOX, x, z)) return 99
  return polyDist(x, z, STREAM).d
}

export function padWeightAt(x: number, z: number): number {
  let w = 0
  for (const p of pads) w = Math.max(w, padWeight(p, x, z))
  return w
}

function heightAt(x: number, z: number): number {
  const d = shoreDist(x, z)
  let h = rawHeight(x, z)
  if (d > 0 && inBox(SPUR_BOX, x, z)) {
    // Spur under the switchback path up to the lookout.
    const sp = polyDist(x, z, SPUR)
    if (sp.d < 7) {
      const ts = spurHeight(sp.s)
      const w = smooth(7, 2.2, sp.d)
      if (ts > h) h = mix(h, ts, w)
      h = mix(h, ts - 0.12, 1 - smooth(1.0, 1.9, sp.d))
    }
  }
  let padW = 0
  for (const p of pads) {
    const w = padWeight(p, x, z)
    if (w <= 0) continue
    if (p.landOnly && d <= 0) continue
    h = mix(h, p.y, w)
    padW = Math.max(padW, w)
  }
  const peakR = Math.hypot(x - PEAK.x, z - PEAK.z)
  if (peakR < 3.6) h = mix(h, PEAK.y, 1 - smooth(1.6, 3.6, peakR))
  if (d > 0) {
    if (inBox(STREAM_BOX, x, z)) {
      const st = polyDist(x, z, STREAM)
      if (st.d < 3.4) h = mix(h, streamBed(st.s), (1 - smooth(0.9, 3.4, st.d)) * (1 - padW))
    }
    const px = x - POOL.x
    const pz = z - POOL.z
    if (px * px + pz * pz < 64) {
      const pr = Math.hypot(px, pz)
      const th = Math.atan2(pz, px)
      const R = POOL.radius(th)
      const gap = smooth(0.8, 0.25, angDiff(th, POOL.outDir)) // 1 along the outflow
      const inner = POOL.y - 0.35 * Math.max(0, 1 - (pr / R) ** 2)
      const target = mix(inner, Math.max(h, POOL.y + 0.5), smooth(R - 0.2, R + 1.0, pr) * (1 - gap))
      h = mix(h, target, (1 - smooth(R + 0.8, R + 2.2, pr)) * (1 - padW))
    }
    const pd = pathDistance(x, z)
    if (pd < 1.9 && sp0(x, z)) h -= 0.12 * (1 - smooth(0.7, 1.9, pd)) * (1 - padW)
  }
  return h
}

// The spur already shapes its own path bed; the other paths are lowered 0.12 m.
function sp0(x: number, z: number): boolean {
  return polyDist(x, z, SPUR).d > 2.2
}

export function createGround(): Ground {
  return { size: 120, heightAt, shoreDistance: shoreDist }
}

export { rawHeight, mountainRaw, spurHeight, SPUR_LEN }
