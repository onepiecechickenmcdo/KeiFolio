import * as THREE from 'three'
import { tideAt, windAt } from '../core/clock.ts'
import type { Site, StructureHandle, StructureModule, WorldCtx } from '../core/types.ts'
import { Change, Kit, groundAt, lerp, makeHandle, shoreAt } from './kit.ts'
import type { V2, V3 } from './kit.ts'
import { clothGeo, flutter } from './live.ts'
import type { ColorKey } from '../core/palette.ts'
import { bicycle, bucket, gull, rail } from './props.ts'

const TAU = Math.PI * 2
const MX = 3.2 // mast
const MZ = -2.4
const MH = 7.0

function build(ctx: WorldCtx, site: Site): StructureHandle {
  const k = new Kit(ctx)
  const insp = new Change()
  const gy = (x: number, z: number): number => groundAt(ctx, site, x, z)
  const solo = ctx.mode === 'solo'
  const seaLocal = solo ? 0.03 : -ctx.ground.heightAt(site.x, site.z)

  // where the tide pole stands: first point toward the sea that is under water
  const TX = 3.4
  let TZ = 7.4
  if (!solo) {
    for (let z = 4; z < 20; z += 0.5) {
      if (shoreAt(ctx, site, TX, z) < -1.2) {
        TZ = z
        break
      }
      TZ = z
    }
  }
  const poleBottom = Math.min(gy(TX, TZ), seaLocal) - 0.25
  const POLE = 4.5

  k.as('part')
  // ---- boardwalk up the dune, 2 bends
  const walk: V2[] = [[-7.0, -5.0], [-4.3, -3.3], [-3.4, -0.4], [-1.0, 1.0]]
  k.push('boardwalk')
  for (let s = 0; s < walk.length - 1; s++) {
    const a = walk[s]
    const b = walk[s + 1]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const ang = Math.atan2(b[0] - a[0], b[1] - a[1])
    const n = Math.floor(len / 0.3)
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n
      const x = lerp(a[0], b[0], u)
      const z = lerp(a[1], b[1], u)
      k.box('', i % 2 ? 'woodLight' : 'wood', 1.0, 0.07, 0.27, x, gy(x, z) + 0.2, z, { rot: [0, ang, 0] })
    }
    for (const side of [-0.42, 0.42]) {
      const px = Math.cos(ang) * side
      const pz = -Math.sin(ang) * side
      k.beam('', 'trunk', [a[0] + px, gy(a[0], a[1]) + 0.16, a[1] + pz], [b[0] + px, gy(b[0], b[1]) + 0.16, b[1] + pz], 0.1, { thin: false })
    }
    for (let i = 0; i <= Math.round(len / 1.5); i++) {
      const u = i / Math.round(len / 1.5)
      const x = lerp(a[0], b[0], u)
      const z = lerp(a[1], b[1], u)
      for (const side of [-0.42, 0.42]) k.box('', 'trunk', 0.14, 0.7, 0.14, x + Math.cos(ang) * side, gy(x, z) - 0.5, z - Math.sin(ang) * side)
    }
  }
  k.end()
  // ---- instrument hut
  k.push('instrument hut', -2.9, 0, -2.7)
  k.box('', 'concrete', 2.7, 0.2, 2.3, 0, 0, 0)
  k.box('', 'canvasWhite', 2.4, 2.2, 2.0, 0, 0.2, 0)
  for (let i = 0; i < 5; i++) k.box('', 'cabinShade', 2.44, 0.03, 2.04, 0, 0.6 + i * 0.4, 0)
  k.pyramid('', 'red', 3.0, 2.6, 0.8, 0, 2.4, 0)
  k.box('', 'red', 3.0, 0.1, 0.06, 0, 2.38, 1.3)
  k.end()
  k.push('hut door and window', -2.9, 0, -2.7)
  k.box('', 'canvasWhite', 1.0, 1.7, 0.05, -0.4, 0.2, 1.01)
  k.box('', 'sea', 0.8, 1.55, 0.07, -0.4, 0.25, 1.02)
  k.box('', 'ink', 0.07, 0.07, 0.04, -0.05, 1.0, 1.07)
  k.box('', 'ink', 0.8, 0.7, 0.05, 0.75, 1.0, 1.0)
  k.box('', 'sea', 0.65, 0.55, 0.07, 0.75, 1.07, 1.02)
  k.box('', 'woodLight', 0.9, 0.05, 0.2, 0.75, 0.95, 1.1)
  k.box('', 'woodLight', 1.1, 0.1, 0.4, -0.4, 0, 1.25)
  k.end()
  k.push('hut vent and pipe', -2.9, 2.6, -2.7)
  k.cyl('', 'metal', 0.08, 0.08, 0.9, 0.6, 0.0, -0.3, 8)
  k.cone('', 'metal', 0.18, 0.14, 0.6, 0.9, -0.3, 8)
  k.box('', 'metal', 0.4, 0.2, 0.3, -0.7, 0.1, 0.3)
  for (let i = 0; i < 3; i++) k.box('', 'ink', 0.36, 0.015, 0.02, -0.7, 0.15 + i * 0.04, 0.46)
  k.end()
  // ---- lattice mast
  const rad = (y: number): number => lerp(0.45, 0.12, y / MH)
  const leg = (i: number, y: number): V3 => [MX + Math.cos((i * TAU) / 3 + 1.57) * rad(y), y, MZ + Math.sin((i * TAU) / 3 + 1.57) * rad(y)]
  k.push('lattice mast')
  for (let i = 0; i < 3; i++) {
    k.beam('', 'metal', leg(i, 0), leg(i, MH), 0.09)
    k.box('', 'concrete', 0.3, 0.12, 0.3, leg(i, 0)[0], 0, leg(i, 0)[2])
  }
  for (let y = 1; y <= MH; y++) {
    for (let i = 0; i < 3; i++) {
      k.beam('', 'metal', leg(i, y), leg((i + 1) % 3, y), 0.05)
      if (y < MH) k.beam('', 'metal', leg(i, y), leg((i + 1) % 3, y + 1), 0.04)
      if (y < MH) k.beam('', 'metal', leg((i + 1) % 3, y), leg(i, y + 1), 0.04)
    }
  }
  for (let i = 0; i < 3; i++) k.beam('', 'metal', leg(i, 0), leg((i + 1) % 3, 1), 0.04)
  k.box('', 'metal', 0.5, 0.05, 0.5, MX, 5.5, MZ)
  k.end()
  k.push('guy wires')
  for (const a of [0.35, 2.45, 4.5]) {
    const ax = MX + Math.cos(a) * 3.4
    const az = MZ + Math.sin(a) * 3.4
    k.beam('', 'ink', [MX + Math.cos(a) * 0.2, 5.4, MZ + Math.sin(a) * 0.2], [ax, 0.2, az], 0.025)
    k.box('', 'concrete', 0.4, 0.2, 0.4, ax, 0, az)
    k.ring('', 'metal', 0.07, 0.015, ax, 0.3, az, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
  }
  k.end()
  k.push('mast cardinals')
  k.beam('', 'metal', [MX - 0.45, 6.95, MZ], [MX + 0.45, 6.95, MZ], 0.04)
  k.beam('', 'metal', [MX, 6.95, MZ - 0.45], [MX, 6.95, MZ + 0.45], 0.04)
  for (const [dx, dz, key] of [[0, -0.5, 'red'], [0.5, 0, 'canvasWhite'], [0, 0.5, 'canvasWhite'], [-0.5, 0, 'canvasWhite']] as [number, number, ColorKey][]) k.cone('', key, 0.05, 0.16, MX + dx, 6.95, MZ + dz, 4)
  k.end()
  k.box('mast boom', 'metal', 0.75, 0.05, 0.05, MX, 6.75, MZ).position.x = MX + 0.37
  k.beam('mast spike', 'metal', [MX, MH, MZ], [MX, MH + 1.0, MZ], 0.04)
  k.ball('aviation light', 'red', 0.07, MX, MH + 1.05, MZ, 1)
  k.push('satellite dish', MX, 3.6, MZ + 0.3)
  k.beam('', 'metal', [0, 0, -0.3], [0, 0.1, 0.0], 0.05)
  k.cone('', 'canvasWhite', 0.35, 0.13, 0, 0.1, 0.1, 10, { rot: [Math.PI / 2 - 0.5, 0, 0] })
  k.beam('', 'metal', [0, 0.28, 0.2], [0, 0.45, 0.45], 0.025)
  k.ball('', 'ink', 0.04, 0, 0.45, 0.45, 0)
  k.end()
  // ---- instruments in the fenced yard
  k.push('stevenson screen', 0.5, 0, -1.0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'trunk', 0.06, 1.2, 0.06, sx * 0.34, 0, sz * 0.25)
  k.box('', 'metal', 0.84, 0.04, 0.64, 0, 1.18, 0)
  k.box('', 'canvasWhite', 0.8, 0.7, 0.6, 0, 1.22, 0)
  for (let i = 0; i < 8; i++) k.box('', 'cabinShade', 0.82, 0.02, 0.63, 0, 1.3 + i * 0.075, 0.0)
  k.box('', 'inkSoft', 0.7, 0.55, 0.02, 0, 1.28, 0.31)
  for (let i = 0; i < 7; i++) k.box('', 'ink', 0.68, 0.012, 0.015, 0, 1.3 + i * 0.075, 0.325)
  k.box('', 'canvasWhite', 0.9, 0.06, 0.7, 0, 1.92, 0, { rot: [-0.08, 0, 0] })
  k.box('', 'metal', 0.05, 0.05, 0.05, 0.3, 1.58, 0.33)
  k.end()
  k.push('rain gauge', 2.0, 0, -0.1)
  k.cyl('', 'metal', 0.18, 0.18, 0.6, 0, 0.1, 0, 10)
  k.cone('', 'canvasWhite', 0.2, 0.18, 0, 0.7, 0, 10, { scale: [1, 1, 1] }).rotation.x = Math.PI
  k.cyl('', 'canvasWhite', 0.2, 0.2, 0.05, 0, 0.7, 0, 10)
  k.cyl('', 'concrete', 0.3, 0.3, 0.1, 0, 0, 0, 8)
  k.ring('', 'ink', 0.18, 0.012, 0, 0.45, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
  k.end()
  k.push('tipping-bucket gauge', 1.3, 0, -2.1)
  k.box('', 'metal', 0.1, 0.5, 0.1, 0, 0, 0)
  k.box('', 'canvasWhite', 0.4, 0.4, 0.4, 0, 0.5, 0)
  k.cone('', 'canvasWhite', 0.18, 0.12, 0, 0.9, 0, 8)
  k.box('', 'ink', 0.2, 0.2, 0.02, 0, 0.6, 0.21)
  k.end()
  k.push('solar panel', 4.4, 0, -0.1, 0)
  for (const sx of [-1, 1]) k.beam('', 'metal', [sx * 0.6, 0, -0.35], [sx * 0.6, 0.85, -0.35], 0.06)
  for (const sx of [-1, 1]) k.beam('', 'metal', [sx * 0.6, 0, 0.35], [sx * 0.6, 0.35, 0.35], 0.06)
  const pnl = k.push('', 0, 0.6, 0)
  pnl.rotation.x = -0.61
  k.box('', 'metal', 1.5, 0.05, 1.0, 0, 0, 0)
  k.box('', 'sea', 1.4, 0.03, 0.9, 0, 0.05, 0)
  for (let i = 1; i < 5; i++) k.box('', 'canvasWhite', 0.015, 0.012, 0.9, -0.7 + i * 0.28, 0.08, 0)
  for (let i = 1; i < 4; i++) k.box('', 'canvasWhite', 1.4, 0.012, 0.015, 0, 0.08, -0.45 + i * 0.225)
  k.end()
  k.end()
  k.push('battery box', 4.9, 0, -1.2)
  k.box('', 'ink', 0.5, 0.35, 0.4, 0, 0, 0)
  k.box('', 'inkMid', 0.54, 0.05, 0.44, 0, 0.35, 0)
  for (const s of [-1, 1]) k.box('', s > 0 ? 'red' : 'metal', 0.06, 0.06, 0.06, s * 0.12, 0.4, 0)
  k.rope('', 'ink', [-0.15, 0.3, 0.2], [-0.5, 0.5, 0.9], 0.15, 0.015)
  k.end()
  k.push('radio antenna', -2.2, 2.6, -2.4)
  k.cyl('', 'ink', 0.02, 0.025, 2.0, 0, 0.0, 0, 5)
  k.ball('', 'ink', 0.04, 0, 2.02, 0, 0)
  k.end()
  // fence around the instruments, two rope lines
  const fx0 = -0.7
  const fx1 = 5.6
  const fz0 = -4.2
  const fz1 = 1.0
  const fence = (name: string, a: V2, b: V2): void => {
    rail(k, name, 'woodLight', a, b, 0, 0.8, 1.0, 'rope')
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1])))
    for (let i = 0; i < n; i++) {
      const p = [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]
      const q = [lerp(a[0], b[0], (i + 1) / n), lerp(a[1], b[1], (i + 1) / n)]
      k.rope('', 'sail', [p[0], 0.45, p[1]], [q[0], 0.45, q[1]], 0.05, 0.025)
    }
  }
  fence('instrument fence back', [fx0, fz0], [fx1, fz0])
  fence('instrument fence west', [fx0, fz0], [fx0, fz1])
  fence('instrument fence east', [fx1, fz0], [fx1, fz1])
  fence('instrument fence front a', [fx0, fz1], [0.7, fz1])
  fence('instrument fence front b', [1.7, fz1], [fx1, fz1])
  // ---- tide pole in the water
  k.push('tide pole', TX, 0, TZ)
  for (let i = 0; i < 9; i++) k.box('', i % 2 ? 'red' : 'canvasWhite', 0.2, 0.5, 0.2, 0, poleBottom + i * 0.5, 0)
  k.box('', 'metal', 0.26, 0.06, 0.26, 0, poleBottom + POLE, 0)
  k.end()
  k.push('tide pole footing', TX, 0, TZ)
  for (let i = 0; i < 4; i++) k.ball('', i % 2 ? 'rockLight' : 'rock', 0.32 - i * 0.03, Math.cos(i * 1.6 + 0.3) * 0.35, poleBottom + 0.12, Math.sin(i * 1.6 + 0.3) * 0.35, 0, { scale: [1, 0.7, 1] })
  k.end()
  const float = k.dyn('tide float', TX, 0, TZ)
  k.box('', 'mustard', 0.3, 0.25, 0.3, 0, 0, 0)
  k.box('', 'ink', 0.32, 0.03, 0.32, 0, 0.1, 0)
  k.end()
  // ---- pennant, windsock, anemometer, vane
  k.push('pennant pole', -5.4, 0, 1.7)
  k.box('', 'concrete', 0.3, 0.12, 0.3, 0, 0, 0)
  k.cyl('', 'metal', 0.03, 0.04, 2.4, 0, 0.12, 0, 6)
  k.ball('', 'mustard', 0.06, 0, 2.55, 0, 0)
  k.end()
  const pcloth = clothGeo(1.1, 0.5, 9, 4, (i, j) => (j === 0 || j === 3 ? 'red' : (i === 2 || i === 3 || i === 5 || i === 6) && (j === 1 || j === 2) ? 'canvasWhite' : 'mustard'), (u) => 1 - u * 0.85)
  pcloth.translate(-5.4 + 0.04, 2.2, 1.7)
  const pennant = k.live('trophy pennant', [{ tag: 'p', geo: pcloth }], 0, 0, 0)
  k.push('windsock pole', 6.2, 0, -1.0)
  k.cyl('', 'metal', 0.03, 0.05, 2.2, 0, 0, 0, 6)
  k.box('', 'concrete', 0.3, 0.1, 0.3, 0, 0, 0)
  k.ring('', 'metal', 0.28, 0.015, 0.0, 2.2, 0, 0, TAU, { rot: [0, Math.PI / 2, 0], thin: true }).position.x = 0.04
  k.end()
  const sock = k.dyn('windsock', 6.2, 2.2, -1.0)
  for (let i = 0; i < 5; i++) k.cyl('', i % 2 ? 'canvasWhite' : 'red', 0.28 - (i + 1) * 0.04, 0.28 - i * 0.04, 0.2, 0, 0, 0, 8, { rot: [0, 0, -Math.PI / 2] }).position.set(0.2 * i, 0, 0)
  k.end()
  const anem = k.dyn('cup anemometer', MX + 0.75, 6.8, MZ)
  k.cyl('', 'metal', 0.04, 0.04, 0.3, 0, 0, 0, 6)
  k.cyl('', 'metal', 0.07, 0.07, 0.07, 0, 0.3, 0, 8)
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3
    k.beam('', 'metal', [0, 0.33, 0], [Math.cos(a) * 0.4, 0.33, Math.sin(a) * 0.4], 0.03)
    k.ball('', 'canvasWhite', 0.12, Math.cos(a) * 0.45, 0.33, Math.sin(a) * 0.45, 1, { scale: [1, 1.0, 1] })
    k.ball('', 'red', 0.04, Math.cos(a) * 0.45, 0.33, Math.sin(a) * 0.45, 0)
  }
  k.end()
  const vane = k.dyn('wind vane', MX, 7.05, MZ)
  k.cyl('', 'metal', 0.025, 0.025, 0.3, 0, 0, 0, 5)
  k.beam('', 'metal', [-0.5, 0.3, 0], [0.5, 0.3, 0], 0.03)
  k.prism('', 'metal', [[-0.5, 0.0], [0.15, 0.0], [0.15, 0.2], [-0.5, 0.2]], 0.02, 0, 0.2, 0)
  k.prism('', 'red', [[0.5, 0.2], [0.2, 0.28], [0.2, 0.12]], 0.025, 0, 0.2, 0)
  k.prism('', 'metal', [[-0.5, 0.0], [-0.72, -0.1], [-0.72, 0.34], [-0.5, 0.2]], 0.015, 0, 0.2, 0)
  k.end()
  // clipboard station and notice board
  k.push('clipboard lectern', -1.5, 0, 1.5)
  for (const sx of [-1, 1]) k.beam('', 'trunk', [sx * 0.2, 0, 0.05], [sx * 0.1, 1.05, 0], 0.07, { thin: false })
  k.box('', 'trunk', 0.7, 0.04, 0.5, 0, 1.0, 0.0, { rot: [0.35, 0, 0] })
  k.box('', 'canvasWhite', 0.32, 0.015, 0.42, 0, 1.06, 0.0, { rot: [0.35, 0, 0] })
  k.box('', 'metal', 0.1, 0.025, 0.04, 0, 1.075, -0.16, { rot: [0.35, 0, 0] })
  k.box('', 'trunk', 0.04, 0.4, 0.04, 0, 0.0, -0.1)
  k.end()
  k.push('notice board', -4.8, 0, 0.6, 0.3)
  for (const sx of [-1, 1]) k.box('', 'trunk', 0.1, 1.8, 0.1, sx * 0.55, 0, 0)
  k.box('', 'woodLight', 1.2, 0.75, 0.06, 0, 0.95, 0.04)
  k.box('', 'trunk', 1.28, 0.05, 0.08, 0, 1.7, 0.04)
  for (const [i, x] of ([-0.35, 0.0, 0.35] as number[]).entries()) {
    k.box('', 'canvasWhite', 0.28, 0.4, 0.015, x, 1.12 - (i % 2) * 0.05, 0.08, { rot: [0, 0, (i - 1) * 0.06] })
    for (let l = 0; l < 3; l++) k.box('', 'ink', 0.2, 0.015, 0.01, x, 1.35 - l * 0.08 - (i % 2) * 0.05, 0.09)
    k.ball('', 'red', 0.025, x, 1.5 - (i % 2) * 0.05, 0.09, 0)
  }
  k.end()

  // ---------------------------------------------------------------- props
  k.as('prop')
  const researcher = k.dyn('lectern researcher', -1.5, 0, 2.4)
  k.person('researcher 1', { pose: 'stand', shirt: 'canvasWhite', skin: 'skinB' }, 0, 0, 0, 0)
  k.end()
  k.person('researcher 2', { pose: 'sit', shirt: 'canvasWhite', skin: 'skinA' }, 2.4, 0.2 - 0.37, 0.5, -1.8)
  k.person('boardwalk visitor', { pose: 'walk', shirt: 'sea', skin: 'skinB', swing: 0.3 }, -3.9, gy(-3.9, -2.2) + 0.2, -2.2, 0.35)
  const photographer = k.person('photographer', { pose: 'stand', shirt: 'ink', skin: 'skinA' }, 4.2, 0, -0.6, 0.9)
  k.into(photographer, () => {
    k.box('', 'ink', 0.18, 0.12, 0.1, 0.0, 1.45, 0.3)
    k.cyl('', 'metal', 0.04, 0.04, 0.08, 0, 1.45, 0.38, 6, { rot: [Math.PI / 2, 0, 0] })
  })
  k.push('equipment case 1', 4.6, 0, -1.5, 0.3)
  k.box('', 'mustard', 0.7, 0.3, 0.45, 0, 0, 0)
  k.box('', 'trunk', 0.72, 0.03, 0.47, 0, 0.14, 0)
  for (const s of [-1, 1]) k.box('', 'metal', 0.06, 0.07, 0.03, s * 0.2, 0.2, 0.24)
  k.box('', 'ink', 0.2, 0.04, 0.05, 0, 0.3, 0)
  k.end()
  k.push('equipment case 2', 3.8, 0, -1.4, -0.4)
  k.box('', 'mustard', 0.55, 0.4, 0.4, 0, 0, 0)
  k.box('', 'trunk', 0.57, 0.03, 0.42, 0, 0.18, 0)
  for (const s of [-1, 1]) k.box('', 'metal', 0.06, 0.07, 0.03, s * 0.16, 0.25, 0.21)
  k.end()
  k.push('toolbox', -2.4, 0, 1.2, 0.5)
  k.box('', 'red', 0.55, 0.22, 0.25, 0, 0, 0)
  k.box('', 'red', 0.57, 0.04, 0.27, 0, 0.22, 0)
  k.beam('', 'metal', [-0.15, 0.26, 0], [0.15, 0.26, 0], 0.03)
  k.end()
  bicycle(k, 'bicycle', -6.2, 0, -3.3, 2.3)
  k.push('dune bench', 2.0, 0, 2.0, 0.8)
  for (let i = 0; i < 3; i++) k.box('', 'woodLight', 1.7, 0.05, 0.14, 0, 0.44, -0.18 + i * 0.18)
  for (let i = 0; i < 2; i++) k.box('', 'woodLight', 1.7, 0.1, 0.03, 0, 0.64 + i * 0.14, -0.26, { rot: [-0.18, 0, 0] })
  for (const s of [-1, 1]) {
    for (const z of [-0.2, 0.2]) k.box('', 'metal', 0.05, 0.44, 0.05, s * 0.8, 0, z)
    k.box('', 'metal', 0.05, 0.3, 0.05, s * 0.8, 0.44, -0.26, { rot: [-0.18, 0, 0] })
  }
  k.end()
  k.person('bench couple 1', { pose: 'sit', shirt: 'red', skin: 'skinA' }, 2.27, 0.46 - 0.37, 1.65, 0.8)
  k.person('bench couple 2', { pose: 'sit', shirt: 'teal', skin: 'skinC' }, 1.65, 0.46 - 0.37, 2.3, 0.8)
  for (const [i, s] of ([[-5.6, -5.0, -6.0, -3.1], [5.3, -4.8, 7.2, -2.4], [4.2, -2.4, 2.9, 0.0]] as number[][]).entries()) {
    const [ax, az, bx, bz] = s
    k.push(`bamboo fence ${i + 1}`)
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.75)
    const ang = Math.atan2(bx - ax, bz - az)
    for (let p = 0; p <= n; p++) k.box('', 'trunk', 0.1, 1.0, 0.1, lerp(ax, bx, p / n), gy(lerp(ax, bx, p / n), lerp(az, bz, p / n)) - 0.1, lerp(az, bz, p / n))
    for (let p = 0; p < n * 5; p++) {
      const u = (p + 0.5) / (n * 5)
      k.box('', 'woodLight', 0.09, 0.8, 0.025, lerp(ax, bx, u), gy(lerp(ax, bx, u), lerp(az, bz, u)) - 0.05, lerp(az, bz, u), { rot: [0, ang + Math.PI / 2, 0] })
    }
    k.beam('', 'metal', [ax, 0.75, az], [bx, 0.75, bz], 0.02)
    k.beam('', 'metal', [ax, 0.25, az], [bx, 0.25, bz], 0.02)
    k.end()
  }
  for (const [i, p] of ([[-6.6, 2.6], [-6.2, -0.2]] as V2[]).entries()) {
    k.push(`flowering shrub ${i + 1}`, p[0], 0, p[1])
    k.ball('', 'bush', 0.5, 0, 0.4, 0, 1, { scale: [1.2, 0.8, 1.1] })
    k.ball('', 'leafLight', 0.35, 0.3, 0.55, 0.2, 1)
    k.ball('', 'leaf', 0.3, -0.3, 0.45, -0.2, 1)
    for (let f = 0; f < 9; f++) k.ball('', f % 3 === 0 ? 'red' : f % 3 === 1 ? 'mustard' : 'starfish', 0.06, Math.cos(f * 2.1) * 0.45, 0.65 + (f % 2) * 0.15, Math.sin(f * 2.1) * 0.4, 0)
    k.end()
  }
  k.push('driftwood log', -1.6, 0, 5.2, 0.5)
  k.cyl('', 'trunk', 0.14, 0.17, 1.5, 0, 0.12, 0, 7, { rot: [0, 0, Math.PI / 2 + 0.08] }).position.set(-0.75, 0.16, 0)
  k.ball('', 'trunk', 0.1, 0.5, 0.25, 0.1, 0, { scale: [1, 1, 0.6] })
  k.beam('', 'woodLight', [-0.2, 0.2, 0.0], [-0.5, 0.6, 0.15], 0.05)
  k.end()
  gull(k, 'gull on mast brace', MX + 0.15, 1.02, MZ - 0.1, 0.4)
  bucket(k, 'bucket with measuring stick', 3.7, 0, 0.6, 'sea')
  k.push('measuring stick', 3.75, 0.1, 0.6)
  k.beam('', 'canvasWhite', [0, 0, 0], [0.05, 0.9, 0.02], 0.04)
  for (let i = 0; i < 6; i++) k.box('', 'red', 0.045, 0.02, 0.045, 0.01 + i * 0.008, i * 0.15, 0.0)
  k.end()
  k.push('spare tide marker', 0.2, 0, 4.0, 0.8)
  for (let i = 0; i < 4; i++) k.box('', i % 2 ? 'red' : 'canvasWhite', 0.15, 0.15, 0.4, 0, 0.0, -0.8 + i * 0.4)
  k.end()

  // solo only: a strip of sea under the tide pole
  if (solo) {
    k.box('', 'seaCut', 21.96, 0.3, 4.4, 0, -0.3, 8.7)
    k.box('', 'sea', 21.96, 0.05, 4.4, 0, -0.02, 8.7)
  }
  k.finish()

  // ---------------------------------------------------------------- motion
  const dirRad = Math.atan2(-ctx.wind.dir.y, ctx.wind.dir.x) // drift direction as a y rotation
  let cupPhase = 0
  let lastT = 1220
  const update = (t: number, dt: number): void => {
    lastT = t
    insp.step(dt)
    const e = insp.e
    const w = windAt(t)
    const g = w.gust
    cupPhase += TAU * 0.8 * g * (1 + e) * dt
    anem.rotation.y = cupPhase
    vane.rotation.y = dirRad + Math.PI + 0.12 * Math.sin(t * 0.9) * (2 - g)
    sock.rotation.y = dirRad
    sock.rotation.z = -(0.42 - 0.9 * (g - 0.9))
    float.position.y = seaLocal + 1.5 + (tideAt(t) - 0.8)
    pennant.mesh.position.y = lerp(-0.75, 0, e)
    flutter(pennant, 'p', 1.1, t, lerp(1.0, 1.6, e) * g, 0.1, 5.5, -5.4 + 0.04)
    researcher.rotation.y = lerp(0, Math.PI, e)
  }
  update(1220, 0)
  return makeHandle(k, {
    id: 'weather',
    update,
    setInspected(on, instant) {
      insp.set(on, instant)
      if (instant) update(lastT, 0)
    },
    inspectView: { yaw: 0.6, pitch: 0.28 },
  })
}

export const weatherStation: StructureModule = { id: 'weather', build }
void THREE
