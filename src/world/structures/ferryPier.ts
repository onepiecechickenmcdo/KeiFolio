import * as THREE from 'three'
import { ferryAt, formatMmSs } from '../core/timetable.ts'
import { DAY } from '../core/palette.ts'
import { FERRY_ROUTE, PIER } from '../core/sites.ts'
import type { Site, StructureHandle, StructureModule, WorldCtx } from '../core/types.ts'
import { Change, Kit, lerp, makeHandle, smooth, toLocal } from './kit.ts'
import type { V2 } from './kit.ts'
import { clothGeo, flutter } from './live.ts'
import { bicycle, bin, bucket, crate, gull, lampPost, ropeCoil, sack } from './props.ts'
import { rail } from './props.ts'

const TAU = Math.PI * 2
const D = 0.9 // pier deck top
const HEAD1 = Math.hypot(PIER.head[0] - PIER.root[0], PIER.head[1] - PIER.root[1]) // 13.76
const HEAD0 = HEAD1 - 4
const BERTH_Z = HEAD1 + 4.2 // ferry centre z: 2.1 gap + 2.1 half beam
const DECK = 0.65 // ferry deck above waterline

function easeTrip(tau: number): number {
  // 78 s of motion: 30 s ease-in, 18 s cruise, 30 s ease-out; speed 1/48 per second
  const v = 1 / 48
  if (tau <= 0) return 0
  if (tau < 30) return (v * tau * tau) / 60
  if (tau < 48) return v * (15 + (tau - 30))
  if (tau < 78) return 1 - (v * (78 - tau) * (78 - tau)) / 60
  return 1
}

function boardCanvas(): { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } | null {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 32
  const ctx = c.getContext('2d')
  if (!ctx) return null
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.magFilter = THREE.NearestFilter
  tex.minFilter = THREE.NearestFilter
  return { ctx, tex }
}

export function buildFerry(ctx: WorldCtx, site: Site): StructureHandle {
  const k = new Kit(ctx)
  const seaY = ctx.mode === 'solo' ? 0.02 : -ctx.ground.heightAt(site.x, site.z)
  const insp = new Change()

  // ---------------------------------------------------------------- pier (parts)
  k.as('part')
  // deck planks: cross planks on the stem, then the T-head
  k.push('deck planks')
  for (let z = 0.16, i = 0; z < HEAD0 - 0.1; z += 0.34, i++) k.box('', i % 2 ? 'woodLight' : 'wood', 3, 0.15, 0.3, 0, D - 0.15, z)
  for (let z = HEAD0 + 0.16, i = 0; z < HEAD1 - 0.1; z += 0.34, i++) k.box('', i % 2 ? 'woodLight' : 'wood', 10, 0.15, 0.3, 0, D - 0.15, z)
  k.end()
  k.push('deck joists')
  for (const x of [-1.1, 1.1]) k.box('', 'trunk', 0.14, 0.2, HEAD0 + 0.2, x, D - 0.36, 0)
  for (const x of [-4, -2, 0, 2, 4]) k.box('', 'trunk', 0.14, 0.2, 4.0, x, D - 0.36, HEAD0)
  k.box('', 'trunk', 3.1, 0.2, 0.14, 0, D - 0.36, 0.05)
  k.end()
  k.push('deck fascia')
  for (const s of [-1, 1]) k.box('', 'trunk', 0.05, 0.22, HEAD0, s * 1.53, D - 0.32, 0)
  k.box('', 'trunk', 10.1, 0.22, 0.05, 0, D - 0.32, HEAD0)
  for (const s of [-1, 1]) k.box('', 'trunk', 0.05, 0.22, 4, s * 5.03, D - 0.32, HEAD0)
  k.box('', 'trunk', 3.0, 0.22, 0.05, 0, D - 0.32, HEAD1 - 0.02)
  k.end()
  k.push('pilings')
  const pil = (x: number, z: number): void => {
    k.cyl('', 'trunk', 0.18, 0.2, D + 0.2 - (seaY - 2.4), x, seaY - 2.4, z, 8)
    k.ring('', 'metal', 0.2, 0.025, x, D - 0.7, z, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
    k.cyl('', 'metal', 0.21, 0.21, 0.05, x, D + 0.2, z, 8)
    k.cone('', 'trunk', 0.18, 0.08, x, D + 0.25, z, 8)
  }
  for (const x of [-1.62, 1.62]) for (const z of [1, 3, 5, 7, 9]) pil(x, z)
  for (const x of [-4.8, -2.4, 0, 2.4, 4.8]) for (const z of [HEAD0 + 0.2, HEAD1 - 0.25]) pil(x, z)
  k.end()
  k.push('cross braces')
  for (const z of [1, 5, 9]) {
    k.beam('', 'trunk', [-1.62, D - 0.5, z], [1.62, D - 1.7, z], 0.1)
    k.beam('', 'trunk', [1.62, D - 0.5, z], [-1.62, D - 1.7, z], 0.1)
  }
  for (const z of [HEAD0 + 0.2, HEAD1 - 0.25]) {
    k.beam('', 'trunk', [-4.8, D - 0.5, z], [-2.4, D - 1.7, z], 0.1)
    k.beam('', 'trunk', [2.4, D - 0.5, z], [4.8, D - 1.7, z], 0.1)
  }
  k.end()
  rail(k, 'pier railing', 'woodLight', [-1.42, 0.4], [-1.42, HEAD0], D, 1, 1.5, 'rope')
  rail(k, 'pier railing right', 'woodLight', [1.42, 0.4], [1.42, HEAD0], D, 1, 1.5, 'rope')
  rail(k, 'head railing', 'woodLight', [-1.42, HEAD0], [-4.9, HEAD0], D, 1, 1.5, 'rope')
  rail(k, 'head railing right', 'woodLight', [1.42, HEAD0], [4.9, HEAD0], D, 1, 1.5, 'rope')
  rail(k, 'head railing sides', 'woodLight', [-4.9, HEAD0], [-4.9, HEAD1 - 0.1], D, 1, 1.4, 'rope')
  rail(k, 'head railing sides right', 'woodLight', [4.9, HEAD0], [4.9, HEAD1 - 0.1], D, 1, 1.4, 'rope')
  rail(k, 'head railing outer', 'woodLight', [-4.9, HEAD1 - 0.1], [-2.2, HEAD1 - 0.1], D, 1, 1.4, 'rope')
  rail(k, 'head railing outer right', 'woodLight', [2.2, HEAD1 - 0.1], [4.9, HEAD1 - 0.1], D, 1, 1.4, 'rope')
  for (const [i, p] of ([[-4.3, HEAD0 + 1], [4.3, HEAD0 + 1], [0, 5]] as V2[]).entries()) lampPost(k, `pier lamp ${i + 1}`, p[0], D, p[1], 2.6, i === 2 ? Math.PI : 0)
  k.push('cleats')
  for (const x of [-4.5, -3.2, -2.0, 2.0, 3.2, 4.5]) {
    k.box('', 'metal', 0.22, 0.04, 0.12, x, D, HEAD1 - 0.3)
    k.box('', 'metal', 0.07, 0.1, 0.07, x, D + 0.04, HEAD1 - 0.3)
    k.box('', 'metal', 0.36, 0.05, 0.07, x, D + 0.12, HEAD1 - 0.3)
  }
  k.end()
  // ladder down to the water, beside the stem
  k.push('ladder', 1.9, 0, 8.2)
  for (const x of [-0.22, 0.22]) k.beam('', 'metal', [x, D + 0.55, 0], [x, seaY - 1.2, 0], 0.05)
  for (let y = seaY - 1.0; y < D + 0.4; y += 0.32) k.beam('', 'metal', [-0.22, y, 0], [0.22, y, 0], 0.035)
  k.end()
  // ticket booth at the pier root (hollow, so the seller shows through the window)
  k.push('ticket booth', -3.3, 0, 1.9, Math.PI / 2)
  k.box('', 'concrete', 2.3, 0.15, 1.9, 0, 0, 0)
  k.box('', 'hull', 2, 2.4, 0.1, 0, 0.15, -0.75)
  for (const sx of [-1, 1]) k.box('', 'hull', 0.1, 2.4, 1.6, sx * 0.95, 0.15, 0)
  k.box('', 'hull', 2, 1.05, 0.1, 0, 0.15, 0.75)
  k.box('', 'hull', 2, 0.62, 0.1, 0, 1.93, 0.75)
  for (const sx of [-1, 1]) k.box('', 'hull', 0.425, 0.73, 0.1, sx * 0.7875, 1.2, 0.75)
  k.box('', 'cabinShade', 2.04, 0.4, 0.04, 0, 0.15, 0.79)
  k.plan('', 'red', [[-1.2, -1], [1.2, -1], [1.2, 1], [-1.2, 1]], 0.14, 0, 2.55, 0)
  k.box('', 'red', 2.4, 0.1, 0.05, 0, 2.5, 0.99)
  k.pyramid('', 'red', 2.1, 1.7, 0.45, 0, 2.69, 0)
  k.box('', 'woodLight', 1.9, 0.05, 1.4, 0, 0.2, 0)
  k.end()
  k.push('booth window', -3.3, 0, 1.9, Math.PI / 2)
  k.box('', 'ink', 1.3, 0.05, 0.14, 0, 1.2, 0.76)
  k.box('', 'ink', 1.3, 0.05, 0.14, 0, 1.93, 0.76)
  for (const sx of [-1, 1]) k.box('', 'ink', 0.05, 0.78, 0.14, sx * 0.62, 1.2, 0.76)
  k.box('', 'sea', 0.3, 0.68, 0.05, -0.4, 1.25, 0.82)
  k.box('', 'woodLight', 1.5, 0.06, 0.3, 0, 1.15, 0.9)
  k.end()
  k.push('booth sign', -3.3, 0, 1.9, Math.PI / 2)
  k.box('', 'canvasWhite', 1.4, 0.3, 0.05, 0, 2.15, 0.8)
  for (let i = 0; i < 5; i++) k.box('', 'ink', 0.16, 0.06, 0.02, -0.5 + i * 0.25, 2.27, 0.84)
  k.end()
  k.push('booth door', -3.3, 0, 1.9, Math.PI / 2)
  k.box('', 'cabinShade', 0.8, 1.7, 0.05, 0.5, 0.15, -0.8)
  k.box('', 'ink', 0.06, 0.06, 0.04, 0.78, 1.0, -0.84)
  k.end()
  // waiting bench under a small canopy
  k.push('waiting canopy', 3.7, 0, 1.7, -Math.PI / 2)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box('', 'metal', 0.18, 0.05, 0.18, sx * 1.9, 0, sz * 0.45)
    k.box('', 'metal', 0.07, 2.2, 0.07, sx * 1.9, 0.05, sz * 0.45)
  }
  for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'canvasWhite' : 'red', 0.5, 0.06, 1.2, -1.75 + i * 0.5, 2.3, 0, { rot: [0.0, 0, 0] })
  for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'canvasWhite' : 'red', 0.5, 0.2, 0.04, -1.75 + i * 0.5, 2.1, 0.62)
  k.end()
  k.push('waiting bench', 3.7, 0, 1.7, -Math.PI / 2)
  for (let i = 0; i < 3; i++) k.box('', 'woodLight', 3.2, 0.05, 0.13, 0, 0.45, -0.15 + i * 0.15 - 0.2)
  for (const sx of [-1, 1]) {
    k.box('', 'metal', 0.06, 0.45, 0.5, sx * 1.4, 0, -0.2)
    k.box('', 'metal', 0.06, 0.5, 0.06, sx * 1.4, 0.45, -0.43)
  }
  k.box('', 'woodLight', 3.2, 0.3, 0.04, 0, 0.7, -0.44)
  k.end()
  // departure board at the pier root, facing the path
  k.push('board posts', 1.6, 0, -0.9, Math.PI)
  for (const x of [-0.7, 0.7]) {
    k.box('', 'metal', 0.22, 0.08, 0.22, x, 0, 0)
    k.box('', 'metal', 0.12, 2.2, 0.12, x, 0.08, 0)
    k.cone('', 'metal', 0.08, 0.1, x, 2.28, 0, 6)
  }
  k.end()
  k.push('board frame', 1.6, 0, -0.9, Math.PI)
  k.box('', 'metal', 1.8, 1.1, 0.1, 0, 1.1, -0.02)
  k.end()
  k.push('board face', 1.6, 0, -0.9, Math.PI)
  k.box('', 'ink', 1.6, 0.9, 0.06, 0, 1.2, 0.03)
  k.end()
  k.push('board cells', 1.6, 0, -0.9, Math.PI)
  for (const [row, y] of ([[0, 1.55], [1, 1.35]] as [number, number][])) {
    for (let i = 0; i < 9; i++) k.box('', 'canvasWhite', i === 4 ? 0.04 : 0.1 + ((i + row) % 3) * 0.04, 0.08, 0.02, -0.65 + i * 0.16, y - 0.4 + 0.4, 0.07)
  }
  k.end()
  let board: { ctx: CanvasRenderingContext2D; tex: THREE.CanvasTexture } | null = null
  let boardMesh: THREE.Mesh | null = null
  k.push('board countdown strip', 1.6, 0, -0.9, Math.PI)
  board = boardCanvas()
  if (board) {
    const bg = new THREE.PlaneGeometry(1.4, 0.35)
    bg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(1), 3))
    // same flags as the shell marks so both share one shader program
    boardMesh = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: board.tex, vertexColors: true, alphaTest: 0.05, toneMapped: false }))
    boardMesh.position.set(0, 1.58, 0.075)
    boardMesh.userData.dynamic = true
    k.cur.add(boardMesh)
  }
  k.end()

  // ---------------------------------------------------------------- ferry (parts)
  const ferry = k.dyn('ferry', 0, seaY, BERTH_Z)
  ferry.rotation.order = 'YXZ'
  const hull: V2[] = [[-7, -2.1], [4, -2.1], [7, -0.6], [7, 0.6], [4, 2.1], [-7, 2.1]]
  k.plan('hull lower', 'hull', hull, 1.0, 0, -0.35, 0)
  k.plan('hull stripe', 'red', hull.map((p) => [p[0] * 1.004, p[1] * 1.012] as V2), 0.25, 0, -0.12, 0)
  k.push('rub rail')
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]
    const b = hull[(i + 1) % hull.length]
    k.beam('', 'trunk', [a[0] * 1.01, 0.45, a[1] * 1.03], [b[0] * 1.01, 0.45, b[1] * 1.03], 0.14, { thin: false })
  }
  k.end()
  k.plan('bow deck', 'woodLight', [[3.5, -1.9], [4.0, -1.9], [6.7, -0.5], [6.7, 0.5], [4.0, 1.9], [3.5, 1.9]], 0.1, 0, DECK, 0)
  k.plan('stern deck', 'woodLight', [[-6.9, -1.9], [-4.5, -1.9], [-4.5, 1.9], [-6.9, 1.9]], 0.1, 0, DECK, 0)
  k.push('deck planks line')
  for (let i = 0; i < 8; i++) k.box('', 'wood', 2.4, 0.015, 0.04, -5.7, DECK + 0.1, -1.6 + i * 0.46)
  for (let i = 0; i < 6; i++) k.box('', 'wood', 2.5, 0.015, 0.04, 4.9, DECK + 0.1, -1.4 + i * 0.56)
  k.end()
  k.box('cabin box', 'hull', 8, 1.8, 3.4, -0.5, DECK, 0)
  k.box('cabin skirt', 'cabinShade', 8.04, 0.35, 3.44, -0.5, DECK, 0)
  k.push('cabin windows')
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    const x = -0.5 + (i - 4.5) * 0.75
    k.box('', 'ink', 0.68, 0.6, 0.04, x, DECK + 0.62, s * 1.71)
    k.box('', 'sea', 0.55, 0.45, 0.06, x, DECK + 0.7, s * 1.72)
    k.box('', 'hull', 0.04, 0.45, 0.07, x, DECK + 0.7, s * 1.72)
  }
  k.end()
  k.push('cabin door', -4.5, DECK, 0)
  k.box('', 'trunk', 0.06, 1.62, 1.0, -0.01, 0, 0)
  k.box('', 'cabinShade', 0.08, 1.5, 0.8, -0.03, 0.04, 0)
  k.box('', 'ink', 0.06, 0.2, 0.2, -0.08, 0.7, 0.5 * 0.5)
  k.box('', 'sea', 0.09, 0.4, 0.4, -0.04, 0.95, 0)
  k.end()
  k.plan('cabin roof', 'hull', [[-4.7, -1.9], [3.7, -1.9], [3.7, 1.9], [-4.7, 1.9]], 0.2, 0, DECK + 1.8, 0)
  k.push('cabin roof edge')
  k.box('', 'cabinShade', 8.5, 0.08, 0.06, -0.5, DECK + 1.74, 1.92)
  k.box('', 'cabinShade', 8.5, 0.08, 0.06, -0.5, DECK + 1.74, -1.92)
  k.end()
  rail(k, 'roof rail', 'metal', [-4.5, -1.8], [3.5, -1.8], DECK + 2, 0.6, 1, 'bars')
  rail(k, 'roof rail 2', 'metal', [-4.5, 1.8], [3.5, 1.8], DECK + 2, 0.6, 1, 'bars')
  rail(k, 'roof rail 3', 'metal', [-4.5, -1.8], [-4.5, 1.8], DECK + 2, 0.6, 1, 'bars')
  rail(k, 'roof rail 4', 'metal', [3.5, -1.8], [3.5, 1.8], DECK + 2, 0.6, 1, 'bars')
  rail(k, 'deck railing stern', 'metal', [-6.8, -1.85], [-6.8, 1.85], DECK + 0.1, 0.75, 1.2, 'rope')
  rail(k, 'deck railing stern sides', 'metal', [-6.8, -1.85], [-4.6, -1.85], DECK + 0.1, 0.75, 1.1, 'rope')
  rail(k, 'deck railing stern sides b', 'metal', [-6.8, 1.85], [-4.6, 1.85], DECK + 0.1, 0.75, 1.1, 'rope')
  rail(k, 'deck railing bow', 'metal', [3.6, -1.85], [6.2, -0.6], DECK + 0.1, 0.75, 1.3, 'rope')
  rail(k, 'deck railing bow b', 'metal', [3.6, 1.85], [6.2, 0.6], DECK + 0.1, 0.75, 1.3, 'rope')
  // wheelhouse
  k.box('wheelhouse', 'hull', 2.4, 1.4, 2.4, 2.3, DECK + 2, 0)
  k.push('wheelhouse windows')
  k.box('', 'sea', 0.06, 0.4, 2.0, 3.52, DECK + 2.55, 0)
  for (const s of [-1, 1]) k.box('', 'sea', 1.9, 0.4, 0.06, 2.3, DECK + 2.55, s * 1.22)
  k.box('', 'sea', 0.06, 0.4, 1.6, 1.08, DECK + 2.55, 0)
  for (const s of [-1, 1]) for (const x of [1.5, 2.3, 3.1]) k.box('', 'ink', 0.05, 0.45, 0.08, x, DECK + 2.53, s * 1.23)
  k.end()
  k.plan('wheelhouse roof', 'red', [[-1.35, -1.35], [1.35, -1.35], [1.35, 1.35], [-1.35, 1.35]], 0.15, 2.3, DECK + 3.4, 0)
  k.box('mast', 'metal', 0.08, 2.0, 0.08, 2.0, DECK + 3.55, 0)
  k.box('mast light', 'canvasWhite', 0.15, 0.15, 0.15, 2.0, DECK + 5.55, 0)
  k.box('mast crossbar', 'metal', 0.05, 0.05, 0.8, 2.0, DECK + 5.0, 0)
  k.cone('horn', 'mustard', 0.15, 0.3, 3.1, DECK + 3.55, 0.5, 8, { rot: [0, 0, -Math.PI / 2 + 0.3] })
  k.cyl('horn base', 'metal', 0.07, 0.07, 0.12, 3.1, DECK + 3.55, 0.5, 6)
  // life rings, fenders
  k.push('life rings')
  for (const s of [-1, 1]) for (const x of [-3.3, 2.2]) {
    k.push('', x, DECK + 0.62, s * 1.74, s > 0 ? 0 : Math.PI)
    for (let q = 0; q < 4; q++) k.ring('', q % 2 ? 'red' : 'canvasWhite', 0.3, 0.075, 0, 0, 0, (q * Math.PI) / 2, Math.PI / 2 - 0.02)
    k.box('', 'metal', 0.1, 0.05, 0.08, 0, 0.3, -0.02)
    k.end()
  }
  k.end()
  k.push('fenders')
  for (const s of [-1, 1]) for (const x of [-5.2, -1.8, 1.8, 5.2]) {
    const xx = Math.abs(x) > 5 ? x * 0.98 : x
    k.ring('', 'ink', 0.24, 0.09, xx, 0.2, s * 2.25, 0, TAU)
    k.beam('', 'sail', [xx, 0.5, s * 2.15], [xx, 0.42, s * 2.28], 0.025)
  }
  k.end()
  k.push('bow bollards', 5.2, DECK + 0.1, 0)
  for (const s of [-1, 1]) {
    k.box('', 'metal', 0.3, 0.05, 0.3, 0, 0, s * 1.35)
    k.cyl('', 'metal', 0.07, 0.09, 0.3, 0, 0.05, s * 1.35, 8)
    k.cyl('', 'metal', 0.11, 0.07, 0.07, 0, 0.35, s * 1.35, 8)
  }
  k.end()
  k.push('stern bollards', -5.6, DECK + 0.1, 0)
  for (const s of [-1, 1]) {
    k.box('', 'metal', 0.3, 0.05, 0.3, 0, 0, s * 1.35)
    k.cyl('', 'metal', 0.07, 0.09, 0.3, 0, 0.05, s * 1.35, 8)
    k.cyl('', 'metal', 0.11, 0.07, 0.07, 0, 0.35, s * 1.35, 8)
  }
  k.end()
  k.push('anchor', 6.0, DECK + 0.1, 0.2)
  k.box('', 'metal', 0.08, 0.6, 0.08, 0, 0.02, 0)
  k.box('', 'metal', 0.4, 0.06, 0.06, 0, 0.55, 0)
  k.ring('', 'metal', 0.08, 0.018, 0, 0.66, 0, 0, TAU, { thin: true })
  k.prism('', 'metal', [[-0.2, 0.02], [0, 0.1], [0.2, 0.02], [0, 0.0]], 0.05, 0, 0, 0)
  k.cyl('', 'metal', 0.14, 0.14, 0.1, 0, 0, 0.35, 8)
  k.end()
  k.push('name board')
  for (const s of [-1, 1]) {
    k.box('', 'canvasWhite', 2.2, 0.4, 0.04, -0.5, DECK + 0.1, s * 1.74)
    for (let i = 0; i < 4; i++) k.box('', 'ink', 0.36, 0.07, 0.02, -1.2 + i * 0.5, DECK + 0.27, s * 1.77)
  }
  k.end()
  k.push('stern flag')
  k.box('', 'metal', 0.04, 1.4, 0.04, -6.9, DECK + 0.1, 0)
  k.end()
  k.box('stern bench', 'woodLight', 0.5, 0.06, 3.0, -6.55, DECK + 0.4, 0)
  for (const z of [-1.3, 1.3]) k.box('stern bench legs', 'metal', 0.4, 0.3, 0.06, -6.55, DECK + 0.1, z)
  const pennant = k.live('pennant and flag', [
    { tag: 'pennant', geo: clothGeo(0.7, 0.35, 6, 3, () => 'red', (u) => 1 - u * 0.95).rotateY(Math.PI).translate(2.0, DECK + 5.2, 0) },
    { tag: 'flag', geo: clothGeo(0.5, 0.3, 5, 3, (i) => (i < 3 ? 'red' : 'canvasWhite')).rotateY(Math.PI).translate(-6.9, DECK + 1.35, 0) },
  ], 0, 0, 0)

  // ---------------------------------------------------------------- ferry people (props, they ride the ferry)
  k.as('prop')
  k.free = true
  k.person('ferry passenger 1', { pose: 'stand', shirt: 'sea', skin: 'skinB' }, -5.6, DECK + 0.1, -1.0, Math.PI / 2)
  k.person('ferry passenger 2', { pose: 'stand', shirt: 'canvasWhite', skin: 'skinA' }, -5.2, DECK + 0.1, 0.9, -Math.PI / 2)
  k.person('ferry passenger 3', { pose: 'sit', shirt: 'teal', skin: 'skinC' }, -6.4, DECK + 0.46 - 0.37, -0.6, Math.PI / 2)
  const hand = k.person('deckhand', { pose: 'stand', shirt: 'mustard', skin: 'skinB' }, 5.6, DECK + 0.1, -1.0, Math.PI)
  const handArm = k.rigArm(hand, 'R')
  k.into(hand, () => k.ball('', 'mustard', 0.14, 0, 1.62, 0, 0, { scale: [1.1, 0.5, 1.1] }))
  // foam ring where the hull meets the water (the waterline sits at y = 0: hull spans -0.35 to 0.65)
  k.push('waterline foam')
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i]
    const b = hull[(i + 1) % hull.length]
    k.beam('', 'foam', [a[0] * 1.05, 0.03, a[1] * 1.07], [b[0] * 1.05, 0.03, b[1] * 1.07], 0.14, { thin: true })
  }
  k.end()
  k.end() // ferry group
  k.as('part')
  const wake = k.dyn('wake', 0, seaY, BERTH_Z)
  wake.rotation.order = 'YXZ'
  for (const s of [-1, 1]) {
    k.beam('', 'foam', [-6.9, 0.03, s * 0.9], [-13.5, 0.03, s * 3.2], 0.12, { thin: true })
    k.beam('', 'foam', [-7.4, 0.03, s * 0.3], [-11, 0.03, s * 1.5], 0.1, { thin: true })
  }
  k.end()

  const ropes = k.dyn('mooring ropes')
  k.rope('', 'sail', [4.5, D + 0.12, HEAD1 - 0.3], [5.2, seaY + DECK + 0.45, BERTH_Z - 1.35], 0.5, 0.045)
  k.rope('', 'sail', [-4.5, D + 0.12, HEAD1 - 0.3], [-5.6, seaY + DECK + 0.45, BERTH_Z - 1.35], 0.5, 0.045)
  k.end()

  // gangway: hinged on the pier-head edge
  k.as('part')
  const GL = 2.45
  const gang = k.dyn('gangway', 0, D + 0.04, HEAD1 - 0.12)
  k.push('gangway planks')
  for (let i = 0; i < 11; i++) k.box('', i % 2 ? 'wood' : 'woodLight', 1.1, 0.06, 0.2, 0, 0, 0.11 + i * 0.222)
  k.end()
  k.push('gangway frame')
  for (const s of [-1, 1]) k.box('', 'trunk', 0.09, 0.1, GL, s * 0.52, -0.1, GL / 2)
  k.box('', 'metal', 1.2, 0.05, 0.12, 0, -0.04, 0.06)
  for (let i = 1; i < 6; i++) k.box('', 'trunk', 1.1, 0.025, 0.04, 0, 0.06, i * 0.4)
  k.end()
  k.push('gangway rails')
  for (const s of [-1, 1]) {
    for (const z of [0.1, GL / 2, GL - 0.1]) {
      k.box('', 'metal', 0.05, 0.9, 0.05, s * 0.58, 0.03, z)
      k.cone('', 'metal', 0.04, 0.05, s * 0.58, 0.93, z, 6)
    }
    k.beam('', 'metal', [s * 0.58, 0.93, 0.1], [s * 0.58, 0.93, GL - 0.1], 0.04)
    k.beam('', 'sail', [s * 0.58, 0.5, 0.1], [s * 0.58, 0.5, GL - 0.1], 0.025)
  }
  k.end()
  k.end()
  const gUp = -1.05
  const gDown = Math.atan2(D + 0.04 - (seaY + DECK + 0.12), GL)

  // ---------------------------------------------------------------- pier props
  k.as('prop')
  k.free = false
  // waiting passengers: two sit on the canopy bench, three stand reading the departure board
  const waiting: [string, number, number, number, number, 'red' | 'sea' | 'mustard' | 'canvasWhite' | 'teal' | 'ink', 'skinA' | 'skinB' | 'skinC', 'stand' | 'sit'][] = [
    ['waiting passenger 1', 3.6, 0.08, 0.75, -Math.PI / 2, 'red', 'skinA', 'sit'],
    ['waiting passenger 2', 0.5, 0, -2.5, 0.55, 'teal', 'skinB', 'stand'],
    ['waiting passenger 4', 3.6, 0.08, 2.55, -Math.PI / 2, 'ink', 'skinC', 'sit'],
    ['waiting passenger 5', 2.3, 0, -2.6, -0.35, 'mustard', 'skinA', 'stand'],
    ['waiting passenger 6', 1.4, 0, -3.5, 0.1, 'canvasWhite', 'skinB', 'stand'],
  ]
  for (const [n, x, y, z, yaw, shirt, skin, pose] of waiting) {
    const p = k.person(n, { pose, shirt, skin }, x, y, z, yaw)
    if (n.endsWith('1')) k.into(p, () => { k.box('', 'teal', 0.3, 0.42, 0.15, 0, 0.9, -0.23); k.box('', 'trunk', 0.22, 0.12, 0.05, 0, 1.0, -0.33) })
    if (n.endsWith('5')) k.into(p, () => { k.box('', 'canvasWhite', 0.22, 0.03, 0.3, 0, 1.15, 0.28, { rot: [-0.5, 0, 0] }); k.box('', 'red', 0.23, 0.02, 0.31, 0, 1.13, 0.28, { rot: [-0.5, 0, 0] }) })
  }
  k.person('waiting passenger 3 child', { pose: 'stand', shirt: 'sea', skin: 'skinC' }, 2.85, 0, -2.5, -0.4, 0.62)
  k.person('ticket seller', { pose: 'stand', shirt: 'canvasWhite', skin: 'skinA' }, -3.3, 0.25, 1.9, Math.PI / 2)
  // accessories: backpack, book
  bin(k, 'pier bin', -2.0, 0, -0.5)
  bicycle(k, 'bicycle', -4.4, 0, 3.6, 1.15, true)
  // luggage trolley and notice stand
  k.push('luggage trolley', 3.3, 0, -0.6, 0.5)
  k.box('', 'metal', 0.9, 0.05, 0.55, 0, 0.18, 0)
  k.box('', 'metal', 0.05, 0.9, 0.05, -0.42, 0.18, 0)
  k.beam('', 'metal', [-0.42, 1.08, -0.25], [-0.42, 1.08, 0.25], 0.04)
  for (const z of [-0.3, 0.3]) k.ring('', 'ink', 0.09, 0.03, 0.3, 0.12, z, 0, TAU)
  k.box('', 'mustard', 0.4, 0.3, 0.3, 0.1, 0.23, 0)
  k.end()
  k.push('notice stand', -1.3, 0, -2.2, Math.PI)
  for (const s of [-1, 1]) k.box('', 'woodLight', 0.7, 0.95, 0.04, 0, 0, s * 0.18, { rot: [-s * 0.22, 0, 0] })
  k.box('', 'canvasWhite', 0.55, 0.5, 0.02, 0, 0.3, 0.24)
  for (let i = 0; i < 3; i++) k.box('', 'ink', 0.4 - i * 0.05, 0.04, 0.02, 0, 0.62 - i * 0.12, 0.26)
  k.end()
  // pier head: fisher, rods, bucket, ropes, life ring stands (over water: exempt from the zone test)
  k.free = true
  const fisher = k.person('pier fisher', { pose: 'sit', shirt: 'teal', skin: 'skinB' }, -3.4, D + 0.05 - 0.37, HEAD1 - 0.45, 0)
  const hipF = fisher.children[0]
  hipF.children[2].rotation.x = -0.9
  hipF.children[3].rotation.x = -0.9
  k.push('fishing rod 1', -3.4, D + 0.6, HEAD1 - 0.3)
  k.beam('', 'trunk', [0, 0, 0], [0.15, 0.55, 2.2], 0.03)
  k.beam('', 'ink', [0.15, 0.55, 2.2], [0.15, -0.9, 2.5], 0.012)
  k.ball('', 'red', 0.04, 0.15, -0.5, 2.46, 0)
  k.end()
  k.push('fishing rod 2', -2.2, D, HEAD1 - 0.35)
  k.beam('', 'trunk', [0, 0.25, 0], [-0.1, 1.0, 2.0], 0.03)
  k.beam('', 'ink', [-0.1, 1.0, 2.0], [-0.1, -0.8, 2.3], 0.012)
  k.box('', 'metal', 0.06, 0.4, 0.06, 0, 0, 0)
  k.end()
  bucket(k, 'fish bucket', -2.7, D, HEAD1 - 0.6, 'red')
  // cargo lands beside the gangway: crates and sacks stacked at the pier head, bollards where the lines are made fast
  crate(k, 'crate 1', 2.6, D, HEAD1 - 1.8, 0.1)
  crate(k, 'crate 2', 3.4, D, HEAD1 - 1.8, -0.1)
  crate(k, 'crate 3', 3.0, D + 0.6, HEAD1 - 1.8, 0.3, 0.55)
  crate(k, 'crate 4', 2.8, D, HEAD1 - 2.7, 0.4, 0.7)
  sack(k, 'sack 1', 3.9, D, HEAD1 - 2.6, 0.4)
  sack(k, 'sack 2', 4.1, D, HEAD1 - 1.9, -0.5)
  for (const [i, bx] of ([-4.5, 4.5] as number[]).entries()) {
    k.push(`mooring bollard ${i + 1}`, bx, D, HEAD1 - 0.3)
    k.cyl('', 'metal', 0.12, 0.15, 0.4, 0, 0, 0, 8)
    k.cyl('', 'metal', 0.18, 0.12, 0.08, 0, 0.4, 0, 8)
    k.end()
  }
  ropeCoil(k, 'rope coil 1', 4.0, D, HEAD1 - 0.75)
  ropeCoil(k, 'rope coil 2', -4.3, D, HEAD1 - 1.3)
  for (const [i, x] of ([-3.6, 3.6] as number[]).entries()) {
    k.push(`life ring stand ${i + 1}`, x, D, HEAD0 + 0.5)
    k.box('', 'metal', 0.3, 0.05, 0.3, 0, 0, 0)
    k.box('', 'metal', 0.06, 1.5, 0.06, 0, 0.05, 0)
    k.box('', 'metal', 0.5, 0.06, 0.06, 0, 1.55, 0)
    for (let q = 0; q < 4; q++) k.ring('', q % 2 ? 'red' : 'canvasWhite', 0.3, 0.07, 0, 1.1, 0.1, (q * Math.PI) / 2, Math.PI / 2 - 0.02)
    k.end()
  }
  gull(k, 'gull on piling', 1.62, D + 0.33, 5, 0.6)
  gull(k, 'gull on booth roof 1', -3.9, 2.69, 1.2, -0.4)
  gull(k, 'gull on booth roof 2', -2.7, 2.69, 2.7, 1.9)
  k.free = false
  // dinghy under the pier
  k.push('dinghy', -2.7, seaY - 0.06, 6.3, 0.2)
  k.plan('', 'boatGreen', [[-0.95, -0.42], [0.5, -0.46], [1.15, 0], [0.5, 0.46], [-0.95, 0.42]], 0.32, 0, 0, 0)
  k.plan('', 'woodLight', [[-0.85, -0.34], [0.45, -0.38], [1.0, 0], [0.45, 0.38], [-0.85, 0.34]], 0.04, 0, 0.3, 0)
  k.box('', 'woodLight', 0.1, 0.05, 0.7, 0, 0.3, 0.0)
  k.beam('', 'trunk', [0.2, 0.45, -0.3], [-0.4, 0.5, -0.75], 0.025)
  k.rope('', 'sail', [0.9, 0.3, 0], [1.4, 0.7, -0.6], 0.1, 0.02)
  // banca: bamboo outrigger booms and floats on both sides
  for (const sd of [-1, 1]) {
    for (const bx of [-0.4, 0.35]) k.beam('', 'woodLight', [bx, 0.38, sd * 0.4], [bx, 0.3, sd * 1.35], 0.05)
    k.beam('', 'leafLight', [-0.95, 0.28, sd * 1.35], [0.85, 0.28, sd * 1.35], 0.1)
  }
  k.end()

  // pier flag
  k.as('part')
  k.push('pier flagpole', 4.7, D, 12.7)
  k.box('', 'metal', 0.2, 0.06, 0.2, 0, 0, 0)
  k.cyl('', 'metal', 0.035, 0.05, 3.0, 0, 0.06, 0, 6)
  k.ball('', 'mustard', 0.07, 0, 3.12, 0, 0)
  k.end()
  const pflag = k.live('pier flag', [{ tag: 'flag', geo: clothGeo(1.0, 0.62, 7, 3, (i, j) => (j === 1 ? 'canvasWhite' : 'red')).translate(4.74, D + 2.6, 12.7) }], 0, 0, 0)

  // solo only: a tile of sea under the berth so the ferry floats
  if (ctx.mode === 'solo') {
    k.box('', 'seaCut', 23.96, 0.3, 7.96, 0, -0.3, 8)
    k.box('', 'sea', 23.96, 0.05, 7.96, 0, -0.03, 8)
  }
  k.finish()

  const bpath = new THREE.CatmullRomCurve3(
    FERRY_ROUTE.map((p, i) => {
      if (i === 0 || i === FERRY_ROUTE.length - 1) return new THREE.Vector3(0, 0, BERTH_Z)
      const l = toLocal(site, p[0], p[1])
      return new THREE.Vector3(l[0], 0, l[1])
    }),
    false,
    'centripetal',
  )
  const pos = new THREE.Vector3()
  const tan = new THREE.Vector3()
  const angDiff = (a: number, b: number): number => ((b - a + 3 * Math.PI) % TAU) - Math.PI
  let lastSecond = -1
  let lastE = -1
  const paint = (t: number, e: number): void => {
    if (!board) return
    const f = ferryAt(t)
    const text = f.boarding ? 'BOARDING' : `NEXT ${formatMmSs(f.nextDepartureIn)}`
    const sec = Math.floor(f.nextDepartureIn)
    if (sec === lastSecond && Math.abs(e - lastE) < 0.001) return
    lastSecond = sec
    lastE = e
    const c = board.ctx
    const bg = new THREE.Color(DAY.ink).lerp(new THREE.Color(DAY.canvasWhite), e)
    c.fillStyle = `#${bg.getHexString()}`
    c.fillRect(0, 0, 128, 32)
    c.fillStyle = `#${new THREE.Color(DAY.canvasWhite).lerp(new THREE.Color(DAY.ink), e).getHexString()}`
    c.font = '600 16px monospace'
    c.textBaseline = 'middle'
    c.fillText(text, 8, 17)
    board.tex.needsUpdate = true
  }

  let lastT = 1220
  const update = (t: number, dt: number): void => {
    lastT = t
    insp.step(dt)
    const e = insp.e
    const hold = ctx.mode === 'solo' ? 1 : e
    const s = ((t % 120) + 120) % 120
    const tau = s - 42
    const p = tau <= 0 ? 0 : easeTrip(tau)
    // trip pose
    bpath.getPointAt(Math.min(p, 0.9999), pos)
    bpath.getTangentAt(Math.min(Math.max(p, 0.0005), 0.9995), tan)
    const psi = Math.atan2(-tan.z, tan.x)
    const wd = p <= 0 ? 1 : p >= 1 ? 1 : Math.max(1 - smooth(Math.min(1, p / 0.07)), smooth(Math.max(0, (p - 0.93) / 0.07)))
    const heading = psi + angDiff(psi, 0) * wd
    const tripX = p <= 0 ? 0 : pos.x
    const tripZ = p <= 0 ? BERTH_Z : pos.z
    const x = lerp(tripX, 0, hold)
    const z = lerp(tripZ, BERTH_Z, hold)
    const hd = heading + angDiff(heading, 0) * hold
    ferry.position.set(x, seaY + 0.06 * Math.sin((TAU * t) / 3), z)
    ferry.rotation.y = hd
    ferry.rotation.x = 0.026 * Math.sin((TAU * t) / 4.2)
    ferry.rotation.z = 0.012 * Math.sin((TAU * t) / 5.3 + 1)
    wake.position.copy(ferry.position)
    wake.rotation.y = hd
    const moving = hold < 0.5 && p > 0.01 && p < 0.99
    wake.visible = moving
    ropes.visible = hold > 0.97 || p <= 0 || p >= 1
    // gangway: down while boarding, up for the trip
    let ang: number
    if (s < 1.5) ang = lerp(gUp, gDown, smooth(s / 1.5))
    else if (s < 40) ang = gDown
    else if (s < 42) ang = lerp(gDown, gUp, smooth((s - 40) / 2))
    else ang = gUp
    gang.rotation.x = lerp(ang, gDown, hold)
    // arm and board
    handArm.rotation.z = lerp(0.1, 2.8, e)
    handArm.rotation.x = Math.sin(t * 5) * 0.12 * e
    paint(t, e)
    const g = 1 + 0.1 * Math.sin((TAU * t) / 7)
    flutter(pennant, 'pennant', 0.7, t, 1.5 * g, 0.07, 5.5, 2.0, -1)
    flutter(pennant, 'flag', 0.5, t, 1.3 * g, 0.06, 5.5, -6.9, -1)
    flutter(pflag, 'flag', 1.0, t, 1.2 * g, 0.12, 5.5, 4.74, 1)
  }
  update(1220, 0)
  return makeHandle(k, {
    id: 'ferry',
    update,
    setInspected(on, instant) {
      insp.set(on, instant)
      if (instant) update(lastT, 0)
    },
    inspectView: { yaw: 0.7, pitch: 0.3 },
  })
}

export const ferryPier: StructureModule = { id: 'ferry', build: buildFerry }
