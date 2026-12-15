import * as THREE from 'three'
import type { ColorKey } from '../core/palette.ts'
import { concatGeometries } from '../core/materials.ts'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { Site, StructureHandle, StructureModule, WorldCtx } from '../core/types.ts'
import { NO_OUTLINE } from '../core/layers.ts'
import { Change, Kit, groundAt, lerp, makeHandle } from './kit.ts'
import type { V2 } from './kit.ts'
import { clothGeo } from './live.ts'
import type { LiveItem } from './live.ts'
import { bicycle, bin, crate, gull, lampPost, sack, umbrella } from './props.ts'

const TAU = Math.PI * 2
const SLOPE = Math.atan2(0.6, 3.4) // awning pitch

function build(ctx: WorldCtx, site: Site): StructureHandle {
  const k = new Kit(ctx)
  const insp = new Change()
  const gy = (x: number, z: number): number => groundAt(ctx, site, x, z)

  // ---------------------------------------------------------------- stall (parts)
  k.as('part')
  k.push('counter base', 0, 0, -1.0)
  k.box('', 'woodLight', 4.4, 1.0, 1.2, 0, 0, 0)
  for (let i = 0; i < 12; i++) k.box('', i % 2 ? 'wood' : 'woodLight', 0.3, 0.9, 0.03, -2.0 + i * 0.364, 0.05, 0.61)
  k.box('', 'trunk', 4.5, 0.08, 1.3, 0, 0, 0)
  k.end()
  k.box('counter top', 'wood', 4.6, 0.1, 1.4, 0, 1.0, -1.0)
  k.push('back shelf frame', 0, 0, -3.1)
  for (const sx of [-1, 1]) k.box('', 'wood', 0.12, 2.2, 0.5, sx * 2.05, 0, 0)
  k.box('', 'woodLight', 4.2, 2.2, 0.04, 0, 0, -0.25)
  for (let i = 0; i < 7; i++) k.box('', 'wood', 0.02, 2.2, 0.01, -1.8 + i * 0.6, 0, -0.225)
  k.beam('', 'wood', [-2.05, 2.2, 0], [2.05, 2.2, 0], 0.12)
  k.end()
  k.push('shelf boards')
  for (const y of [0.6, 1.25, 1.9]) k.box('', 'woodLight', 4.1, 0.05, 0.5, 0, y, -3.1)
  k.end()
  k.push('corner posts')
  for (const [x, z, h] of [[-2.3, -0.3, 2.8], [2.3, -0.3, 2.8], [-2.3, -3.4, 3.3], [2.3, -3.4, 3.3]] as [number, number, number][]) {
    k.box('', 'rock', 0.4, 0.1, 0.4, x, 0, z)
    k.box('', 'trunk', 0.15, h, 0.15, x, 0.1, z)
    k.box('', 'rockLight', 0.22, 0.06, 0.22, x, h + 0.1, z)
    k.box('', 'metal', 0.2, 0.05, 0.2, x, 0.1 + h * 0.5, z)
  }
  k.end()
  k.push('awning frame')
  const fy = 2.88
  const ry = 3.38
  k.beam('', 'metal', [-2.45, fy, -0.3], [2.45, fy, -0.3], 0.06)
  k.beam('', 'metal', [-2.45, ry, -3.4], [2.45, ry, -3.4], 0.06)
  for (const s of [-1, 1]) k.beam('', 'metal', [s * 2.3, fy, -0.3], [s * 2.3, ry, -3.4], 0.06)
  for (let i = -2; i <= 2; i++) k.beam('', 'metal', [i * 1.0, fy, -0.3], [i * 1.0, ry, -3.4], 0.04)
  k.end()
  // awning cloth, live: 8 stripes pitched, ripples
  const cloth = clothGeo(5, 3.55, 16, 6, (i) => (Math.floor(i / 2) % 2 ? 'canvasWhite' : 'red'))
  cloth.rotateX(-(Math.PI / 2 - SLOPE))
  cloth.translate(-2.5, (fy + ry) / 2 + 0.06, -1.85)
  k.as('part')
  const awning = k.live('awning cloth', [{ tag: 'cloth', geo: cloth }], 0, 0, 0)
  const nrm = new THREE.Vector3(0, Math.cos(SLOPE), Math.sin(SLOPE))
  // valance flaps and scallops
  k.box('valance flaps', 'red', 5.0, 0.3, 0.05, 0, fy - 0.24, -0.13)
  k.push('scalloped edge')
  for (let i = 0; i < 8; i++) {
    const pts: V2[] = []
    for (let a = 0; a <= 8; a++) pts.push([-0.3125 + (a / 8) * 0.625, -Math.sin((a / 8) * Math.PI) * 0.26])
    k.prism('', i % 2 ? 'canvasWhite' : 'red', [[-0.3125, 0], ...pts.slice(1, -1).map((p) => [p[0], p[1]] as V2), [0.3125, 0]], 0.04, -2.1875 + i * 0.625, fy - 0.24, -0.1)
  }
  k.end()
  k.push('side wind panels')
  for (const s of [-1, 1]) {
    k.box('', 'canvasWhite', 0.04, 1.0, 3.0, s * 2.28, 1.0, -1.85)
    k.beam('', 'metal', [s * 2.3, 2.0, -0.3], [s * 2.3, 2.0, -3.4], 0.04)
    for (let i = 0; i < 4; i++) k.box('', 'cabinShade', 0.05, 1.0, 0.03, s * 2.3, 1.0, -0.5 - i * 0.9)
  }
  k.end()
  // bulb string along the awning edge
  k.push('bulb string')
  k.rope('', 'ink', [-2.3, fy - 0.12, -0.05], [2.3, fy - 0.12, -0.05], 0.3, 0.015)
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6
    const y = fy - 0.12 - 0.3 * 4 * u * (1 - u)
    k.cyl('', 'metal', 0.025, 0.025, 0.06, -2.3 + u * 4.6, y - 0.06, -0.05, 5)
    k.ball('', 'canvasWhite', 0.07, -2.3 + u * 4.6, y - 0.12, -0.05, 1)
  }
  k.end()
  // shop sign above the awning
  k.push('shop sign', 0, 0, -3.45)
  for (const s of [-1, 1]) k.box('', 'trunk', 0.08, 0.7, 0.08, s * 1.1, 3.3, 0)
  k.box('', 'trunk', 2.6, 0.58, 0.05, 0, 3.5, 0)
  k.box('', 'canvasWhite', 2.4, 0.5, 0.06, 0, 3.54, 0.03)
  for (let i = 0; i < 5; i++) k.box('', 'ink', 0.3 - (i % 2) * 0.1, 0.08, 0.03, -0.9 + i * 0.45, 3.72, 0.07)
  k.box('', 'red', 2.4, 0.05, 0.07, 0, 3.54, 0.03)
  k.end()
  // grill, chimney
  k.push('grill drum', 3.4, 0, -1.8)
  for (let i = 0; i < 3; i++) k.beam('', 'metal', [Math.cos((i * TAU) / 3) * 0.35, 0, Math.sin((i * TAU) / 3) * 0.35], [Math.cos((i * TAU) / 3) * 0.4, 0.45, Math.sin((i * TAU) / 3) * 0.4], 0.05)
  k.cyl('', 'ink', 0.52, 0.45, 0.45, 0, 0.45, 0, 10)
  k.ring('', 'metal', 0.52, 0.03, 0, 0.9, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0], thin: true })
  k.cyl('', 'rockDark', 0.46, 0.46, 0.04, 0, 0.84, 0, 10)
  for (const s of [-1, 1]) k.box('', 'metal', 0.06, 0.1, 0.2, s * 0.58, 0.55, 0)
  k.end()
  k.push('grill lid', 3.4, 0.9, -2.3)
  k.cyl('', 'ink', 0.52, 0.52, 0.05, 0, 0, 0, 10, { rot: [-1.15, 0, 0] })
  k.box('', 'metal', 0.1, 0.05, 0.08, 0, 0.0, -0.06)
  k.end()
  k.push('grate and skewers', 3.4, 0.9, -1.8)
  for (let i = 0; i < 7; i++) k.beam('', 'metal', [-0.44 + i * 0.147, 0.0, -0.4], [-0.44 + i * 0.147, 0.0, 0.4], 0.02)
  for (let i = 0; i < 6; i++) {
    const x = -0.36 + i * 0.145
    k.beam('', 'trunk', [x, 0.04, -0.45], [x, 0.04, 0.45], 0.02)
    for (let d = 0; d < 3; d++) k.ball('', (i + d) % 2 ? 'red' : 'mustard', 0.045, x, 0.07, -0.2 + d * 0.2, 0)
  }
  k.end()
  k.push('chimney pipe', 3.4, 0, -2.45)
  k.cyl('', 'metal', 0.07, 0.07, 2.0, 0, 0.45, 0, 8)
  for (const y of [1.0, 1.7]) k.cyl('', 'metal', 0.1, 0.1, 0.05, 0, y, 0, 8)
  k.cone('', 'metal', 0.2, 0.18, 0, 2.45, 0, 8)
  k.end()
  // counter goods
  k.push('glass jars', 0, 1.1, -1.0)
  for (let i = 0; i < 5; i++) {
    k.cyl('', 'seaShallow', 0.12, 0.12, 0.26, -1.9 + i * 0.3, 0, -0.05, 8)
    k.cyl('', 'metal', 0.125, 0.125, 0.04, -1.9 + i * 0.3, 0.26, -0.05, 8)
    k.ball('', i % 2 ? 'mustard' : 'red', 0.07, -1.9 + i * 0.3, 0.09, -0.05, 0)
  }
  k.end()
  k.push('fruit baskets', 0, 1.1, -1.0)
  for (let b = 0; b < 3; b++) {
    const bx = -0.15 + b * 0.62
    k.cyl('', 'woodLight', 0.25, 0.2, 0.16, bx, 0, 0.0, 8)
    k.ring('', 'wood', 0.25, 0.02, bx, 0.16, 0.0, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
    const keys: ColorKey[] = ['mustard', 'red', 'leafLight']
    for (let i = 0; i < 5; i++) k.ball('', keys[b], 0.065, bx + Math.cos(i * 1.26) * 0.11, 0.2, Math.sin(i * 1.26) * 0.11, 0)
    k.ball('', keys[b], 0.065, bx, 0.25, 0, 0)
  }
  k.end()
  k.push('coconut pile', 2.0, 1.1, -1.05)
  for (const [x, y, z] of [[0, 0.13, 0], [0.28, 0.13, 0], [0.14, 0.13, 0.25], [0.14, 0.13, -0.25], [0.05, 0.36, 0.1], [0.24, 0.36, 0.1], [0.14, 0.58, 0.1]] as number[][]) k.ball('', 'trunk', 0.15, x, y, z, 1)
  k.end()
  k.push('hanging bananas', 1.2, 2.88, -0.35)
  k.beam('', 'metal', [0, 0, 0], [0, -0.2, 0], 0.03)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU
    k.beam('', i % 3 === 0 ? 'leafLight' : 'mustard', [Math.cos(a) * 0.04, -0.2, Math.sin(a) * 0.04], [Math.cos(a) * 0.1, -0.55, Math.sin(a) * 0.1], 0.05, { thin: false })
  }
  k.end()
  k.push('price slate', -0.7, 1.1, -0.5, 0.2)
  k.box('', 'wood', 0.44, 0.34, 0.04, 0, 0, 0, { rot: [-0.25, 0, 0] })
  k.box('', 'ink', 0.38, 0.28, 0.03, 0, 0.03, 0.01, { rot: [-0.25, 0, 0] })
  for (let i = 0; i < 3; i++) k.box('', 'canvasWhite', 0.22 - i * 0.04, 0.025, 0.02, -0.04, 0.22 - i * 0.07, 0.03, { rot: [-0.25, 0, 0] })
  k.end()
  k.push('cash tin', 0.5, 1.1, -1.5)
  k.box('', 'metal', 0.28, 0.14, 0.2, 0, 0, 0)
  k.box('', 'ink', 0.1, 0.03, 0.03, 0, 0.14, 0.1)
  k.end()
  k.push('stools', 0, 0, 0)
  for (const [x, z] of [[-1.7, 0.5], [-0.9, 0.75]] as V2[]) {
    k.cyl('', 'woodLight', 0.2, 0.2, 0.06, x, 0.46, z, 8)
    for (let i = 0; i < 3; i++) k.beam('', 'metal', [x + Math.cos((i * TAU) / 3) * 0.12, 0.47, z + Math.sin((i * TAU) / 3) * 0.12], [x + Math.cos((i * TAU) / 3) * 0.2, 0, z + Math.sin((i * TAU) / 3) * 0.2], 0.035)
    k.ring('', 'metal', 0.16, 0.012, x, 0.2, z, 0, TAU, { rot: [Math.PI / 2, 0, 0], thin: true })
  }
  k.end()
  k.push('water drum', -3.0, 0, -1.3)
  k.cyl('', 'sea', 0.26, 0.26, 0.9, 0, 0, 0, 10)
  for (const y of [0.15, 0.7]) k.ring('', 'metal', 0.265, 0.02, 0, y, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0], thin: true })
  k.cyl('', 'canvasWhite', 0.22, 0.22, 0.05, 0, 0.9, 0, 10)
  k.box('', 'metal', 0.06, 0.06, 0.18, 0, 0.2, 0.3)
  k.box('', 'red', 0.1, 0.03, 0.03, 0, 0.27, 0.4)
  k.end()
  k.push('ice cooler', -3.1, 0, -2.3, 0.2)
  k.box('', 'canvasWhite', 0.8, 0.45, 0.5, 0, 0, 0)
  k.box('', 'sea', 0.84, 0.06, 0.54, 0, 0.45, 0)
  k.box('', 'metal', 0.25, 0.05, 0.05, 0, 0.5, 0.26)
  k.end()
  k.push('shelf goods', 0, 0, -3.1)
  for (let i = 0; i < 9; i++) {
    k.cyl('', i % 3 ? 'metal' : 'red', 0.07, 0.07, 0.2, -1.8 + i * 0.4, 1.9 + 0.05, 0.0, 8)
    k.cyl('', 'canvasWhite', 0.072, 0.072, 0.07, -1.8 + i * 0.4, 1.95 + 0.07, 0.0, 8)
  }
  for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'mustard' : 'teal', 0.3, 0.2, 0.2, -1.7 + i * 0.46, 1.25 + 0.05, 0.05)
  for (let i = 0; i < 7; i++) k.cyl('', i % 2 ? 'leafLight' : 'seaShallow', 0.055, 0.07, 0.3, -1.6 + i * 0.5, 0.6 + 0.05, 0, 6)
  k.end()
  // ---- signpost
  const SX = 1.0
  const SZ = 8.7
  k.push('sign post', SX, 0, SZ)
  k.ball('', 'rock', 0.3, 0.2, 0.1, 0.1, 0, { scale: [1, 0.7, 1] })
  k.ball('', 'rockLight', 0.2, -0.25, 0.05, -0.1, 0, { scale: [1, 0.6, 1] })
  k.box('', 'trunk', 0.15, 2.6, 0.15, 0, 0, 0)
  k.end()
  k.pyramid('sign post cap', 'red', 0.26, 0.26, 0.2, SX, 2.6, SZ)
  // ---- stepping stones, edging
  const SR = [0.4, 0.37, 0.43, 0.38, 0.41, 0.36, 0.44]
  const SXO = [0.25, -0.2, 0.3, -0.25, 0.2, -0.15, 0.1]
  const items: LiveItem[] = []
  const stoneAt: [number, number][] = []
  for (let n = 1; n <= 7; n++) {
    const x = SXO[n - 1]
    const z = 8.7 - 1.3 * (n - 1)
    const y = gy(x, z)
    stoneAt.push([x, z])
    items.push({ tag: `side${n}`, geo: new THREE.CylinderGeometry(SR[n - 1], SR[n - 1] * 1.08, 0.3, 9).rotateY(n).translate(x, y - 0.0, z), key: 'rock' })
    items.push({ tag: `top${n}`, geo: new THREE.CylinderGeometry(SR[n - 1] * 0.93, SR[n - 1] * 0.97, 0.04, 9).rotateY(n).translate(x, y + 0.17, z), key: 'rockLight' })
    k.names.parts.add(`stone ${n}`)
  }
  // arrow boards pivoting on the post
  const arrowH = [1.55, 1.9, 2.2, 2.45]
  const arrowRest = [0.5, -0.95, 2.35, 3.6]
  const arrowEnd = [1.5, 1.62, 1.44, 1.56]
  for (let a = 0; a < 4; a++) {
    const shape: V2[] = [[0.12, -0.12], [1.0, -0.12], [1.22, 0], [1.0, 0.12], [0.12, 0.12]]
    const board = new THREE.ExtrudeGeometry(new THREE.Shape(shape.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: 0.05, bevelEnabled: false })
    board.translate(0, 0, -0.025).rotateX(Math.PI / 2).translate(0, 0.05, 0).translate(SX, arrowH[a], SZ)
    const dashes: THREE.BufferGeometry[] = []
    for (let d = 0; d < 3; d++) dashes.push(new THREE.BoxGeometry(0.2 - d * 0.04, 0.012, 0.04).translate(0.3 + d * 0.28, 0.06, 0).translate(SX, arrowH[a], SZ))
    const merged = concatGeometries([
      { geo: board, pal: PALETTE_KEYS.indexOf(a % 2 ? 'woodLight' : 'canvasWhite') },
      ...dashes.map((g) => ({ geo: g, pal: PALETTE_KEYS.indexOf('ink') })),
    ])
    items.push({ tag: `arrow${a + 1}`, geo: merged })
    k.names.parts.add(`arrow board ${a + 1}`)
  }
  const stones = k.live('stepping stones and arrows', items, 0, 0, 0)
  // edging: pebbles and reeds beside every second stone
  k.push('stone edging')
  for (const n of [1, 3, 5, 7]) {
    const [x, z] = stoneAt[n - 1]
    const s = n % 2 ? 1 : -1
    for (let i = 0; i < 3; i++) k.ball('', i % 2 ? 'rockLight' : 'rock', 0.08 + i * 0.015, x + s * (0.62 + i * 0.12), gy(x, z) + 0.03, z + (i - 1) * 0.15, 0, { scale: [1, 0.6, 1] })
    for (let r = 0; r < 5; r++) k.cone('', 'leafLight', 0.025, 0.4 + r * 0.04, x - s * (0.6 + r * 0.04), gy(x, z), z + (r - 2) * 0.07, 4, { rot: [0.0, 0, s * (0.12 + r * 0.05)] })
  }
  k.end()
  k.box('step', 'woodLight', 2.0, 0.15, 0.5, 0, 0, 0.1)
  k.box('step edge', 'wood', 2.1, 0.04, 0.55, 0, 0.15, 0.1)

  // ---------------------------------------------------------------- props
  k.as('prop')
  k.person('vendor', { pose: 'stand', shirt: 'canvasWhite', skin: 'skinB' }, -0.2, 0, -2.1, 0)
  const helper = k.person('grill helper', { pose: 'armUp', shirt: 'teal', skin: 'skinC' }, 3.0, 0, -0.95, -1.2)
  void helper
  k.person('customer 1', { pose: 'stand', shirt: 'red', skin: 'skinA' }, -1.5, 0, 1.0, Math.PI)
  k.person('customer 2', { pose: 'stand', shirt: 'ink', skin: 'skinB' }, -1.5, 0, 1.8, Math.PI)
  k.person('customer 3', { pose: 'stand', shirt: 'sea', skin: 'skinA' }, -1.5, 0, 2.6, Math.PI)
  k.person('child with parent', { pose: 'stand', shirt: 'mustard', skin: 'skinC' }, -2.0, 0, 1.0, Math.PI, 0.56)
  bicycle(k, 'bike 1', -3.4, 0, 1.4, 1.3, true)
  bicycle(k, 'bike 2', -3.9, 0, 2.6, 1.0, false)
  // pedicab with a sidecar
  k.push('sidecar tricycle', 4.5, 0, 2.4, -0.5)
  for (const z of [-0.45, 0.45]) k.ring('', 'ink', 0.3, 0.035, 0.0, 0.33, z, 0, TAU, { thin: true })
  k.ring('', 'ink', 0.3, 0.035, 0.9, 0.33, 0, 0, TAU, { thin: true })
  k.beam('', 'metal', [0.9, 0.33, 0], [0.9, 0.9, 0], 0.04)
  k.beam('', 'metal', [0.9, 0.9, 0], [0.0, 0.7, 0.0], 0.05)
  k.beam('', 'metal', [0.0, 0.33, 0], [0.0, 0.7, 0], 0.05)
  k.box('', 'ink', 0.2, 0.06, 0.12, 0.35, 0.78, 0)
  k.beam('', 'metal', [0.9, 0.95, -0.25], [0.9, 0.95, 0.25], 0.03)
  k.box('', 'red', 0.8, 0.4, 0.55, -0.1, 0.35, -0.65)
  k.box('', 'red', 0.8, 0.28, 0.04, -0.1, 0.75, -0.9, { rot: [0.3, 0, 0] })
  k.end()
  crate(k, 'stall crate 1', 4.4, 0, -3.1, 0.2)
  crate(k, 'stall crate 2', 5.0, 0, -2.6, -0.3)
  crate(k, 'stall crate 3', 4.45, 0.6, -3.1, 0.5, 0.55)
  sack(k, 'rice sack 1', -4.0, 0, -2.9, 0.4)
  sack(k, 'rice sack 2', -3.5, 0, -3.5, -0.7)
  k.push('gas tank', 4.2, 0, -1.1)
  k.cyl('', 'mustard', 0.2, 0.2, 0.5, 0, 0.05, 0, 10)
  k.ball('', 'mustard', 0.2, 0, 0.55, 0, 1, { scale: [1, 0.5, 1] })
  k.cyl('', 'metal', 0.06, 0.06, 0.1, 0, 0.7, 0, 6)
  k.ring('', 'ink', 0.21, 0.025, 0, 0.1, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0], thin: true })
  k.end()
  bin(k, 'stall bin', -2.5, 0, 2.9)
  k.push('chair stack', -5.6, 0, 3.2, 0.4)
  for (let i = 0; i < 3; i++) {
    k.box('', 'canvasWhite', 0.45, 0.05, 0.45, 0, 0.45 + i * 0.1, 0.0)
    k.box('', 'canvasWhite', 0.45, 0.45, 0.04, 0, 0.5 + i * 0.1, -0.22, { rot: [-0.15, 0, 0] })
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'canvasWhite', 0.04, 0.45, 0.04, sx * 0.2, 0, sz * 0.2)
  k.end()
  k.push('sleeping dog', -1.2, 0, -2.5, 0.8)
  k.ball('', 'trunk', 0.2, 0, 0.16, 0, 1, { scale: [1.3, 0.7, 0.8] })
  k.ball('', 'trunk', 0.11, 0.3, 0.14, 0.02, 1)
  k.ball('', 'woodLight', 0.06, 0.4, 0.12, 0.02, 0)
  for (const s of [-1, 1]) k.cone('', 'rockDark', 0.05, 0.12, 0.28, 0.2, s * 0.08, 4, { rot: [s * 0.4, 0, 0] })
  k.beam('', 'trunk', [-0.28, 0.12, 0], [-0.5, 0.1, 0.12], 0.04)
  k.end()
  // umbrella table
  k.push('umbrella table', -4.6, 0, 4.4)
  k.cyl('', 'woodLight', 0.5, 0.5, 0.05, 0, 0.72, 0, 10)
  k.cyl('', 'metal', 0.04, 0.05, 0.72, 0, 0, 0, 6)
  k.cyl('', 'metal', 0.25, 0.28, 0.04, 0, 0, 0, 8)
  k.box('', 'red', 0.18, 0.04, 0.18, 0.1, 0.77, 0.05)
  k.ball('', 'canvasWhite', 0.1, -0.15, 0.82, -0.08, 1, { scale: [1, 0.5, 1] })
  k.end()
  umbrella(k, 'table umbrella', -4.6, 0, 4.4, 'teal', 'canvasWhite', 2.3, 1.2, 0)
  for (const [i, p] of ([[-5.5, 4.2], [-3.8, 4.7]] as V2[]).entries()) {
    k.push(`table chair ${i + 1}`, p[0], 0, p[1], i ? -1.9 : 1.4)
    k.box('', 'canvasWhite', 0.4, 0.04, 0.4, 0, 0.42, 0)
    k.box('', 'canvasWhite', 0.4, 0.4, 0.04, 0, 0.46, -0.2)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'metal', 0.035, 0.42, 0.035, sx * 0.17, 0, sz * 0.17)
    k.end()
  }
  k.person('diner', { pose: 'sit', shirt: 'mustard', skin: 'skinA' }, -5.5, 0.44 - 0.37, 4.2, 1.5)
  lampPost(k, 'lamp post 1', -1.9, 0, 6.2, 2.5)
  lampPost(k, 'lamp post 2', 2.0, 0, 6.6, 2.5, Math.PI)
  k.push('chalk board', -0.9, 0, 7.9, 0.4)
  for (const s of [-1, 1]) k.box('', 'woodLight', 0.7, 0.95, 0.05, 0, 0, s * 0.2, { rot: [-s * 0.2, 0, 0] })
  k.box('', 'ink', 0.58, 0.7, 0.03, 0, 0.12, 0.25, { rot: [-0.2, 0, 0] })
  for (let i = 0; i < 3; i++) k.box('', 'canvasWhite', 0.4 - i * 0.07, 0.03, 0.02, 0, 0.62 - i * 0.14, 0.3, { rot: [-0.2, 0, 0] })
  k.end()
  gull(k, 'gull on sign 1', -0.8, 3.82, -3.42, 0.3)
  gull(k, 'gull on sign 2', 0.85, 3.82, -3.42, -0.5)

  k.names.parts.add('grill smoke')
  k.finish()

  // ---------------------------------------------------------------- motion
  const smoke = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.5, 1),
    ctx.mats.toonPal(),
    4,
  )
  const sg = smoke.geometry
  sg.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(sg.getAttribute('position').count).fill(PALETTE_KEYS.indexOf('smoke')), 1))
  smoke.layers.set(NO_OUTLINE)
  smoke.userData.dynamic = true
  smoke.frustumCulled = false
  smoke.userData.part = 'grill smoke'
  k.root.add(smoke)
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const v = new THREE.Vector3()
  const sc = new THREE.Vector3()
  const pivots = stoneAt.length
  void pivots
  let lastT = 1220
  let flash = 99
  let wasInspected = false
  const update = (t: number, dt: number): void => {
    lastT = t
    insp.step(dt)
    const e = insp.e
    // awning ripples 0.02 m
    awning.deform('cloth', (x, y, z, o) => {
      const w = 0.02 * Math.sin(TAU * 0.55 * t + x * 2.1 + y * 1.3) + 0.012 * Math.sin(TAU * 0.9 * t - x * 3.4)
      o.set(x + nrm.x * w, y + nrm.y * w, z + nrm.z * w)
    })
    // smoke: 4 puffs, one spawned every 1.2 s, 4 s life
    const dir = ctx.wind.dir
    for (let i = 0; i < 4; i++) {
      const age = (((t + i * 1.2) % 4.8) + 4.8) % 4.8
      if (age > 4) {
        m4.makeScale(0, 0, 0)
      } else {
        const u = age / 4
        const s = lerp(0.25, 0.9, u) * (u > 0.85 ? (1 - u) / 0.15 : 1)
        v.set(3.4 + dir.x * 0.3 * age + Math.sin(age * 1.7 + i) * 0.05, 2.7 + 0.6 * age, -2.45 + dir.y * 0.3 * age)
        q.setFromAxisAngle(sc.set(0, 1, 0), i)
        m4.compose(v, q, sc.set(s, s, s))
      }
      smoke.setMatrixAt(i, m4)
    }
    smoke.instanceMatrix.needsUpdate = true
    // inspect: stones light in order once, arrows swing to point along the stones
    if (insp.to > 0 && !wasInspected) flash = insp.v >= 1 ? 99 : 0
    wasInspected = insp.to > 0
    flash += dt
    for (let n = 1; n <= 7; n++) {
      const lit = flash >= (n - 1) * 0.09 && flash < (n - 1) * 0.09 + 0.12
      stones.setPal(`top${n}`, lit ? 'canvasWhite' : 'rockLight')
    }
    for (let a = 0; a < 4; a++) {
      const ang = lerp(arrowRest[a], arrowEnd[a], e)
      m4.makeTranslation(SX, 0, SZ).multiply(new THREE.Matrix4().makeRotationY(ang)).multiply(new THREE.Matrix4().makeTranslation(-SX, 0, -SZ))
      stones.setMatrix(`arrow${a + 1}`, m4)
    }
  }
  update(1220, 0)
  smoke.userData.part = undefined
  return makeHandle(k, {
    id: 'stall',
    extra: new THREE.Box3(new THREE.Vector3(2.9, 0, -3), new THREE.Vector3(4.2, 5.2, -1.9)).union(new THREE.Box3(new THREE.Vector3(SX - 1.3, 1.4, SZ - 1.3), new THREE.Vector3(SX + 1.3, 2.7, SZ + 1.3))),
    update,
    setInspected(on, instant) {
      insp.set(on, instant)
      if (instant) {
        flash = 99
        update(lastT, 0)
      }
    },
    inspectView: { yaw: 0.6, pitch: 0.28 },
  })
}

export const marketStall: StructureModule = { id: 'stall', build }
