import * as THREE from 'three'
import { windAt } from '../core/clock.ts'
import { PATH, SITES } from '../core/sites.ts'
import type { Vec2 } from '../core/sites.ts'
import type { EnvironmentHandle, WorldCtx } from '../core/types.ts'
import { Kit } from './kit.ts'
import type { V2 } from './kit.ts'
import { clothGeo, flutter } from './live.ts'
import { bench, bin, lampPost, rail } from './props.ts'

const TAU = Math.PI * 2
export const LOOKOUT: Vec2 = [-12, -17]

/** Point on a polyline at arclength s, pushed `off` metres to its left. */
function along(path: readonly Vec2[], s: number, off: number): { x: number; z: number; yaw: number } {
  let acc = 0
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i]
    const b = path[i + 1]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (acc + len >= s || i === path.length - 2) {
      const u = Math.min(1, (s - acc) / len)
      const dx = (b[0] - a[0]) / len
      const dz = (b[1] - a[1]) / len
      return { x: a[0] + (b[0] - a[0]) * u - dz * off, z: a[1] + (b[1] - a[1]) * u + dx * off, yaw: Math.atan2(-dz, dx) + Math.PI / 2 }
    }
    acc += len
  }
  return { x: path[0][0], z: path[0][1], yaw: 0 }
}

function clearOfZones(x: number, z: number): boolean {
  return Object.values(SITES).every((s) => Math.hypot(x - s.x, z - s.z) > s.footprint * 0.75 + 1)
}

export function buildFurniture(ctx: WorldCtx): EnvironmentHandle {
  const k = new Kit(ctx)
  const gy = (x: number, z: number): number => ctx.ground.heightAt(x, z)
  const counts: Record<string, number> = { lamps: 0, benches: 0, bins: 0, taps: 0, directionPosts: 0, ropeRails: 0, hikers: 0 }
  const main = PATH[0]
  const spur = PATH[1]
  const taken: { x: number; z: number }[] = []
  const slopeAt = (x: number, z: number): number => {
    const d = 0.7
    const dx = (gy(x + d, z) - gy(x - d, z)) / (2 * d)
    const dz = (gy(x, z + d) - gy(x, z - d)) / (2 * d)
    return (Math.atan(Math.hypot(dx, dz)) * 180) / Math.PI
  }
  /** Nearest spot to arclength s0 beside the path: clear of every zone, gentle ground, dry, and not on top of another piece. */
  const place = (path: readonly Vec2[], s0: number, off: number, maxSlope = 12): { x: number; y: number; z: number; yaw: number } => {
    for (let d = 0; d < 16; d += 0.5) {
      for (const sg of d === 0 ? [1] : [1, -1]) {
        const p = along(path, s0 + d * sg, off)
        if (!clearOfZones(p.x, p.z) || slopeAt(p.x, p.z) > maxSlope || ctx.ground.shoreDistance(p.x, p.z) < 3) continue
        if (taken.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.6)) continue
        taken.push({ x: p.x, z: p.z })
        return { ...p, y: gy(p.x, p.z) }
      }
    }
    throw new Error(`no furniture spot near s=${s0}`)
  }
  /** Yaw so a bench's front (+z) looks out over the water. */
  const seaward = (x: number, z: number): number => {
    const e = 1.5
    const gx = ctx.ground.shoreDistance(x + e, z) - ctx.ground.shoreDistance(x - e, z)
    const gz = ctx.ground.shoreDistance(x, z + e) - ctx.ground.shoreDistance(x, z - e)
    return Math.atan2(-gx, -gz)
  }

  k.as('prop')
  // 4 lamps (regular spacing along the main path, one on the spur), 3 benches facing the sea, 2 bins beside benches, 1 tap, 2 direction posts
  const lamps = [place(main, 15, 1.7), place(main, 34, 1.7), place(main, 40, 1.7), place(spur, 10, -1.7)]
  lamps.forEach((p, i) => { lampPost(k, `path lamp ${i + 1}`, p.x, p.y, p.z, 2.4, p.yaw); counts.lamps++ })
  const benches = [place(main, 15, -2.0), place(main, 38, -2.0), place(spur, 15, -2.0)]
  benches.forEach((p, i) => { bench(k, `path bench ${i + 1}`, p.x, p.y, p.z, seaward(p.x, p.z)); counts.benches++ })
  const bins = [place(main, 16.8, -2.0), place(main, 39.8, -2.0)]
  bins.forEach((p, i) => { bin(k, `path bin ${i + 1}`, p.x, p.y, p.z); counts.bins++ })
  const tap = place(main, 36, 1.8)
  k.push('drinking tap', tap.x, tap.y, tap.z, tap.yaw)
  k.box('', 'concrete', 0.4, 0.08, 0.4, 0, 0, 0)
  k.box('', 'metal', 0.16, 0.95, 0.16, 0, 0.08, 0)
  k.cyl('', 'metal', 0.1, 0.1, 0.06, 0, 1.03, 0, 8)
  k.box('', 'metal', 0.05, 0.05, 0.22, 0, 0.88, 0.16)
  k.ball('', 'red', 0.05, 0, 0.98, 0.1, 0)
  k.box('', 'concrete', 0.5, 0.03, 0.4, 0, 0, 0.5)
  k.end()
  counts.taps++
  const posts = [place(main, 9.5, 1.9), place(main, 41, 1.9)]
  posts.forEach((p, i) => {
    k.push(`direction post ${i + 1}`, p.x, p.y, p.z, p.yaw)
    k.box('', 'trunk', 0.14, 2.0, 0.14, 0, 0, 0)
    k.pyramid('', 'red', 0.24, 0.24, 0.16, 0, 2.0, 0)
    for (let a = 0; a < 2; a++) {
      k.prism('', a ? 'woodLight' : 'canvasWhite', [[0.08, -0.1], [0.75, -0.1], [0.95, 0], [0.75, 0.1], [0.08, 0.1]], 0.04, 0, 1.55 + a * 0.3, 0, { rot: [0, a ? 2.4 : -0.7, 0] })
      for (let d = 0; d < 2; d++) k.box('', 'ink', 0.16, 0.025, 0.02, 0.3 + d * 0.22, 1.545 + a * 0.3, 0.025, { rot: [0, a ? 2.4 : -0.7, 0] })
    }
    k.end()
    counts.directionPosts++
  })

  // rope rails on the steepest turns of the climb
  k.as('part')
  const turns: [V2, V2][] = [[[-3, -9], [-7, -14]], [[-7, -14], [-12, -17]]]
  turns.forEach((t, i) => {
    const off = 1.3
    const dx = t[1][0] - t[0][0]
    const dz = t[1][1] - t[0][1]
    const l = Math.hypot(dx, dz)
    const a: V2 = [t[0][0] - (dz / l) * off, t[0][1] + (dx / l) * off]
    const b: V2 = [t[1][0] - (dz / l) * off, t[1][1] + (dx / l) * off]
    const y = Math.min(gy(a[0], a[1]), gy(b[0], b[1]))
    rail(k, `rope rail ${i + 1}`, 'metal', a, b, y - 0.1, 1.0, 1.6, 'rope')
    counts.ropeRails++
  })

  // lookout deck on the 16 m ledge
  const ly = gy(LOOKOUT[0], LOOKOUT[1])
  k.push('lookout deck', LOOKOUT[0], ly, LOOKOUT[1], 0.4)
  k.box('', 'trunk', 4.2, 0.35, 3.2, 0, -0.1, 0)
  for (let i = 0; i < 10; i++) k.box('', i % 2 ? 'wood' : 'woodLight', 4.0, 0.08, 0.28, 0, 0.25, -1.4 + i * 0.31)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'trunk', 0.2, 0.7, 0.2, sx * 1.9, -0.6, sz * 1.4)
  rail(k, 'lookout railing front', 'metal', [-2.0, 1.5], [2.0, 1.5], 0.33, 1.0, 0.8)
  rail(k, 'lookout railing back', 'metal', [-2.0, -1.5], [2.0, -1.5], 0.33, 1.0, 0.8)
  rail(k, 'lookout railing side', 'metal', [-2.0, -1.5], [-2.0, 1.5], 0.33, 1.0, 0.8)
  rail(k, 'lookout railing side 2', 'metal', [2.0, -1.5], [2.0, -0.5], 0.33, 1.0, 0.8)
  k.end()
  k.as('prop')
  k.push('coin telescope', LOOKOUT[0], ly, LOOKOUT[1], 0.4)
  k.box('', 'metal', 0.3, 0.06, 0.3, 1.2, 0.33, 0.9)
  k.cyl('', 'metal', 0.05, 0.06, 1.1, 1.2, 0.39, 0.9, 8)
  k.cyl('', 'metal', 0.09, 0.07, 0.6, 1.2, 1.4, 0.9, 8, { rot: [Math.PI / 2 - 0.3, 0, 0] })
  k.cyl('', 'ink', 0.1, 0.1, 0.06, 1.2, 1.55, 1.2, 8, { rot: [Math.PI / 2 - 0.3, 0, 0] })
  k.box('', 'mustard', 0.18, 0.12, 0.05, 1.2, 1.1, 0.98)
  k.end()
  bench(k, 'lookout bench', LOOKOUT[0] - 0.3, ly + 0.33, LOOKOUT[1] - 0.9, 0.4 + Math.PI, 1.6)
  k.push('lookout flagpole', LOOKOUT[0], ly, LOOKOUT[1], 0.4)
  k.cyl('', 'metal', 0.03, 0.04, 2.6, -1.8, 0.33, -1.3, 6)
  k.ball('', 'mustard', 0.06, -1.8, 2.97, -1.3, 0)
  k.end()
  const h1 = k.person('hiker 1', { pose: 'stand', shirt: 'teal', skin: 'skinB' }, LOOKOUT[0] + 0.6, ly + 0.33, LOOKOUT[1] + 0.6, 0.4)
  k.into(h1, () => k.box('', 'red', 0.3, 0.45, 0.16, 0, 0.95, -0.22))
  k.person('hiker 2', { pose: 'walk', shirt: 'mustard', skin: 'skinA', swing: 0.25 }, LOOKOUT[0] - 1.0, ly + 0.33, LOOKOUT[1] + 0.9, 1.9)
  counts.hikers = 2
  const lx = LOOKOUT[0] + Math.cos(0.4) * -1.8 + Math.sin(0.4) * -1.3
  const lz = LOOKOUT[1] - Math.sin(0.4) * -1.8 + Math.cos(0.4) * -1.3
  k.as('part')
  const flagGeo = clothGeo(0.9, 0.55, 6, 3, () => 'red').translate(lx + 0.04, ly + 2.7, lz)
  const flag = k.live('lookout flag', [{ tag: 'flag', geo: flagGeo }], 0, 0, 0)
  counts.lookoutFlag = 1
  k.finish()
  const update = (t: number): void => flutter(flag, 'flag', 0.9, t, 1.3 * windAt(t).gust, 0.1, 5.5, lx + 0.04)
  update(1220)
  void TAU
  void THREE
  return {
    root: k.root,
    update,
    counts,
    dispose() {
      k.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    },
  }
}
