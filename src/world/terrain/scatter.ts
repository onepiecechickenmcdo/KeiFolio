import { COAST_CENTER, coastRadius } from '../core/ground-stub.ts'
import { PATH, PIER, SEA_STACKS, SHELLS, SITES, STREAM } from '../core/sites.ts'
import type { Ground } from '../core/types.ts'
import { gullyness, LOOKOUT, PEAK, pathDistance, streamDistance } from './heightfield.ts'
import { polyAt, polyDist, polyLength, segDist } from './noise.ts'

// Pure placement (no three import). Every kind of thing is placed once here, so tests can check
// zones and counts without building meshes.

export interface Item {
  x: number
  y: number
  z: number
  s: number
  yaw: number
  /** kind-specific variant or colour index */
  v: number
}

export interface Route {
  pts: [number, number][]
  len: number
  speed: number
  /** start arc length */
  s0: number
  swing: number
}

export interface BeachPerson {
  kind: 'swimmer' | 'sunbather' | 'sitter' | 'kid' | 'beachcomber' | 'fisher'
  x: number
  y: number
  z: number
  yaw: number
  v: number
}

export interface Plan {
  palms: Item[]
  palmettos: Item[]
  bushes: Item[]
  trees: Item[]
  bananas: Item[]
  bamboo: Item[]
  tufts: Item[]
  dune: Item[]
  flowers: Item[]
  pebbles: Item[]
  stones: Item[]
  boulders: Item[]
  outcrops: Item[][]
  stacks: { x: number; z: number; h: number; arch: boolean; cap: boolean; nest: boolean; foot: Item[] }[]
  pools: { x: number; y: number; z: number; r: number; dots: { x: number; z: number; kind: 'star' | 'anemone'; v: number }[]; crab: boolean }[]
  driftwood: { x: number; y: number; z: number; yaw: number; len: number }[]
  cairns: Item[]
  edging: Item[]
  cave: { x: number; y: number; z: number; yaw: number } | null
  jetty: { x: number; z: number; yaw: number }
  walkers: Route[]
  beachPeople: BeachPerson[]
  goats: { x: number; y: number; z: number; yaw: number }[]
  buoys: { x: number; z: number; kind: 'can' | 'cone' | 'mooring' }[]
  counts: Record<string, number>
}

interface Disc {
  x: number
  z: number
  r: number
}

const ZONES = (Object.values(SITES) as { x: number; z: number; footprint: number }[]).map((s) => ({ x: s.x, z: s.z, r: s.footprint }))
ZONES.push({ x: PEAK.x, z: PEAK.z, r: 2.2 }) // summit clearing

export function zoneClearance(x: number, z: number): number {
  let m = Infinity
  for (const s of ZONES) m = Math.min(m, Math.hypot(x - s.x, z - s.z) - s.r)
  return m
}

// The pytest and PostgreSQL logos left the beach; their spots stay clear so the scenery keeps the layout it was tuned with.
const KEEP_CLEAR = [...SHELLS, { x: 6.41, z: 30.03 }, { x: 12.85, z: 28.56 }]

function shellClearance(x: number, z: number): number {
  let m = Infinity
  for (const s of KEEP_CLEAR) m = Math.min(m, Math.hypot(x - s.x, z - s.z))
  return m
}

function coastPoint(thetaDeg: number, d: number): { x: number; z: number } {
  const th = (thetaDeg * Math.PI) / 180
  const r = coastRadius(th) - d
  return { x: COAST_CENTER.x + Math.cos(th) * r, z: COAST_CENTER.z + Math.sin(th) * r }
}

class Grid {
  private cell = 3
  private m = new Map<number, Disc[]>()
  private key(i: number, j: number) {
    return (i + 512) * 1024 + (j + 512)
  }
  ok(x: number, z: number, r: number): boolean {
    const i0 = Math.floor((x - r - 2) / this.cell)
    const i1 = Math.floor((x + r + 2) / this.cell)
    const j0 = Math.floor((z - r - 2) / this.cell)
    const j1 = Math.floor((z + r + 2) / this.cell)
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        const l = this.m.get(this.key(i, j))
        if (l) for (const o of l) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false
      }
    return true
  }
  add(x: number, z: number, r: number): void {
    const k = this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))
    const l = this.m.get(k)
    if (l) l.push({ x, z, r })
    else this.m.set(k, [{ x, z, r }])
  }
}

export function buildPlan(ground: Ground, rngOf: (seed: number) => () => number): Plan {
  const grid = new Grid()
  // Cached 1 m height grid for the many height and slope probes (items still get exact y at placement).
  const HS = 1.5 // height grid spacing
  const GX = Math.ceil(102 / HS) + 1
  const GZ = Math.ceil(98 / HS) + 1
  const G0 = -53
  const GZ0 = -51
  const hg = new Float32Array(GX * GZ)
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) hg[j * GX + i] = ground.heightAt(G0 + i * HS, GZ0 + j * HS)
  const hc = (x: number, z: number) => {
    const fx = Math.min(GX - 1.001, Math.max(0, (x - G0) / HS))
    const fz = Math.min(GZ - 1.001, Math.max(0, (z - GZ0) / HS))
    const i = Math.floor(fx)
    const j = Math.floor(fz)
    const tx = fx - i
    const tz = fz - j
    const a = hg[j * GX + i]
    const b = hg[j * GX + i + 1]
    const c = hg[(j + 1) * GX + i]
    const d = hg[(j + 1) * GX + i + 1]
    return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz
  }
  const h = hc
  // Cached 1 m fields (bilinear) for the many rejection tests; zones stay exact.
  const mk = (f: (x: number, z: number) => number) => {
    const S = 2 // distance-like fields are 1-Lipschitz, so a 2 m grid with bilinear lookup is accurate enough
    const nx = Math.ceil(102 / S) + 1
    const nz = Math.ceil(98 / S) + 1
    const a = new Float32Array(nx * nz)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = f(G0 + i * S, GZ0 + j * S)
    return (x: number, z: number) => {
      const fx = Math.min(nx - 1.001, Math.max(0, (x - G0) / S))
      const fz = Math.min(nz - 1.001, Math.max(0, (z - GZ0) / S))
      const i = Math.floor(fx)
      const j = Math.floor(fz)
      const tx = fx - i
      const tz = fz - j
      return (a[j * nx + i] * (1 - tx) + a[j * nx + i + 1] * tx) * (1 - tz) + (a[(j + 1) * nx + i] * (1 - tx) + a[(j + 1) * nx + i + 1] * tx) * tz
    }
  }
  const dist = mk((x, z) => ground.shoreDistance(x, z))
  const pathC = mk(pathDistance)
  const streamC = mk(streamDistance)
  const shellC = mk(shellClearance)
  const pierC = mk((x, z) => segDist(x, z, PIER.root[0], PIER.root[1], PIER.head[0], PIER.head[1]).d)
  const slope = (x: number, z: number) => Math.hypot(hc(x + 1.2, z) - hc(x - 1.2, z), hc(x, z + 1.2) - hc(x, z - 1.2)) / 2.4
  const fineSlope = (x: number, z: number) => Math.hypot(ground.heightAt(x + 0.5, z) - ground.heightAt(x - 0.5, z), ground.heightAt(x, z + 0.5) - ground.heightAt(x, z - 0.5))
  const lookoutD = (x: number, z: number) => Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z)
  /** Common land test for vegetation and rocks: outside zones, off paths, off the stream. */
  const clear = (x: number, z: number, o: { zone?: number; path?: number; stream?: number; shell?: number } = {}) => {
    if (Math.abs(x) > 54 || Math.abs(z) > 54) return false
    if (zoneClearance(x, z) < (o.zone ?? 1.6)) return false
    if (lookoutD(x, z) < 4.5) return false
    if (pathC(x, z) < (o.path ?? 1.8)) return false
    if (streamC(x, z) < (o.stream ?? 2.2)) return false
    if (shellC(x, z) < (o.shell ?? 2.2)) return false
    if (pierC(x, z) < 4) return false
    return true
  }
  /** Foot of a cliff: gentle ground here, with ground at least 2.5 m higher within 3.5 m. Scree and boulders belong here. */
  const belowCliff = (x: number, z: number) => {
    if (slope(x, z) > 1.0) return false
    const y0 = hc(x, z)
    for (let i = 0; i < 8; i++) if (hc(x + Math.cos(i * 0.785) * 4.5, z + Math.sin(i * 0.785) * 4.5) - y0 > 2.0) return true
    return false
  }
  // The lifeguard's beach: sunbathers lie near it and swimmers stay inside the buoy lane marked off it.
  const LG = (Math.atan2(SITES.lifeguard.z - COAST_CENTER.z, SITES.lifeguard.x - COAST_CENTER.x) * 180) / Math.PI
  const item = (x: number, z: number, s: number, yaw: number, v = 0): Item => ({ x, y: hc(x, z), z, s, yaw, v })

  const plan: Plan = {
    palms: [], palmettos: [], bushes: [], trees: [], bananas: [], bamboo: [], tufts: [], dune: [], flowers: [], pebbles: [], stones: [],
    boulders: [], outcrops: [], stacks: [], pools: [], driftwood: [], cairns: [], edging: [], cave: null,
    jetty: { x: 0, z: 0, yaw: 0 }, walkers: [], beachPeople: [], goats: [], buoys: [], counts: {},
  }

  const tryPlace = (rng: () => number, n: number, pick: () => { x: number; z: number }, ok: (x: number, z: number) => boolean, r: number): { x: number; z: number } | null => {
    for (let i = 0; i < n; i++) {
      const p = pick()
      if (!ok(p.x, p.z)) continue
      if (!grid.ok(p.x, p.z, r)) continue
      grid.add(p.x, p.z, r)
      void rng
      return p
    }
    return null
  }
  const around = (rng: () => number, cx: number, cz: number, r0: number, r1: number) => () => {
    const a = rng() * Math.PI * 2
    const r = r0 + (r1 - r0) * Math.sqrt(rng())
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }
  }
  const anywhere = (rng: () => number) => () => ({ x: -52 + rng() * 100, z: -50 + rng() * 100 })

  // ---- Jetty on the cove's east arm: 5 rocks running out to sea, one fisher on the last.
  {
    const rng = rngOf(111)
    let best = coastPoint(80, 1)
    for (let a = 96; a >= 60; a -= 2) {
      const c = coastPoint(a, 1)
      if (zoneClearance(c.x, c.z) > 6 && shellClearance(c.x, c.z) > 4) {
        best = c
        break
      }
    }
    const th = Math.atan2(best.z - COAST_CENTER.z, best.x - COAST_CENTER.x)
    plan.jetty = { x: best.x, z: best.z, yaw: th }
    for (let i = 0; i < 5; i++) {
      const r = 0.6 + i * 1.45
      const x = best.x + Math.cos(th) * r + (rng() - 0.5) * 0.5
      const z = best.z + Math.sin(th) * r + (rng() - 0.5) * 0.5
      grid.add(x, z, 1.1)
      plan.stones.push({ x, y: Math.max(0, h(x, z)), z, s: 1.3 - i * 0.08, yaw: rng() * 6.28, v: 100 + i })
    }
  }

  // ---- Beach people (8): 2 swimmers, jetty fisher, 2 sunbathers, sitter, kid, beachcomber.
  {
    const rng = rngOf(141)
    const spots: { kind: BeachPerson['kind']; t: number; d: number }[] = [
      { kind: 'swimmer', t: LG - 3, d: -5 }, // inside the swim lane off the lifeguard
      { kind: 'swimmer', t: LG + 4, d: -7 },
      { kind: 'sunbather', t: LG - 8, d: 3.2 }, // on towels, within the lifeguard's sight
      { kind: 'sunbather', t: LG + 9, d: 3.4 },
      { kind: 'sitter', t: (Math.atan2(SITES.firstaid.z - COAST_CENTER.z, SITES.firstaid.x - COAST_CENTER.x) * 180) / Math.PI, d: 3.0 }, // beside the first-aid post
      { kind: 'kid', t: LG + 15, d: 2.6 }, // builds a sandcastle near the sunbathers
      { kind: 'beachcomber', t: 60, d: 2.2 }, // strandline beside the shell coast
    ]
    for (const sp of spots) {
      for (let k = 0; k < 40; k++) {
        const swim = sp.kind === 'swimmer'
        const a = swim ? sp.t : sp.t + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.2
        const c = coastPoint(a, swim ? sp.d - (k % 5) : sp.d)
        const need = swim ? 1.5 : 4
        if (zoneClearance(c.x, c.z) < need || shellClearance(c.x, c.z) < 3.2 || !grid.ok(c.x, c.z, 0.9)) continue
        grid.add(c.x, c.z, 0.9)
        const th = (a * Math.PI) / 180
        const yaw = Math.atan2(Math.cos(th), Math.sin(th)) // face the sea (outward from C)
        plan.beachPeople.push({ kind: sp.kind, x: c.x, y: h(c.x, c.z), z: c.z, yaw: yaw + (rng() - 0.5) * 0.5, v: (rng() * 3) | 0 })
        break
      }
    }
    // the fisher stands on the capstone of the outermost jetty stone (top y 0.9), facing out to sea
    const tip = plan.stones.find((q) => q.v === 104)!
    const j = plan.jetty
    plan.beachPeople.push({ kind: 'fisher', x: tip.x, y: 0.9, z: tip.z, yaw: Math.atan2(Math.cos(j.yaw), Math.sin(j.yaw)), v: 1 })
  }

  // ---- Shrub clumps (4) beside the paths: 3 to 5 bushes of different sizes in an irregular huddle, never a line.
  {
    const rng = rngOf(131)
    for (let k = 0; k < 4; k++) {
      for (let tries = 0; tries < 6000; tries++) {
        const line = PATH[tries < 3000 ? [1, 0, 0, 1][k] : 0]
        const q = polyAt(line, rng() * polyLength(line))
        const side = rng() < 0.5 ? -1 : 1
        const off = 2.6 + rng() * 2.2
        const cx = q.x - q.dz * off * side
        const cz = q.z + q.dx * off * side
        if (zoneClearance(cx, cz) < 2 || dist(cx, cz) < 5 || slope(cx, cz) > 0.75 || !grid.ok(cx, cz, 1.2)) continue
        if (plan.bushes.some((e) => Math.hypot(e.x - cx, e.z - cz) < 5)) continue
        const n = 3 + ((rng() * 3) | 0)
        let placed = 0
        for (let i = 0; i < n * 6 && placed < n; i++) {
          const a = rng() * 6.28
          const r = rng() * 1.5
          const x = cx + Math.cos(a) * r
          const z = cz + Math.sin(a) * r
          if (zoneClearance(x, z) < 1.2 || dist(x, z) < 3 || slope(x, z) > 1 || pathDistance(x, z) < 1.8 || !grid.ok(x, z, 0.4)) continue
          grid.add(x, z, 0.5)
          plan.bushes.push(item(x, z, 0.7 + rng() * 1.3, rng() * 6.28, (rng() * 2) | 0))
          placed++
        }
        if (placed >= 3) break
      }
    }
  }

  // ---- Driftwood (5), cairns (5), cave, edging stones.
  {
    const rng = rngOf(117)
    const dts = [-160, -70, -20, 50, 130]
    for (const t of dts) {
      for (let k = 0; k < 20; k++) {
        const a = t + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3
        const c = coastPoint(a, 2.6 + rng() * 1.2)
        if (zoneClearance(c.x, c.z) < 3.5 || shellClearance(c.x, c.z) < 3 || !grid.ok(c.x, c.z, 1.3)) continue
        grid.add(c.x, c.z, 1.3)
        plan.driftwood.push({ x: c.x, y: h(c.x, c.z), z: c.z, yaw: rng() * 3.14, len: 1.6 + rng() * 1.2 })
        break
      }
    }
    const spur = PATH[2]
    const L = polyLength(spur)
    for (let i = 0; i < 5; i++) {
      for (let s = L * (0.16 + i * 0.17); s < L; s += 0.7) {
        const p = polyAt(spur, s)
        const side = i % 2 ? 1 : -1
        const x = p.x - p.dz * 1.9 * side
        const z = p.z + p.dx * 1.9 * side
        if (zoneClearance(x, z) < 2 || lookoutD(x, z) < 3.5) continue
        grid.add(x, z, 0.8)
        plan.cairns.push(item(x, z, 0.8 + rng() * 0.25, rng() * 6.28, i))
        break
      }
    }
    // path edging: stones on both sides, denser on curves
    for (const line of PATH) {
      const len = polyLength(line)
      for (let s = 0.6; s < len; s += 1.4 + rng() * 2.9) {
        const p = polyAt(line, s)
        const q = polyAt(line, s + 1.2)
        const curve = Math.abs(p.dx * q.dz - p.dz * q.dx) > 0.12
        for (const side of [-1, 1]) {
          if (!curve && rng() < 0.45) continue
          const off = 1.25 + rng() * 0.45
          const x = p.x - p.dz * off * side + (rng() - 0.5) * 0.3
          const z = p.z + p.dx * off * side + (rng() - 0.5) * 0.3
          if (zoneClearance(x, z) < 0.6 || dist(x, z) < 1 || lookoutD(x, z) < 3.3 || streamDistance(x, z) < 1.6) continue
          if (segDist(x, z, PIER.root[0], PIER.root[1], PIER.head[0], PIER.head[1]).d < 3) continue
          plan.edging.push(item(x, z, 0.16 + rng() * 0.1, rng() * 6.28, (rng() * 3) | 0))
        }
      }
    }
    // cave: a cliff foot on the mountain that faces the camera side
    let best = -Infinity
    for (let i = 0; i < 1500; i++) {
      const x = -45 + rng() * 40
      const z = -40 + rng() * 40
      const d0 = dist(x, z)
      if (d0 < 6 || !clear(x, z, { zone: 3, path: 3, stream: 3 })) continue
      const hh = h(x, z)
      if (hh < 3 || hh > 9) continue
      const gx = (h(x + 0.6, z) - h(x - 0.6, z)) / 1.2
      const gz = (h(x, z + 0.6) - h(x, z - 0.6)) / 1.2
      const sl = Math.hypot(gx, gz)
      if (sl < 1.2) continue
      const facing = (-gx - gz) / sl // downhill toward +x,+z faces the camera
      const score = facing - Math.abs(hh - 5) * 0.05
      if (score > best) {
        best = score
        plan.cave = { x, y: hh, z, yaw: Math.atan2(-gx, -gz) }
      }
    }
  }

  // ---- Coastal outcrops: 6 clusters, half in the water.
  {
    const rng = rngOf(103)
    const angles = [-172, -75, -12, 28, 60, 148]
    for (const a0 of angles) {
      let placed = false
      for (let k = 0; k < 40 && !placed; k++) {
        const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3
        const c = coastPoint(a, -0.4)
        if (Math.abs(c.x) > 52 || Math.abs(c.z) > 52) continue
        if (zoneClearance(c.x, c.z) < 7 || shellClearance(c.x, c.z) < 6) continue
        if (segDist(c.x, c.z, PIER.root[0], PIER.root[1], PIER.head[0], PIER.head[1]).d < 8) continue
        const cluster: Item[] = []
        const n = 6
        for (let i = 0; i < n && cluster.length < 4; i++) {
          const q = tryPlace(
            rng,
            30,
            around(rng, c.x, c.z, 0, 6.5),
            (x, z) => dist(x, z) > -4.5 && dist(x, z) < 3 && zoneClearance(x, z) > 3 && shellClearance(x, z) > 3,
            i === 0 ? 1.1 : 0.8,
          )
          if (q) cluster.push({ x: q.x, y: 0, z: q.z, s: (i === 0 ? 2.4 : 1.5) + rng() * 0.9, yaw: rng() * 6.28, v: i })
        }
        if (cluster.length >= 3) {
          for (const r of cluster) r.y = Math.max(0, h(r.x, r.z))
          plan.outcrops.push(cluster)
          placed = true
        }
      }
    }
  }

  // ---- Tide pools: rock pools on the shelf beside a coastal outcrop, right at the waterline.
  {
    const rng = rngOf(109)
    plan.outcrops.forEach((cl, idx) => {
      if (plan.pools.length >= 3) return
      for (let k = 0; k < 80; k++) {
        const big = cl[k % cl.length]
        const a = rng() * 6.283
        const rr = big.s + 0.9 + rng() * 2.2
        const x = big.x + Math.cos(a) * rr
        const z = big.z + Math.sin(a) * rr
        const d0 = dist(x, z)
        if (d0 < 0.1 || d0 > 3.2 || zoneClearance(x, z) < 4 || shellClearance(x, z) < 4.5 || !grid.ok(x, z, 1.8)) continue
        grid.add(x, z, 1.8)
        const r = 0.7 + rng() * 0.4
        const dots: Plan['pools'][number]['dots'] = []
        const nd = 2 + ((rng() * 3) | 0)
        for (let i = 0; i < nd; i++) {
          const ang = (i / nd) * 6.28 + rng()
          dots.push({ x: x + Math.cos(ang) * r * 0.45, z: z + Math.sin(ang) * r * 0.45, kind: i % 3 === 2 ? 'anemone' : 'star', v: i })
        }
        let top = -Infinity
        for (let i = 0; i < 8; i++) top = Math.max(top, h(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r))
        plan.pools.push({ x, y: Math.max(top, h(x, z), 0.12) + 0.03, z, r, dots, crab: idx === 0 })
        return
      }
    })
  }

  // ---- Sea stacks (positions from sites.ts).
  {
    const rng = rngOf(107)
    const heights = [9, 6, 7, 4, 3]
    SEA_STACKS.forEach(([x, z], i) => {
      const foot: Item[] = []
      const n = 2 + ((rng() * 2) | 0)
      for (let k = 0; k < n; k++) {
        const a = rng() * 6.28
        const r = 2.6 + rng() * 1.2
        foot.push({ x: x + Math.cos(a) * r, y: 0, z: z + Math.sin(a) * r, s: 0.9 + rng() * 0.9, yaw: rng() * 6.28, v: k })
      }
      plan.stacks.push({ x, z, h: heights[i % 5], arch: i === 0, cap: i === 1 || i === 2, nest: i === 2, foot })
    })
  }

  // ---- Boulder fields on the mountain (3 patches) and the rocks that go with them.
  {
    const rng = rngOf(101)
    const centres = [
      { x: -36, z: -14, n: 13 }, // foot left
      { x: -15, z: -8, n: 14 }, // ledge 1 shoulder
      { x: -15, z: -26, n: 13 }, // saddle
      { x: -33, z: -29, n: 9 }, // scree fans below the back ravines
      { x: -24, z: -35, n: 9 },
      { x: -11, z: -36, n: 8 },
    ]
    for (const c of centres)
      for (let i = 0; i < c.n; i++) {
        const p = tryPlace(
          rng,
          400,
          around(rng, c.x, c.z, 0, 17),
          (x, z) => dist(x, z) > 2 && belowCliff(x, z) && clear(x, z, { zone: 2, path: 2.2 }), // scree at the foot of a cliff
          1.5,
        )
        if (!p) continue
        plan.boulders.push(item(p.x, p.z, 1.5 + rng() * 1.5, rng() * 6.28, (rng() * 3) | 0))
      }
    for (const b of plan.boulders) {
      const n = 2 + ((rng() * 3) | 0)
      for (let k = 0; k < n; k++) {
        const a = rng() * 6.28
        const r = b.s * 0.9 + 0.3 + rng() * 0.8
        const x = b.x + Math.cos(a) * r
        const z = b.z + Math.sin(a) * r
        if (clear(x, z, { zone: 2, path: 1.4 }) && grid.ok(x, z, 0.25)) {
          grid.add(x, z, 0.25)
          plan.pebbles.push(item(x, z, 0.2 + rng() * 0.2, rng() * 6.28, (rng() * 3) | 0))
        }
      }
    }
  }

  // ---- Stones (80): shore, mountain foot, stream banks.
  {
    const rng = rngOf(113)
    // stream banks every ~3 m
    const L = polyLength(STREAM)
    for (let s = 3.5; s < L - 4; s += 2.2 + rng() * 3.4) {
      const p = polyAt(STREAM, s)
      const side = rng() < 0.5 ? 1 : -1
      const off = 1.4 + rng() * 0.9
      const x = p.x - p.dz * off * side
      const z = p.z + p.dx * off * side
      if (dist(x, z) > 1 && zoneClearance(x, z) > 1.5 && grid.ok(x, z, 0.5)) {
        grid.add(x, z, 0.5)
        plan.stones.push(item(x, z, 0.6 + rng() * 0.4, rng() * 6.28, (rng() * 3) | 0))
      }
    }
    let guard = 0
    while (plan.stones.length < 47 && guard++ < 4000) {
      const shore = rng() < 0.45
      // inland stones sit along a path edge or a stream bank, or at a cliff foot; shore stones sit at the waterline
      const inland = (): { x: number; z: number } => {
        const m = rng()
        if (m < 0.4) {
          const line = PATH[(rng() * 3) | 0]
          const q = polyAt(line, rng() * polyLength(line))
          const sd = rng() < 0.5 ? -1 : 1
          return { x: q.x - q.dz * (1.9 + rng()) * sd, z: q.z + q.dx * (1.9 + rng()) * sd }
        }
        if (m < 0.7) {
          const q = polyAt(STREAM, rng() * L)
          const sd = rng() < 0.5 ? -1 : 1
          return { x: q.x - q.dz * (1.6 + rng()) * sd, z: q.z + q.dx * (1.6 + rng()) * sd }
        }
        return { x: -48 + rng() * 44, z: -40 + rng() * 40 }
      }
      const p = shore ? coastPoint(-180 + rng() * 360, 0.3 + rng() * 2) : inland()
      if (!shore && (dist(p.x, p.z) < 4 || slope(p.x, p.z) > 1.0 || (streamC(p.x, p.z) > 4 && pathC(p.x, p.z) > 3.5 && !belowCliff(p.x, p.z)))) continue
      if (!clear(p.x, p.z, { zone: 2, path: 1.6 }) || !grid.ok(p.x, p.z, 1.0)) continue
      grid.add(p.x, p.z, 1.0)
      const st = item(p.x, p.z, 0.6 + rng() * 0.6, rng() * 6.28, (rng() * 3) | 0)
      plan.stones.push(st)
      const n = 1 + ((rng() * 3) | 0)
      for (let k = 0; k < n; k++) {
        const a = rng() * 6.28
        const x = st.x + Math.cos(a) * (st.s + 0.3)
        const z = st.z + Math.sin(a) * (st.s + 0.3)
        if (clear(x, z, { zone: 2, path: 1.2 }) && grid.ok(x, z, 0.25)) {
          grid.add(x, z, 0.25)
          plan.pebbles.push(item(x, z, 0.2 + rng() * 0.2, rng() * 6.28, (rng() * 3) | 0))
        }
      }
    }
    // Loose pebbles on the beach and along path edges up to 210.
    guard = 0
    while (plan.pebbles.length < 143 && guard++ < 6000) {
      // loose pebbles drift in around the driftwood, the stones and the path edge, never evenly sprinkled
      const beach = rng() < 0.6
      const anchors = [...plan.driftwood, ...plan.stones]
      const an = anchors[(rng() * anchors.length) | 0]
      const aa = rng() * 6.28
      const ar = 0.8 + rng() * 1.8
      const p = beach ? { x: an.x + Math.cos(aa) * ar, z: an.z + Math.sin(aa) * ar } : { x: -52 + rng() * 100, z: -50 + rng() * 100 }
      if (beach && dist(p.x, p.z) < 0.3) continue
      if (!beach && (pathDistance(p.x, p.z) > 3.2 || dist(p.x, p.z) < 3)) continue
      if (!clear(p.x, p.z, { zone: 2, path: 0.9, shell: 1.5 }) || !grid.ok(p.x, p.z, 0.2)) continue
      grid.add(p.x, p.z, 0.2)
      plan.pebbles.push(item(p.x, p.z, 0.2 + rng() * 0.2, rng() * 6.28, (rng() * 3) | 0))
    }
  }

  // ---- Palms (34), palmettos (16).
  {
    const rng = rngOf(121)
    const palmOk = (x: number, z: number) => {
      const d = dist(x, z)
      return d > 3.0 && d < 13 && h(x, z) < 3.2 && slope(x, z) < 0.6 && clear(x, z, { zone: 2.2, path: 2.4, shell: 2.4 })
    }
    const lean = (x: number, z: number) => {
      // seaward lean, except on the front coast (toward the camera) where palms lean inland and stay short
      const dx = x - COAST_CENTER.x
      const dz = z - COAST_CENTER.z
      const front = dx + dz > 18
      const sg = front ? -1 : 1
      const a = Math.atan2(dz * sg, dx * sg)
      return { yaw: Math.atan2(-Math.sin(a), Math.cos(a)), front }
    }
    const add = (x: number, z: number) => {
      const l = lean(x, z)
      plan.palms.push(item(x, z, (l.front ? 0.8 : 1) * (0.85 + rng() * 0.5), l.yaw + (rng() - 0.5) * 0.6, (rng() * 2) | 0))
    }
    let guard = 0
    while (plan.palms.length < 25 && guard++ < 300) {
      const c = tryPlace(rng, 80, anywhere(rng), palmOk, 0.5)
      if (!c) continue
      add(c.x, c.z)
      const n = 1 + ((rng() * 3) | 0)
      for (let k = 0; k < n; k++) {
        const q = tryPlace(rng, 40, around(rng, c.x, c.z, 3.4, 6), palmOk, 1.7)
        if (q) add(q.x, q.z)
      }
    }
    guard = 0
    while (plan.palms.length < 29 && guard++ < 200) {
      const c = tryPlace(rng, 120, anywhere(rng), palmOk, 1.7)
      if (c) add(c.x, c.z)
    }
    const hubs = [
      { x: SITES.weather.x - 6, z: SITES.weather.z + 14 }, // dune foot
      { x: SITES.stall.x + 1, z: SITES.stall.z - 15 },
      { x: -2, z: -3 }, // lookout path foot
      { x: SITES.stall.x - 12, z: SITES.stall.z + 4 },
    ]
    for (let i = 0; i < 40 && plan.palmettos.length < 15; i++) {
      const hub = hubs[i % hubs.length]
      const q = tryPlace(rng, 60, around(rng, hub.x, hub.z, 0, 7), (x, z) => dist(x, z) > 5 && slope(x, z) < 0.9 && clear(x, z, { zone: 1.5, path: 1.7 }), 0.8)
      if (q) plan.palmettos.push(item(q.x, q.z, 0.85 + rng() * 0.5, rng() * 6.28))
    }
  }

  // ---- Bushes (70), hardy trees (10).
  {
    const rng = rngOf(127)
    const sizes = [0.7, 1.0, 1.4, 1.8, 2.2]
    const okB = (x: number, z: number) => dist(x, z) > 4.5 && slope(x, z) < 1.0 && clear(x, z, { zone: 1.8, path: 1.8 })
    let guard = 0
    // Canopy trees (talisay, narra): beside the stream and in the moist gullies of the lower mountain, never on bare ridges.
    guard = 0
    const SL = polyLength(STREAM)
    while (plan.trees.length < 11 && guard++ < 30000) {
      let x: number
      let z: number
      if (guard % 2) {
        const q = polyAt(STREAM, 6 + rng() * SL * 0.6)
        const sd = rng() < 0.5 ? -1 : 1
        const off = 3 + rng() * 6
        x = q.x - q.dz * off * sd
        z = q.z + q.dx * off * sd
      } else {
        x = -48 + rng() * 44
        z = -38 + rng() * 42
      }
      const hh = h(x, z)
      if (hh < 0.4 || hh > 16 || dist(x, z) < 5 || slope(x, z) > 2.0 || !clear(x, z, { zone: 2, path: 2.4 }) || !grid.ok(x, z, 1.2)) continue
      if (gullyness(x, z) < 0.25 && streamC(x, z) > 10) continue
      grid.add(x, z, 1.2)
      plan.trees.push(item(x, z, 0.85 + rng() * 0.45, rng() * 6.28, (rng() * 2) | 0))
    }
    // Banana clumps: damp ground low on the stream, and a pair by the first-aid post yard
    guard = 0
    while (plan.bananas.length < 7 && guard++ < 6000) {
      const q = polyAt(STREAM, 14 + rng() * (SL - 22))
      const sd = rng() < 0.5 ? -1 : 1
      const off = 2.2 + rng() * 5
      const x = q.x - q.dz * off * sd
      const z = q.z + q.dx * off * sd
      if (dist(x, z) < 2.5 || h(x, z) < 0.2 || slope(x, z) > 1.6 || !clear(x, z, { zone: 2, path: 1.8, stream: 1.6 }) || !grid.ok(x, z, 0.3) || plan.bananas.some((b) => Math.hypot(b.x - x, b.z - z) < 3)) continue
      grid.add(x, z, 1.3)
      plan.bananas.push(item(x, z, 0.9 + rng() * 0.4, rng() * 6.28))
    }
    // Bamboo stands: on the wet ground around the plunge pool and in the gullies below it
    guard = 0
    while (plan.bamboo.length < 4 && guard++ < 6000) {
      const pp = polyAt(STREAM, polyLength(STREAM.slice(0, 3)))
      const a = rng() * 6.283
      const r = 4.5 + rng() * 12
      const x = pp.x + Math.cos(a) * r
      const z = pp.z + Math.sin(a) * r
      if (dist(x, z) < 3 || h(x, z) < 0.4 || slope(x, z) > 1.6 || !clear(x, z, { zone: 2.5, path: 2, stream: 1.8 }) || !grid.ok(x, z, 1.5)) continue
      grid.add(x, z, 1.8)
      plan.bamboo.push(item(x, z, 0.9 + rng() * 0.4, rng() * 6.28))
    }
    guard = 0
    while (plan.bushes.length < 56 && guard++ < 24000) {
      const mode = guard % 4
      let p: { x: number; z: number }
      if (mode === 0) {
        const line = PATH[(rng() * 3) | 0]
        const q = polyAt(line, rng() * polyLength(line))
        const side = rng() < 0.5 ? -1 : 1
        const off = 2.2 + rng() * 1.6
        p = { x: q.x - q.dz * off * side, z: q.z + q.dx * off * side }
      } else if (mode === 1) {
        p = { x: -50 + rng() * 44, z: -36 + rng() * 44 } // mountain foot
      } else if (mode === 3) {
        p = { x: -48 + rng() * 92, z: -44 + rng() * 80 } // open grass
      } else {
        const a = -180 + rng() * 360
        p = coastPoint(a, 8 + rng() * 6)
      }
      if (mode === 1 && (h(p.x, p.z) < 0.5 || h(p.x, p.z) > 9 || (h(p.x, p.z) > 3 && gullyness(p.x, p.z) < 0.4))) continue
      if (!okB(p.x, p.z) || !grid.ok(p.x, p.z, 0.8)) continue
      grid.add(p.x, p.z, 0.8)
      const sz = sizes[(rng() * 5) | 0] * (0.85 + rng() * 0.3)
      plan.bushes.push(item(p.x, p.z, sz, rng() * 6.28, (rng() * 2) | 0))
    }
  }

  // ---- Tufts (450), dune grass (120), flowers (140).
  {
    const rng = rngOf(137)
    const okG = (x: number, z: number) => dist(x, z) > 4.5 && slope(x, z) < 0.55 && clear(x, z, { zone: 1.2, path: 1.5, stream: 1.0, shell: 1.2 })
    let guard = 0
    // denser around rocks
    const rocks = [...plan.boulders, ...plan.stones].filter((r) => dist(r.x, r.z) > 4)
    while (plan.tufts.length < 106 && rocks.length && guard++ < 3000) {
      const r = rocks[(rng() * rocks.length) | 0]
      const a = rng() * 6.28
      const rr = r.s + 0.4 + rng() * 1.2
      const x = r.x + Math.cos(a) * rr
      const z = r.z + Math.sin(a) * rr
      if (okG(x, z) && grid.ok(x, z, 0.3)) {
        grid.add(x, z, 0.3)
        plan.tufts.push(item(x, z, 0.8 + rng() * 0.6, rng() * 6.28, (rng() * 2) | 0))
      }
    }
    guard = 0
    while (plan.tufts.length < 289 && guard++ < 20000) {
      const x = -52 + rng() * 100
      const z = -50 + rng() * 100
      if (!okG(x, z) || (h(x, z) > 3 && gullyness(x, z) < 0.4)) continue // ridges stay bare
      const d0 = dist(x, z)
      // more at grass edges
      if (d0 > 14 && rng() < 0.4) continue
      if (!grid.ok(x, z, 0.3)) continue
      grid.add(x, z, 0.3)
      plan.tufts.push(item(x, z, 0.8 + rng() * 0.6, rng() * 6.28, (rng() * 2) | 0))
    }
    guard = 0
    const dunes = [{ x: SITES.weather.x, z: SITES.weather.z, r0: SITES.weather.footprint + 1.5, r1: 17 }]
    while (plan.dune.length < 82 && guard++ < 9000) {
      const p = rng() < 0.45 ? around(rng, dunes[0].x, dunes[0].z, dunes[0].r0, dunes[0].r1)() : coastPoint(-180 + rng() * 360, 3.6 + rng() * 2.6)
      const d0 = dist(p.x, p.z)
      if (d0 < 3 || d0 > 11 || slope(p.x, p.z) > 0.5 || !clear(p.x, p.z, { zone: 1.4, path: 1.4, shell: 1.6 }) || !grid.ok(p.x, p.z, 0.35)) continue
      grid.add(p.x, p.z, 0.35)
      plan.dune.push(item(p.x, p.z, 0.8 + rng() * 0.5, rng() * 6.28))
    }
    // flowers in clusters of 3-7: under palms, along paths, around the hut edge
    guard = 0
    const hubs: { x: number; z: number }[] = [
      ...plan.palms.map((p) => ({ x: p.x, z: p.z })),
      ...[2, 4, 6, 8].map((s) => polyAt(PATH[1], s * 3.2)),
      ...[2, 4, 6, 9].map((s) => polyAt(PATH[0], s * 5)),
    ]
    while (plan.flowers.length < 96 && guard++ < 3000) {
      const hub = hubs[(rng() * hubs.length) | 0]
      const base = around(rng, hub.x, hub.z, 1.5, 3.2)()
      if (!okG(base.x, base.z) && !(dist(base.x, base.z) > 3.5 && clear(base.x, base.z, { zone: 1.4, path: 1.4, stream: 1.0, shell: 1.2 }))) continue
      const col = (rng() * 4) | 0
      const n = 3 + ((rng() * 5) | 0)
      for (let k = 0; k < n; k++) {
        const x = base.x + (rng() - 0.5) * 1.1
        const z = base.z + (rng() - 0.5) * 1.1
        if (!clear(x, z, { zone: 1.2, path: 1.3, stream: 0.9, shell: 1.0 }) || dist(x, z) < 3) continue
        plan.flowers.push(item(x, z, 0.8 + rng() * 0.5, rng() * 6.28, col))
      }
    }
  }

  // ---- Walkers: 12 on routes that keep 3.2 m off every zone, plus 6 wanderers.
  {
    const rng = rngOf(139)
    const free = (x: number, z: number) => fineSlope(x, z) < 0.35 && dist(x, z) > 0.5 && zoneClearance(x, z) > 3.4 && lookoutD(x, z) > 3 && streamDistance(x, z) > 1.2 && shellClearance(x, z) > 1.3
    const runs: [number, number][][] = []
    const collect = (pts: [number, number][]) => {
      let cur: [number, number][] = []
      for (const p of pts) {
        if (free(p[0], p[1])) cur.push(p)
        else {
          if (polyLengthPts(cur) > 7) runs.push(cur)
          cur = []
        }
      }
      if (polyLengthPts(cur) > 7) runs.push(cur)
    }
    // paths
    for (const line of PATH) {
      const pts: [number, number][] = []
      const len = polyLength(line)
      for (let s = 0; s <= len; s += 1) {
        const p = polyAt(line, s)
        pts.push([p.x, p.z])
      }
      collect(pts)
    }
    // the wet sand line, d about 1.6 m (just above the swash)
    const beach: [number, number][] = []
    for (let a = -179; a <= 179; a += 0.8) {
      const c = coastPoint(a, 2.7)
      beach.push([c.x, c.z])
    }
    collect(beach)
    // split long runs into pieces so walkers spread out
    const pieces: [number, number][][] = []
    for (const r of runs) {
      const len = polyLengthPts(r)
      const n = Math.max(1, Math.min(6, Math.floor(len / 6)))
      const per = Math.ceil(r.length / n)
      for (let i = 0; i < n; i++) {
        const sub = r.slice(i * per, Math.min(r.length, (i + 1) * per + 1))
        if (polyLengthPts(sub) > 5) pieces.push(sub)
      }
    }
    pieces.sort((a, b) => polyLengthPts(b) - polyLengthPts(a))
    const chosen = pieces.slice(0, 12)
    chosen.forEach((pts, i) => {
      const len = polyLengthPts(pts)
      plan.walkers.push({ pts, len, speed: 0.7 + rng() * 0.3, s0: rng() * len, swing: 0.35 + i * 0 })
    })
    // wanderers (6): people strolling with nowhere to be, a slow 1 m-step meander over open flat ground, around trees and rocks
    const starts: [number, number][] = []
    for (let guard = 0; starts.length < 6 && guard < 4000; guard++) {
      let x = -40 + rng() * 85
      let z = -40 + rng() * 78
      if (!free(x, z) || !grid.ok(x, z, 0.5) || starts.some((s) => Math.hypot(s[0] - x, s[1] - z) < 7)) continue
      const pts: [number, number][] = [[x, z]]
      let hd = rng() * 6.283
      for (let k = 0; k < 24 && pts.length < 16; k++) {
        hd += (rng() - 0.5) * 1.4
        const nx = x + Math.cos(hd)
        const nz = z + Math.sin(hd)
        if (!free(nx, nz) || !grid.ok(nx, nz, 0.5)) {
          hd += 1.6 + rng() // blocked: turn away and try again
          continue
        }
        x = nx
        z = nz
        pts.push([x, z])
      }
      const len = polyLengthPts(pts)
      if (len < 8) continue
      starts.push(pts[0])
      plan.walkers.push({ pts, len, speed: 0.4 + rng() * 0.25, s0: rng() * len, swing: 0.35 })
    }
  }

  // ---- Goats (3) on the ledges.
  {
    const rng = rngOf(143)
    const bands: [number, number][] = [[7.5, 12], [12, 19], [19, 28]]
    for (const [lo, hi] of bands) {
      for (let i = 0; i < 20000; i++) {
        const x = -40 + rng() * 40
        const z = -40 + rng() * 34
        const y = h(x, z)
        if (y < lo || y > hi || fineSlope(x, z) > 0.25 || !clear(x, z, { zone: 3, path: 2, stream: 2.5 }) || plan.goats.some((g) => Math.hypot(g.x - x, g.z - z) < 7)) continue
        if (plan.boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.s * 0.5 + 0.9)) continue
        plan.goats.push({ x, y: ground.heightAt(x, z), z, yaw: rng() * 6.28 })
        break
      }
    }
  }

  // ---- Buoys: 4 swim-lane buoys off the lifeguard, 1 mooring buoy by the bangka.
  {
    // swim lane off the lifeguard beach: two cans mark the left edge, two cones the right, inner and outer ends
    for (const [da, dd, kind] of [[-12, -4, 'can'], [-12, -13, 'can'], [12, -4, 'cone'], [12, -13, 'cone']] as const) {
      const q = coastPoint(LG + da, dd)
      plan.buoys.push({ x: q.x, z: q.z, kind })
    }
    plan.buoys.push({ x: 10.8, z: 48.2, kind: 'mooring' }) // the bangka rides at anchor beside it
  }

  const c = plan.counts
  c.palms = plan.palms.length
  c.palmettos = plan.palmettos.length
  c.bushes = plan.bushes.length
  c.trees = plan.trees.length
  c.bananas = plan.bananas.length
  c.bamboo = plan.bamboo.length
  c.tufts = plan.tufts.length
  c.dune = plan.dune.length
  c.flowers = plan.flowers.length
  c.pebbles = plan.pebbles.length
  c.stones = plan.stones.length
  c.boulders = plan.boulders.length
  c.outcropRocks = plan.outcrops.reduce((a, b) => a + b.length, 0)
  c.outcropClusters = plan.outcrops.length
  c.stacks = plan.stacks.length
  c.stackArches = plan.stacks.filter((s) => s.arch).length
  c.stackCaps = plan.stacks.filter((s) => s.cap).length
  c.stackNests = plan.stacks.filter((s) => s.nest).length
  c.tidePools = plan.pools.length
  c.tidePoolDots = plan.pools.reduce((a, p) => a + p.dots.length, 0)
  c.crabs = plan.pools.filter((p) => p.crab).length
  c.driftwood = plan.driftwood.length
  c.cairns = plan.cairns.length
  c.cave = plan.cave ? 1 : 0
  c.walkers = plan.walkers.length
  c.beachPeople = plan.beachPeople.length
  c.swimmers = plan.beachPeople.filter((p) => p.kind === 'swimmer').length
  c.jettyFisher = plan.beachPeople.filter((p) => p.kind === 'fisher').length
  c.goats = plan.goats.length
  c.laneBuoys = plan.buoys.filter((b) => b.kind !== 'mooring').length
  c.mooringBuoys = plan.buoys.filter((b) => b.kind === 'mooring').length
  c.edging = plan.edging.length
  return plan
}

function polyLengthPts(p: [number, number][]): number {
  let l = 0
  for (let i = 0; i + 1 < p.length; i++) l += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1])
  return l
}

// Re-exported so tests and builders share one definition of "inside a zone".
export { polyDist }
