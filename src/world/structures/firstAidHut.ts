import * as THREE from 'three'
import type { ColorKey } from '../core/palette.ts'
import type { Site, StructureHandle, StructureModule, WorldCtx } from '../core/types.ts'
import { Change, Kit, lerp, makeHandle, smooth } from './kit.ts'
import type { V2 } from './kit.ts'
import { LiveMesh } from './live.ts'
import { bin, bucket, cone, crate, gull, sack } from './props.ts'

const TAU = Math.PI * 2
const MX = -3.4 // crane mast
const MZ = -3.2
const MH = 8.0
const DEG = Math.PI / 180
const REACH = 6.3
const A_DELIVER = Math.atan2(2.8, 5.6)
const SLAB: [number, number, number, number] = [-3.5, 1.5, -2.4, 1.6] // x0 x1 z0 z1

function hat(k: Kit, p: THREE.Object3D, key: ColorKey): void {
  k.into(p, () => {
    k.ball('', key, 0.15, 0, 1.62, 0, 1, { scale: [1, 0.62, 1] })
    k.cyl('', key, 0.17, 0.17, 0.025, 0, 1.58, 0, 10)
  })
}

function build(ctx: WorldCtx, site: Site): StructureHandle {
  void site
  const k = new Kit(ctx)
  const insp = new Change()

  k.as('part')
  // ---- slab, frame, cladding
  k.box('concrete slab', 'concrete', 5, 0.3, 4, -1.0, 0, -0.4)
  k.box('slab edge', 'rockLight', 5.1, 0.04, 4.1, -1.0, 0.3, -0.4)
  k.push('timber frame studs')
  for (let x = -3.45; x <= 1.46; x += 0.6) for (const z of [-2.3, 1.5]) k.box('', 'woodLight', 0.12, 2.6, 0.12, x, 0.3, z)
  for (let z = -1.7; z < 1.5; z += 0.6) for (const x of [-3.45, 1.45]) k.box('', 'woodLight', 0.12, 2.6, 0.12, x, 0.3, z)
  k.end()
  k.push('top and bottom plates')
  for (const y of [0.3, 2.84]) {
    for (const z of [-2.3, 1.5]) k.box('', 'wood', 5.0, 0.07, 0.14, -1.0, y, z)
    for (const x of [-3.5, 1.5]) k.box('', 'wood', 0.14, 0.07, 4.0, x, y, -0.4)
  }
  for (const z of [-2.3, 1.5]) k.box('', 'wood', 5.0, 0.07, 0.14, -1.0, 1.5, z)
  k.end()
  k.push('clad wall')
  const cz = 1.56
  const wallPiece = (x0: number, x1: number, y0: number, y1: number): void => {
    k.box('', 'canvasWhite', x1 - x0, y1 - y0, 0.05, (x0 + x1) / 2, y0, cz)
    for (let y = y0 + 0.2; y < y1 - 0.02; y += 0.2) k.box('', 'cabinShade', x1 - x0, 0.014, 0.06, (x0 + x1) / 2, y, cz)
  }
  wallPiece(-3.5, -2.7, 0.3, 2.9)
  wallPiece(-1.7, 0.3, 0.3, 2.9)
  wallPiece(1.2, 1.5, 0.3, 2.9)
  wallPiece(-2.7, -1.7, 0.3, 1.2)
  wallPiece(-2.7, -1.7, 2.0, 2.9)
  wallPiece(0.3, 1.2, 2.3, 2.9)
  k.end()
  k.push('window opening')
  k.box('', 'woodLight', 1.1, 0.07, 0.12, -2.2, 1.2, cz)
  k.box('', 'woodLight', 1.1, 0.07, 0.12, -2.2, 1.95, cz)
  for (const x of [-2.75, -1.65]) k.box('', 'woodLight', 0.07, 0.82, 0.12, x, 1.2, cz)
  k.box('', 'woodLight', 1.3, 0.05, 0.2, -2.2, 1.14, cz + 0.08)
  k.end()
  k.push('door frame')
  for (const x of [0.28, 1.22]) k.box('', 'woodLight', 0.08, 2.0, 0.12, x, 0.3, cz)
  k.box('', 'woodLight', 1.02, 0.08, 0.12, 0.75, 2.28, cz)
  k.box('', 'concrete', 1.2, 0.08, 0.4, 0.75, 0.3, cz + 0.2)
  k.end()
  // ---- roof: trusses, first rows of sheeting, battens
  const trussX = [-3.3, -1.95, -0.6, 0.75, 1.4]
  k.push('roof trusses')
  for (const x of trussX.slice(0, 4)) {
    k.beam('', 'woodLight', [x, 2.9, -2.4], [x, 4.3, -0.4], 0.1, { thin: false })
    k.beam('', 'woodLight', [x, 2.9, 1.6], [x, 4.3, -0.4], 0.1, { thin: false })
    k.beam('', 'woodLight', [x, 2.9, -2.4], [x, 2.9, 1.6], 0.08, { thin: false })
    k.beam('', 'woodLight', [x, 2.9, -0.4], [x, 4.3, -0.4], 0.07)
    k.beam('', 'woodLight', [x, 2.9, -1.3], [x, 3.6, -0.4], 0.06)
    k.beam('', 'woodLight', [x, 2.9, 0.5], [x, 3.6, -0.4], 0.06)
    k.box('', 'metal', 0.04, 0.2, 0.2, x, 4.2, -0.4)
  }
  k.beam('', 'wood', [-3.3, 4.3, -0.4], [0.75, 4.3, -0.4], 0.1, { thin: false })
  k.end()
  const SL = Math.hypot(2.0, 1.4)
  const slopeAng = Math.atan2(1.4, 2.0)
  k.push('roof sheeting')
  for (let row = 0; row < 2; row++) {
    for (let c = 0; c < 3; c++) {
      const u = (row + 0.5) * 0.8
      const z = 1.7 - (u / SL) * 2.0
      const y = 2.85 + (u / SL) * 1.4
      k.box('', 'red', 1.45, 0.05, 0.82, -2.65 + c * 1.5 + 0.0, y - 0.0, z, { rot: [slopeAng, 0, 0] })
      for (let r = 0; r < 4; r++) k.box('', 'inkMid', 0.03, 0.06, 0.82, -3.3 + c * 1.5 + r * 0.36 + 0.2, y + 0.01, z, { rot: [slopeAng, 0, 0] })
    }
  }
  k.end()
  k.push('roof battens')
  for (let i = 0; i < 4; i++) {
    const u = 1.75 + i * 0.2
    k.beam('', 'woodLight', [-3.4, 2.85 + (u / SL) * 1.4, 1.7 - (u / SL) * 2.0], [0.85, 2.85 + (u / SL) * 1.4, 1.7 - (u / SL) * 2.0], 0.05)
  }
  k.end()
  k.push('red cross sign', -0.7, 0.3, 1.95, -0.25)
  k.box('', 'woodLight', 1.1, 1.1, 0.05, 0, 0, 0, { rot: [-0.22, 0, 0] })
  k.box('', 'canvasWhite', 1.0, 1.0, 0.06, 0, 0.05, 0.01, { rot: [-0.22, 0, 0] })
  k.box('', 'red', 0.26, 0.8, 0.08, 0, 0.15, 0.02, { rot: [-0.22, 0, 0] })
  k.box('', 'red', 0.8, 0.26, 0.08, 0, 0.42, 0.02, { rot: [-0.22, 0, 0] })
  k.end()
  // ---- scaffold on the +x side
  const SXs = [2.0, 2.7]
  const bayZ = [-2.4, -1.07, 0.27, 1.6]
  k.push('scaffold tubes')
  for (const x of SXs) for (const z of bayZ) {
    k.box('', 'rock', 0.2, 0.05, 0.2, x, 0, z)
    k.beam('', 'leafLight', [x, 0.05, z], [x, 4.6, z], 0.06)
  }
  for (const y of [0.4, 2.0, 4.0]) {
    for (const x of SXs) k.beam('', 'leafLight', [x, y, bayZ[0]], [x, y, bayZ[3]], 0.05)
    for (const z of bayZ) k.beam('', 'leafLight', [SXs[0], y, z], [SXs[1], y, z], 0.05)
  }
  for (const x of SXs) for (let b = 0; b < 3; b++) {
    k.beam('', 'leafLight', [x, 0.4, bayZ[b]], [x, 2.0, bayZ[b + 1]], 0.04)
    k.beam('', 'leafLight', [x, 2.0, bayZ[b]], [x, 4.0, bayZ[b + 1]], 0.04)
  }
  for (const z of bayZ) k.beam('', 'leafLight', [SXs[0], 0.4, z], [2.35, 0.4, z], 0.05)
  for (const y of [1.5, 3.4]) for (const z of bayZ) k.beam('', 'leafLight', [SXs[0], y, z], [1.5, y, z], 0.04)
  k.end()
  k.push('scaffold boards')
  for (const y of [2.0, 4.0]) for (let i = 0; i < 3; i++) k.box('', i % 2 ? 'woodLight' : 'wood', 0.23, 0.05, 4.0, 2.2 + i * 0.25, y + 0.05, -0.4)
  k.end()
  k.push('toe boards')
  for (const y of [2.0, 4.0]) for (const x of [2.0, 2.7]) k.box('', 'mustard', 0.03, 0.15, 4.0, x, y + 0.1, -0.4)
  k.end()
  k.push('scaffold ladder', 3.0, 0, 0.9)
  for (const z of [-0.2, 0.2]) k.beam('', 'woodLight', [0, 0, z], [-0.3, 2.1, z], 0.05)
  for (let i = 0; i < 7; i++) k.beam('', 'woodLight', [-0.04 * i * 0.0 - i * 0.043, 0.2 + i * 0.3, -0.2], [-i * 0.043, 0.2 + i * 0.3, 0.2], 0.03)
  k.end()
  k.push('safety netting')
  for (let i = 0; i <= 6; i++) k.beam('', 'sail', [2.74, 4.0, -1.07 + (i * 1.33) / 6], [2.74, 2.0, -1.07 + (i * 1.33) / 6], 0.012)
  for (let i = 0; i <= 8; i++) k.beam('', 'sail', [2.74, 2.0 + i * 0.25, -1.07], [2.74, 2.0 + i * 0.25, 0.27], 0.012)
  for (let i = 0; i < 6; i++) k.beam('', 'sail', [2.74, 2.0 + i * 0.4, -1.07], [2.74, 2.4 + i * 0.4, 0.27], 0.01)
  k.end()
  // ---- crane
  k.push('crane ballast blocks', MX, 0, MZ)
  k.box('', 'concrete', 2.0, 0.2, 2.0, 0, 0, 0)
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
    k.box('', 'concrete', 0.8, 0.5, 0.8, x, 0.2, z)
    k.box('', 'rockLight', 0.82, 0.04, 0.82, x, 0.7, z)
  }
  k.end()
  k.push('crane mast', MX, 0, MZ)
  const cl = 0.28
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.beam('', 'mustard', [sx * cl, 0.7, sz * cl], [sx * cl, MH, sz * cl], 0.1, { thin: false })
  for (let y = 0.7; y <= MH; y += 0.9) {
    k.beam('', 'mustard', [-cl, y, -cl], [cl, y, -cl], 0.06)
    k.beam('', 'mustard', [-cl, y, cl], [cl, y, cl], 0.06)
    k.beam('', 'mustard', [-cl, y, -cl], [-cl, y, cl], 0.06)
    k.beam('', 'mustard', [cl, y, -cl], [cl, y, cl], 0.06)
    if (y + 0.9 <= MH) {
      k.beam('', 'mustard', [-cl, y, -cl], [cl, y + 0.9, -cl], 0.05)
      k.beam('', 'mustard', [cl, y, cl], [-cl, y + 0.9, cl], 0.05)
      k.beam('', 'mustard', [-cl, y, cl], [-cl, y + 0.9, -cl], 0.05)
      k.beam('', 'mustard', [cl, y, -cl], [cl, y + 0.9, cl], 0.05)
    }
  }
  k.box('', 'mustard', 0.9, 0.15, 0.9, 0, MH - 0.05, 0)
  k.end()
  // slewing part: jib, counter-jib, cab, apex, trolley
  const slew = k.dyn('crane slew', MX, MH + 0.1, MZ)
  k.cyl('crane turntable', 'metal', 0.5, 0.55, 0.2, 0, 0, 0, 10)
  const JL = 7
  k.push('crane jib')
  k.beam('', 'mustard', [0.4, 0.2, -0.3], [JL, 0.2, -0.04], 0.08)
  k.beam('', 'mustard', [0.4, 0.2, 0.3], [JL, 0.2, 0.04], 0.08)
  k.beam('', 'mustard', [0.4, 1.0, 0], [JL, 0.3, 0], 0.07)
  for (let i = 0; i < 12; i++) {
    const x0 = 0.4 + (i * (JL - 0.4)) / 12
    const x1 = 0.4 + ((i + 1) * (JL - 0.4)) / 12
    const yt = (x: number): number => lerp(1.0, 0.3, (x - 0.4) / (JL - 0.4))
    const w = (x: number): number => lerp(0.3, 0.04, (x - 0.4) / (JL - 0.4))
    const sgn = i % 2 ? 1 : -1
    k.beam('', 'mustard', [x0, 0.2, sgn * w(x0)], [x1, yt(x1), 0], 0.035)
    k.beam('', 'mustard', [x0, yt(x0), 0], [x1, 0.2, -sgn * w(x1)], 0.035)
    k.beam('', 'mustard', [x1, 0.2, -w(x1)], [x1, 0.2, w(x1)], 0.035)
  }
  k.end()
  k.push('counter-jib')
  k.beam('', 'mustard', [-0.4, 0.2, -0.3], [-2.5, 0.2, -0.3], 0.08)
  k.beam('', 'mustard', [-0.4, 0.2, 0.3], [-2.5, 0.2, 0.3], 0.08)
  k.beam('', 'mustard', [-2.5, 0.2, -0.3], [-2.5, 0.2, 0.3], 0.06)
  for (let i = 0; i < 3; i++) k.box('', 'concrete', 0.5, 0.55, 0.6, -1.7 - i * 0.55, -0.4, 0)
  k.end()
  k.push('operator cab', 0.35, 0.2, 0.55)
  k.box('', 'canvasWhite', 0.7, 0.8, 0.7, 0, -0.55, 0)
  k.box('', 'sea', 0.04, 0.35, 0.5, 0.36, -0.28, 0)
  k.box('', 'sea', 0.5, 0.35, 0.04, 0, -0.28, 0.36)
  k.box('', 'mustard', 0.8, 0.07, 0.8, 0, 0.25, 0)
  k.end()
  k.push('crane apex and pendants')
  k.beam('', 'mustard', [-0.25, 0.2, -0.2], [0, 2.3, 0], 0.08)
  k.beam('', 'mustard', [0.25, 0.2, 0.2], [0, 2.3, 0], 0.08)
  k.beam('', 'mustard', [-0.25, 0.2, 0.2], [0, 2.3, 0], 0.08)
  k.beam('', 'mustard', [0.25, 0.2, -0.2], [0, 2.3, 0], 0.08)
  k.ball('', 'red', 0.06, 0, 2.35, 0, 0)
  k.beam('', 'ink', [0, 2.3, 0], [3.4, 0.9, 0], 0.025)
  k.beam('', 'ink', [0, 2.3, 0], [6.5, 0.4, 0], 0.025)
  k.beam('', 'ink', [0, 2.3, 0], [-2.5, 0.25, 0], 0.025)
  k.end()
  k.push('crane trolley')
  k.box('', 'mustard', 0.45, 0.14, 0.3, REACH, 0.0, 0)
  k.box('', 'metal', 0.2, 0.08, 0.2, REACH, -0.1, 0)
  k.end()
  gull(k.as('prop'), 'gull on jib tip', JL - 0.1, 0.25, 0.0, 0.5)
  k.as('part')
  k.end() // slew

  // hoist: cable, hook block, load (all in world space inside the site)
  const cable = k.dyn('hoist cable', 0, MH + 0.0, 0)
  k.beam('', 'ink', [0, 0, 0], [0, -1, 0], 0.03)
  k.end()
  const hook = k.dyn('hook block', 0, 0, 0)
  k.box('', 'mustard', 0.3, 0.3, 0.22, 0, 0, 0)
  k.box('', 'metal', 0.34, 0.06, 0.26, 0, 0.3, 0)
  k.ring('', 'metal', 0.1, 0.025, 0, -0.1, 0, Math.PI, Math.PI * 1.35, { rot: [0, 0, 0] })
  k.end()
  const load = k.dyn('plank load', 0, 0, 0)
  k.as('prop')
  for (let i = 0; i < 6; i++) k.box('', i % 2 ? 'woodLight' : 'wood', 2.0, 0.1, 0.22, 0, -1.0 + Math.floor(i / 3) * 0.11, (i % 3) * 0.24 - 0.24)
  for (const x of [-0.6, 0.6]) k.beam('', 'ink', [x, -0.76, -0.3], [x, -0.76, 0.3], 0.02)
  for (const x of [-0.6, 0.6]) {
    k.beam('', 'ink', [0, 0.0, 0], [x, -0.8, -0.3], 0.015)
    k.beam('', 'ink', [0, 0.0, 0], [x, -0.8, 0.3], 0.015)
  }
  k.end()
  k.as('part')

  // ---- site fence: 12 mesh panels on feet
  k.push('site fence panels')
  const panel = (cx: number, cz: number, ry: number): void => {
    k.push('', cx, 0, cz, ry)
    k.box('', 'metal', 0.06, 0.5, 0.5, -0.95, 0, 0)
    k.box('', 'metal', 0.06, 0.5, 0.5, 0.95, 0, 0)
    for (const x of [-1, 1]) k.beam('', 'metal', [x, 0.1, 0], [x, 1.25, 0], 0.05)
    k.beam('', 'metal', [-1, 1.25, 0], [1, 1.25, 0], 0.05)
    k.beam('', 'metal', [-1, 0.15, 0], [1, 0.15, 0], 0.05)
    k.beam('', 'metal', [-1, 1.25, 0], [1, 0.15, 0], 0.03)
    for (let i = 1; i < 8; i++) k.beam('', 'metal', [-1 + i * 0.25, 0.15, 0], [-1 + i * 0.25, 1.25, 0], 0.015)
    for (let i = 1; i < 5; i++) k.beam('', 'metal', [-1, 0.15 + i * 0.22, 0], [1, 0.15 + i * 0.22, 0], 0.012)
    k.end()
  }
  for (let i = 0; i < 4; i++) panel(-3.5 + i * 2.2, -4.4, 0)
  for (let i = 0; i < 3; i++) panel(-4.8, -2.8 + i * 2.3, Math.PI / 2)
  for (let i = 0; i < 3; i++) panel(4.6, -2.8 + i * 2.3, Math.PI / 2)
  panel(-3.4, 4.4, 0)
  panel(3.4, 4.4, 0)
  k.end()
  k.push('hazard barrier boards')
  for (const [x, z, ry] of [[-2.2, 3.9, 0.1], [2.2, 3.9, -0.1], [0.0, -1.2, 0]] as number[][]) {
    k.push('', x, 0, z, ry)
    for (const sx of [-1, 1]) k.box('', 'ink', 0.05, 0.75, 0.05, sx * 0.6, 0, 0)
    for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'canvasWhite' : 'red', 0.2, 0.28, 0.04, -0.7 + i * 0.2 + 0.1, 0.55, 0)
    k.end()
  }
  k.end()
  k.push('coming soon sign', 2.8, 0, 5.2, -0.1)
  for (const sx of [-1, 1]) {
    k.box('', 'trunk', 0.12, 1.9, 0.12, sx * 0.8, 0, 0)
    k.cone('', 'trunk', 0.09, 0.1, sx * 0.8, 1.9, 0, 4)
  }
  k.box('', 'woodLight', 1.7, 1.0, 0.06, 0, 0.8, 0)
  k.box('', 'canvasWhite', 1.6, 0.9, 0.06, 0, 0.85, 0.03)
  k.box('', 'red', 0.2, 0.6, 0.07, -0.55, 1.0, 0.04)
  k.box('', 'red', 0.5, 0.2, 0.07, -0.55, 1.2, 0.04)
  for (let l = 0; l < 2; l++) for (let i = 0; i < 4; i++) k.box('', 'ink', 0.18 - (i % 2) * 0.05, 0.07, 0.07, 0.0 + i * 0.25 - 0.1, 1.45 - l * 0.28, 0.04)
  k.end()
  // site hut and portable toilet
  k.push('site hut', -5.9, 0, -0.5, Math.PI / 2)
  for (const x of [-0.9, 0.9]) k.box('', 'concrete', 0.3, 0.2, 0.9, x, 0, 0)
  k.box('', 'canvasWhite', 2.4, 1.4, 1.4, 0, 0.2, 0)
  k.box('', 'cabinShade', 2.5, 0.08, 1.5, 0, 1.6, 0)
  k.box('', 'sea', 0.9, 0.5, 0.05, -0.55, 0.85, 0.72)
  k.box('', 'ink', 1.0, 0.04, 0.07, -0.55, 0.8, 0.72)
  k.box('', 'ink', 1.0, 0.04, 0.07, -0.55, 1.35, 0.72)
  k.box('', 'red', 0.7, 1.2, 0.05, 0.8, 0.25, 0.72)
  k.box('', 'woodLight', 1.0, 0.1, 0.4, 0.8, 0.0, 0.95)
  k.box('', 'metal', 0.3, 0.2, 0.3, -0.7, 1.68, 0.0)
  k.end()
  k.push('portable toilet', -5.9, 0, 1.7, Math.PI / 2)
  k.box('', 'teal', 0.8, 1.6, 0.8, 0, 0.1, 0)
  k.box('', 'canvasWhite', 0.84, 0.1, 0.84, 0, 1.7, 0)
  k.box('', 'cabinShade', 0.55, 1.3, 0.03, 0, 0.2, 0.41)
  k.box('', 'red', 0.1, 0.12, 0.04, 0.15, 0.95, 0.43)
  k.box('', 'sea', 0.3, 0.1, 0.04, 0, 1.45, 0.42)
  k.end()

  // ---------------------------------------------------------------- props
  k.as('prop')
  const b1 = k.person('builder on scaffold', { pose: 'stand', shirt: 'red', skin: 'skinB' }, 2.35, 2.1, -1.4, -Math.PI / 2)
  hat(k, b1, 'mustard')
  const b2 = k.person('builder guiding the load', { pose: 'stand', shirt: 'teal', skin: 'skinA' }, 3.2, 0, 2.1, -2.2)
  hat(k, b2, 'mustard')
  const wave = k.rigArm(b2, 'R')
  const b3 = k.person('builder carrying plank', { pose: 'walk', shirt: 'sea', skin: 'skinC', swing: 0.3 }, 0.9, 0, 3.0, Math.PI / 2)
  hat(k, b3, 'mustard')
  k.into(b3, () => k.box('', 'woodLight', 0.1, 0.07, 1.8, 0.28, 1.3, 0.0))
  const lead = k.person('site lead', { pose: 'stand', shirt: 'canvasWhite', skin: 'skinA' }, -1.4, 0, 3.0, Math.PI)
  hat(k, lead, 'red')
  k.into(lead, () => {
    k.cyl('', 'canvasWhite', 0.04, 0.04, 0.45, 0.22, 0.95, 0.2, 8, { rot: [Math.PI / 2 - 0.3, 0, 0] })
    k.cyl('', 'red', 0.042, 0.042, 0.05, 0.22, 0.95, 0.1, 8, { rot: [Math.PI / 2 - 0.3, 0, 0] })
  })
  k.push('wheelbarrow', 1.5, 0, 2.7, 0.7)
  k.plan('', 'red', [[-0.35, -0.3], [0.35, -0.22], [0.35, 0.22], [-0.35, 0.3]], 0.22, 0.1, 0.4, 0)
  k.ball('', 'sand', 0.3, 0.1, 0.62, 0, 1, { scale: [1.1, 0.5, 0.8] })
  k.ring('', 'ink', 0.18, 0.045, 0.5, 0.2, 0, 0, TAU, { rot: [0, Math.PI / 2, 0] })
  for (const s of [-1, 1]) {
    k.beam('', 'woodLight', [-0.3, 0.45, s * 0.25], [-0.85, 0.7, s * 0.28], 0.05)
    k.beam('', 'metal', [-0.25, 0.4, s * 0.25], [-0.3, 0.0, s * 0.25], 0.04)
    k.beam('', 'metal', [0.15, 0.4, s * 0.2], [0.5, 0.2, s * 0.05], 0.04)
  }
  k.end()
  k.push('cement mixer', 1.0, 0, 1.2, 0.5)
  k.cyl('', 'red', 0.22, 0.42, 0.4, 0, 0.55, 0, 10, { rot: [0, 0, 0.4] })
  k.cyl('', 'red', 0.42, 0.22, 0.4, -0.15, 0.93, 0, 10, { rot: [0, 0, 0.4] })
  k.ring('', 'metal', 0.4, 0.03, 0, 0.78, 0, 0, TAU, { rot: [Math.PI / 2 - 0.0, 0, 0.4], thin: true })
  k.beam('', 'metal', [-0.4, 0.15, -0.3], [0, 0.7, 0], 0.05)
  k.beam('', 'metal', [0.4, 0.15, -0.3], [0, 0.7, 0], 0.05)
  k.beam('', 'metal', [-0.4, 0.15, 0.3], [0, 0.7, 0], 0.05)
  k.beam('', 'metal', [0.4, 0.15, 0.3], [0, 0.7, 0], 0.05)
  for (const z of [-0.32, 0.32]) k.ring('', 'ink', 0.15, 0.04, 0.0, 0.17, z, 0, TAU)
  k.end()
  for (const [i, p] of ([[3.5, 0.5], [3.9, 1.3]] as V2[]).entries()) {
    k.push(`sand pile ${i + 1}`, p[0], 0, p[1])
    k.cone('', 'sand', 0.55 - i * 0.1, 0.55 - i * 0.1, 0, 0, 0, 8)
    k.cone('', 'sandWet', 0.2, 0.2, 0.15, 0, 0.1, 6)
    k.end()
  }
  k.push('gravel pile', 3.0, 0, -2.3)
  k.cone('', 'rock', 0.6, 0.5, 0, 0, 0, 7)
  for (let i = 0; i < 6; i++) k.ball('', i % 2 ? 'rockLight' : 'rockDark', 0.06, Math.cos(i * 1.1) * 0.5, 0.03, Math.sin(i * 1.1) * 0.5, 0)
  k.end()
  k.push('timber stack', -3.7, 0, -1.0, 0.1)
  for (const [x, y, z] of [[0, 0, -0.25], [0, 0, 0], [0, 0, 0.25], [0, 0.12, -0.12], [0, 0.12, 0.12], [0, 0.24, 0], [0, 0.0, -0.5], [0, 0.12, 0.38]] as number[][]) k.box('', (x + y + z) % 0.2 > 0.1 ? 'wood' : 'woodLight', 2.0, 0.1, 0.22, x, y, z)
  for (const x of [-0.7, 0.7]) k.box('', 'trunk', 0.1, 0.06, 1.4, x, -0.06, 0)
  k.end()
  k.push('brick pallet', 0.2, 0, -3.4)
  k.box('', 'woodLight', 1.1, 0.14, 0.9, 0, 0, 0)
  for (let l = 0; l < 3; l++) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.box('', 'red', 0.24, 0.07, 0.1, -0.4 + i * 0.27, 0.14 + l * 0.08, -0.15 + j * 0.3 + (l % 2) * 0.05)
  k.end()
  for (const [i, p] of ([[-1.5, 4.3], [1.4, 4.3], [-0.1, 4.3], [2.9, 3.4]] as V2[]).entries()) cone(k, `traffic cone ${i + 1}`, p[0], 0, p[1])
  k.push('tool box 1', 2.4, 2.05, 0.4)
  k.box('', 'red', 0.5, 0.2, 0.25, 0, 0, 0)
  k.box('', 'metal', 0.3, 0.03, 0.03, 0, 0.24, 0)
  k.end()
  k.push('tool box 2', 0.4, 0, 3.7, 0.4)
  k.box('', 'mustard', 0.55, 0.22, 0.28, 0, 0, 0)
  k.box('', 'metal', 0.3, 0.03, 0.03, 0, 0.26, 0)
  k.end()
  k.push('ground ladder', -0.5, 0, -2.4)
  for (const x of [-0.22, 0.22]) k.beam('', 'woodLight', [x, 0, -0.7], [x, 2.2, -0.05], 0.06)
  for (let i = 0; i < 7; i++) k.beam('', 'woodLight', [-0.22, 0.25 + i * 0.3, -0.65 + i * 0.09], [0.22, 0.25 + i * 0.3, -0.65 + i * 0.09], 0.04)
  k.end()
  bucket(k, 'site bucket', -1.7, 0, 2.2, 'mustard')
  k.push('work lamp tripod', -2.5, 0, 1.9, 0.4)
  for (let i = 0; i < 3; i++) k.beam('', 'metal', [0, 1.5, 0], [Math.cos((i * TAU) / 3) * 0.45, 0, Math.sin((i * TAU) / 3) * 0.45], 0.04)
  k.box('', 'ink', 0.3, 0.3, 0.14, 0, 1.5, 0)
  k.end()
  const lampBulb = new LiveMesh(ctx.mats, [{ tag: 'bulb', geo: new THREE.IcosahedronGeometry(0.1, 1).translate(0, 1.65, 0.1).rotateY(0.4).translate(-2.5, 0, 1.9), key: 'canvasWhite' }])
  lampBulb.mesh.userData.prop = 'work lamp bulb'
  k.names.props.add('work lamp bulb')
  k.root.add(lampBulb.mesh)
  k.push('water tank', 3.6, 0, -3.6)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.beam('', 'metal', [sx * 0.4, 0, sz * 0.4], [sx * 0.35, 0.9, sz * 0.35], 0.06)
  k.cyl('', 'canvasWhite', 0.5, 0.5, 0.9, 0, 0.9, 0, 12)
  k.cyl('', 'cabinShade', 0.5, 0.5, 0.06, 0, 1.45, 0, 12)
  k.cyl('', 'metal', 0.06, 0.06, 0.1, 0.5, 1.0, 0, 6, { rot: [0, 0, Math.PI / 2] })
  k.end()
  bin(k, 'site bin', -1.9, 0, 3.9)
  k.push('skip with offcuts', -3.7, 0, 3.7, 0.2)
  k.plan('', 'red', [[-0.9, -0.5], [0.9, -0.5], [0.8, 0.5], [-0.8, 0.5]], 0.8, 0, 0, 0)
  for (let i = 0; i < 6; i++) k.box('', i % 2 ? 'wood' : 'woodLight', 0.8 - i * 0.05, 0.06, 0.12, -0.2 + i * 0.1, 0.8 + (i % 3) * 0.05, -0.15 + i * 0.07, { rot: [0, i * 0.5, 0.08 * i] })
  k.end()
  k.push('stretcher', -5.4, 0, -2.4, 0.3)
  for (const z of [-0.28, 0.28]) k.beam('', 'metal', [-0.1 * Math.sign(z), 0, z], [-0.5 * Math.sign(z) * 0.0, 1.8, z * 1.0], 0.04)
  k.box('', 'canvasWhite', 0.56, 1.8, 0.03, 0, 0.0, 0.0, { rot: [-0.12, 0, 0] })
  k.box('', 'red', 0.1, 0.34, 0.04, 0, 0.9, 0.01, { rot: [-0.12, 0, 0] })
  k.box('', 'red', 0.34, 0.1, 0.04, 0, 1.02, 0.01, { rot: [-0.12, 0, 0] })
  k.end()
  sack(k, 'cement sack 1', 2.9, 0, -0.6, 0.3, 'cabinShade')
  sack(k, 'cement sack 2', 3.4, 0, -1.2, -0.4, 'cabinShade')
  crate(k, 'site crate', -4.0, 0, 0.9, 0.3)
  hat(k, k.person('builder on a break', { pose: 'sit', shirt: 'mustard', skin: 'skinB' }, -4.0, 0.6 - 0.37, 0.9, 1.2), 'mustard')
  k.person('passer-by reading the sign', { pose: 'stand', shirt: 'teal', skin: 'skinA' }, 1.6, 0, 5.9, Math.PI - 0.4)
  k.as('prop')

  k.finish()

  // ---------------------------------------------------------------- motion
  let ph = 0.1
  let lastT = 1220
  const base = A_DELIVER - 25 * DEG
  const place = (): void => {
    const a = base + 25 * DEG * Math.sin(TAU * ph)
    slew.rotation.y = -a
    const hx = MX + REACH * Math.cos(a)
    const hz = MZ + REACH * Math.sin(a)
    let hy = 6.6
    if (ph > 0.15 && ph <= 0.3) hy = lerp(6.6, 4.35, smooth(Math.min(1, (ph - 0.15) / 0.1)))
    else if (ph > 0.3 && ph < 0.42) hy = lerp(4.35, 6.6, smooth((ph - 0.3) / 0.12))
    hook.position.set(hx, hy, hz)
    hook.rotation.y = -a
    cable.position.set(hx, MH - 0.05, hz)
    cable.scale.y = Math.max(0.05, MH - 0.05 - hy - 0.0)
    load.position.set(hx, hy - 0.2, hz)
    load.rotation.y = -a
    load.visible = ph < 0.3 || ph > 0.72 || insp.to > 0
  }
  const update = (t: number, dt: number): void => {
    lastT = t
    insp.step(dt)
    const e = insp.e
    ph = (ph + (dt / 24) * (1 - e)) % 1
    place()
    wave.rotation.z = lerp(0.1, 2.7, e)
    wave.rotation.x = Math.sin(t * 6) * 0.25 * e
    lampBulb.setPal('bulb', e > 0.5 ? 'lamp' : 'canvasWhite')
  }
  update(1220, 0)
  return makeHandle(k, {
    id: 'firstaid',
    update,
    setInspected(on, instant) {
      insp.set(on, instant)
      if (instant) update(lastT, 0)
    },
    extra: new THREE.Box3(new THREE.Vector3(MX - 3, 0, MZ - 3), new THREE.Vector3(MX + REACH + 1, MH + 2.6, MZ + REACH)),
    inspectView: { yaw: 0.6, pitch: 0.28 },
  })
}

export const firstAidHut: StructureModule = { id: 'firstaid', build }
void SLAB
