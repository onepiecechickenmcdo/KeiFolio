import * as THREE from 'three'
import { windAt } from '../core/clock.ts'
import type { Site, StructureHandle, StructureModule, WorldCtx } from '../core/types.ts'
import { Change, Kit, groundAt, lerp, makeHandle } from './kit.ts'
import type { V2, V3 } from './kit.ts'
import { clothGeo, flutter } from './live.ts'
import { bin, bucket, bucketSpade, gull, rail, towel, umbrella } from './props.ts'

const TAU = Math.PI * 2
const PY = 3.2 // stilt top / platform underside
const HY = PY + 0.2 // hut floor
const ROOF = HY + 2.2

function ball6(k: Kit, name: string, x: number, y: number, z: number, r: number): void {
  k.push(name, x, y, z)
  const keys = ['canvasWhite', 'red', 'sea', 'canvasWhite', 'red', 'sea'] as const
  for (let i = 0; i < 6; i++) k.mesh(new THREE.SphereGeometry(r, 3, 4, (i * TAU) / 6, TAU / 6), keys[i], '', 0, 0, 0)
  k.end()
}

function build(ctx: WorldCtx, site: Site): StructureHandle {
  const k = new Kit(ctx)
  const insp = new Change()
  const seaLocal = ctx.mode === 'solo' ? 0.03 : -ctx.ground.heightAt(site.x, site.z)
  const wy = (x: number, z: number): number => Math.max(groundAt(ctx, site, x, z), seaLocal)

  // ---------------------------------------------------------------- tower (parts)
  k.as('part')
  k.push('stilts')
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.box('', 'rock', 0.6, 0.18, 0.6, sx * 1.9, 0, sz * 1.9)
    k.box('', 'trunk', 0.25, PY - 0.18, 0.25, sx * 1.9, 0.18, sz * 1.9)
    k.box('', 'metal', 0.34, 0.05, 0.34, sx * 1.9, PY - 0.05, sz * 1.9)
  }
  k.end()
  k.push('stilt ties')
  for (const y of [1.0, 2.1]) {
    k.beam('', 'woodLight', [-1.9, y, -1.9], [1.9, y, -1.9], 0.12)
    k.beam('', 'woodLight', [-1.9, y, 1.9], [1.9, y, 1.9], 0.12)
    k.beam('', 'woodLight', [-1.9, y, -1.9], [-1.9, y, 1.9], 0.12)
    k.beam('', 'woodLight', [1.9, y, -1.9], [1.9, y, 1.9], 0.12)
  }
  k.end()
  k.push('diagonal braces')
  const faces: [V2, V2][] = [[[-1.9, -1.9], [1.9, -1.9]], [[-1.9, 1.9], [1.9, 1.9]], [[-1.9, -1.9], [-1.9, 1.9]], [[1.9, -1.9], [1.9, 1.9]]]
  for (const [a, b] of faces) {
    k.beam('', 'woodLight', [a[0], 0.25, a[1]], [b[0], PY - 0.2, b[1]], 0.12)
    k.beam('', 'woodLight', [b[0], 0.25, b[1]], [a[0], PY - 0.2, a[1]], 0.12)
  }
  k.end()
  k.push('deck beams')
  for (const x of [-1.5, -0.5, 0.5, 1.5]) k.box('', 'trunk', 0.14, 0.16, 4.1, x, PY - 0.17, 0)
  k.end()
  k.push('platform deck')
  for (let i = 0; i < 14; i++) k.box('', i % 2 ? 'woodLight' : 'wood', 4.2, 0.1, 0.28, 0, PY, -2.0 + 0.15 + i * 0.3)
  for (const s of [-1, 1]) {
    k.box('', 'trunk', 4.24, 0.2, 0.05, 0, PY - 0.1, s * 2.12)
    k.box('', 'trunk', 0.05, 0.2, 4.24, s * 2.12, PY - 0.1, 0)
  }
  k.end()
  // hut
  k.box('hut box', 'woodLight', 3, 2.2, 3, 0, HY, 0)
  k.box('hut red band', 'red', 3.06, 0.35, 3.06, 0, HY + 0.1, 0)
  k.push('hut corner trim')
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'canvasWhite', 0.12, 2.2, 0.12, sx * 1.5, HY, sz * 1.5)
  k.end()
  k.push('front window')
  k.box('', 'ink', 2.5, 0.8, 0.05, 0, HY + 1.0, 1.5)
  k.box('', 'sea', 2.4, 0.7, 0.07, 0, HY + 1.05, 1.5)
  for (const x of [-0.8, 0.8]) k.box('', 'canvasWhite', 0.05, 0.7, 0.09, x, HY + 1.05, 1.5)
  k.box('', 'canvasWhite', 2.7, 0.06, 0.25, 0, HY + 0.94, 1.6)
  k.end()
  k.push('side windows')
  for (const [x, z, ry] of ([[-1.5, 0, -Math.PI / 2], [0, -1.5, Math.PI]] as [number, number, number][])) {
    k.push('', x, HY, z, ry)
    k.box('', 'ink', 1.1, 0.8, 0.05, 0, 1.0, 0)
    k.box('', 'sea', 1.0, 0.7, 0.07, 0, 1.05, 0)
    k.box('', 'canvasWhite', 0.04, 0.7, 0.09, 0, 1.05, 0)
    k.box('', 'canvasWhite', 1.2, 0.05, 0.2, 0, 0.94, 0.1)
    k.end()
  }
  k.end()
  k.push('hut door', 1.5, HY, 0, Math.PI / 2)
  k.box('', 'canvasWhite', 1.0, 1.75, 0.05, 0, 0, 0)
  k.box('', 'red', 0.8, 1.6, 0.08, 0, 0.05, 0.01)
  k.box('', 'canvasWhite', 0.08, 0.2, 0.1, 0.27, 0.8, 0.03)
  k.box('', 'ink', 0.5, 0.5, 0.09, 0, 0.9, 0.02)
  k.end()
  k.pyramid('roof', 'mustard', 3.6, 3.6, 0.9, 0, ROOF, 0)
  k.pyramid('roof ridge cap', 'wood', 0.5, 0.5, 0.28, 0, ROOF + 0.74, 0)
  k.push('roof trim')
  for (const s of [-1, 1]) {
    k.box('', 'canvasWhite', 3.7, 0.1, 0.08, 0, ROOF - 0.06, s * 1.82)
    k.box('', 'canvasWhite', 0.08, 0.1, 3.7, s * 1.82, ROOF - 0.06, 0)
  }
  k.end()
  // balcony rail, gap at the ramp
  rail(k, 'balcony rail front', 'canvasWhite', [-2.0, 2.0], [2.0, 2.0], PY + 0.2, 0.9, 0.6)
  rail(k, 'balcony rail back', 'canvasWhite', [-2.0, -2.0], [2.0, -2.0], PY + 0.2, 0.9, 0.6)
  rail(k, 'balcony rail west', 'canvasWhite', [-2.0, -2.0], [-2.0, 2.0], PY + 0.2, 0.9, 0.6)
  rail(k, 'balcony rail east a', 'canvasWhite', [2.0, -2.0], [2.0, -0.6], PY + 0.2, 0.9, 0.6)
  rail(k, 'balcony rail east b', 'canvasWhite', [2.0, 0.6], [2.0, 2.0], PY + 0.2, 0.9, 0.6)
  // ramp to the sand (31 degrees)
  const rampLen = Math.hypot(5.3, 3.2)
  const theta = Math.atan2(3.2, 5.3)
  const ramp = k.push('ramp', 2.15, PY + 0.2, 0)
  ramp.rotation.z = -theta
  for (let i = 0; i < Math.floor(rampLen / 0.3); i++) k.box('', 'woodLight', 0.26, 0.05, 1.1, 0.15 + i * 0.3, -0.05, 0)
  for (const s of [-1, 1]) k.box('', 'wood', rampLen, 0.12, 0.08, rampLen / 2, -0.17, s * 0.5, { rot: [0, 0, 0] })
  for (let i = 1; i < 6; i++) k.box('', 'trunk', 0.04, 0.02, 1.0, i * 1.1, 0.0, 0)
  k.end()
  const handrails = k.push('ramp handrails', 2.15, PY + 0.2, 0)
  handrails.rotation.z = -theta
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 5; i++) {
      k.box('', 'metal', 0.05, 0.9, 0.05, 0.1 + (i * (rampLen - 0.2)) / 5, 0, s * 0.56, { rot: [0, 0, theta] })
      k.ball('', 'metal', 0.04, 0.1 + (i * (rampLen - 0.2)) / 5 - Math.sin(theta) * 0.93, Math.cos(theta) * 0.93, s * 0.56, 0)
    }
    k.beam('', 'metal', [0.1 - Math.sin(theta) * 0.9, Math.cos(theta) * 0.9, s * 0.56], [rampLen - 0.1 - Math.sin(theta) * 0.9, Math.cos(theta) * 0.9, s * 0.56], 0.045)
    k.beam('', 'metal', [0.1 - Math.sin(theta) * 0.45, Math.cos(theta) * 0.45, s * 0.56], [rampLen - 0.1 - Math.sin(theta) * 0.45, Math.cos(theta) * 0.45, s * 0.56], 0.035)
  }
  k.end()
  k.push('ramp supports')
  for (const x of [4.0, 6.0]) {
    const y = PY + 0.2 - ((x - 2.15) / 5.3) * 3.2 - 0.2
    for (const s of [-1, 1]) k.box('', 'trunk', 0.14, y, 0.14, x, 0, s * 0.5)
    k.box('', 'trunk', 0.14, 0.12, 1.2, x, y, 0)
  }
  k.box('', 'concrete', 0.8, 0.1, 1.4, 7.4, 0, 0)
  k.end()
  // flagpole and halyard
  const FX = -1.55
  const FZ = 1.55
  k.push('flagpole', FX, ROOF - 0.05, FZ)
  k.box('', 'metal', 0.2, 0.05, 0.2, 0, 0, 0)
  k.cyl('', 'metal', 0.04, 0.05, 3.0, 0, 0.05, 0, 6)
  k.ball('', 'mustard', 0.08, 0, 3.12, 0, 0)
  for (const y of [1.0, 2.0]) k.cyl('', 'metal', 0.06, 0.06, 0.05, 0, y, 0, 6)
  k.end()
  k.push('flag halyard and cleat', FX, ROOF - 0.05, FZ)
  k.beam('', 'sail', [0.06, 0.2, 0], [0.06, 3.0, 0], 0.015)
  k.box('', 'metal', 0.12, 0.05, 0.05, 0.08, 0.7, 0)
  k.ring('', 'metal', 0.05, 0.01, 0.06, 3.05, 0, 0, TAU, { thin: true })
  k.end()
  // binoculars on a tripod
  k.push('binoculars tripod', 0.7, PY + 0.2, 1.62)
  for (let i = 0; i < 3; i++) k.beam('', 'metal', [0, 0.95, 0], [Math.cos((i * TAU) / 3) * 0.28, 0, Math.sin((i * TAU) / 3) * 0.28], 0.035)
  k.cyl('', 'ink', 0.06, 0.07, 0.1, 0, 0.9, 0, 6)
  for (const s of [-1, 1]) k.cyl('', 'ink', 0.07, 0.07, 0.4, s * 0.09, 1.0, 0.05, 8, { rot: [Math.PI / 2 - 0.3, 0, 0] })
  k.box('', 'metal', 0.2, 0.05, 0.05, 0, 1.0, 0.0)
  k.end()
  // rescue buoy, ring buoy, megaphone
  k.push('rescue buoy', -1.2, PY + 0.55, 2.12)
  k.cyl('', 'red', 0.1, 0.1, 0.8, 0, 0, 0, 8, { rot: [0, 0, Math.PI / 2] }).position.x = 0
  for (const x of [-0.25, 0.25]) k.cyl('', 'canvasWhite', 0.105, 0.105, 0.08, x - 0.0, 0, 0, 8, { rot: [0, 0, Math.PI / 2] })
  k.rope('', 'sail', [-0.35, 0.05, 0], [0, 0.55, 0], 0.05, 0.015)
  k.rope('', 'sail', [0.35, 0.05, 0], [0, 0.55, 0], 0.05, 0.015)
  k.end()
  k.push('ring buoy', -1.9, 1.55, 2.04)
  for (let q = 0; q < 4; q++) k.ring('', q % 2 ? 'red' : 'canvasWhite', 0.35, 0.08, 0, 0, 0, (q * Math.PI) / 2, Math.PI / 2 - 0.02)
  k.box('', 'metal', 0.1, 0.05, 0.08, 0, 0.36, -0.03)
  k.end()
  k.push('megaphone hook', 1.55, HY + 1.7, -0.9, Math.PI / 2)
  k.box('', 'metal', 0.06, 0.2, 0.06, 0, 0, 0)
  k.cone('', 'canvasWhite', 0.16, 0.34, 0, 0.1, 0.2, 8, { rot: [Math.PI / 2, 0, 0] })
  k.cyl('', 'ink', 0.04, 0.04, 0.12, 0, 0.1, 0.0, 6, { rot: [Math.PI / 2, 0, 0] })
  k.end()
  // weather vane (turned into the wind)
  k.push('weather vane', 0, ROOF + 0.95, 0, -3 * Math.PI / 4)
  k.cyl('', 'metal', 0.02, 0.02, 0.45, 0, 0, 0, 5)
  k.beam('', 'metal', [-0.2, 0.3, 0], [0.2, 0.3, 0], 0.025)
  k.prism('', 'metal', [[-0.2, -0.05], [0.05, -0.05], [0.2, 0], [0.05, 0.05], [-0.2, 0.05]], 0.02, 0, 0.3, 0)
  k.prism('', 'red', [[0.2, 0], [0.05, 0.08], [0.05, -0.08]], 0.02, 0, 0.3, 0)
  k.prism('', 'metal', [[-0.2, -0.05], [-0.34, -0.12], [-0.34, 0.12], [-0.2, 0.05]], 0.02, 0, 0.3, 0)
  k.end()
  // sign, awning, first-aid box
  k.push('window sign', 0, HY + 0.52, 1.52)
  k.box('', 'canvasWhite', 1.6, 0.35, 0.05, 0, 0, 0)
  for (let i = 0; i < 3; i++) k.box('', 'ink', 0.32 - i * 0.06, 0.07, 0.02, -0.5 + i * 0.5, 0.14, 0.04)
  k.end()
  k.push('shade awning')
  for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'canvasWhite' : 'red', 0.375, 0.04, 0.86, -1.3125 + i * 0.375, HY + 2.0, 1.95, { rot: [0.35, 0, 0] })
  for (let i = 0; i < 8; i++) k.box('', i % 2 ? 'canvasWhite' : 'red', 0.375, 0.18, 0.03, -1.3125 + i * 0.375, HY + 1.66, 2.32)
  for (const s of [-1, 1]) k.beam('', 'metal', [s * 1.4, HY + 1.6, 1.5], [s * 1.4, HY + 1.92, 2.28], 0.04)
  k.end()
  k.push('first-aid box', -1.7, PY + 0.2, 0.5)
  k.box('', 'canvasWhite', 0.4, 0.35, 0.3, 0, 0, 0)
  k.box('', 'red', 0.04, 0.2, 0.32, 0, 0.07, 0)
  k.box('', 'red', 0.2, 0.04, 0.32, 0, 0.15, 0)
  k.box('', 'metal', 0.12, 0.04, 0.04, 0, 0.35, 0)
  k.end()
  // surf rescue board and paddle board rack
  const surf = k.push('surf rescue board', -2.5, 0.05, 2.3)
  surf.rotation.z = 1.39
  k.plan('', 'red', [[-1.2, -0.28], [0.8, -0.3], [1.2, 0], [0.8, 0.3], [-1.2, 0.28]], 0.08, 0, 0, 0)
  k.plan('', 'canvasWhite', [[-1.0, -0.06], [1.0, -0.06], [1.0, 0.06], [-1.0, 0.06]], 0.02, 0, 0.08, 0)
  k.box('', 'ink', 0.3, 0.14, 0.03, -1.0, -0.12, 0)
  k.end()
  k.push('paddle board rack', -4.9, 0, -2.4, 0.4)
  for (const s of [-1, 1]) {
    k.box('', 'metal', 0.08, 1.35, 0.08, s * 0.5, 0, 0)
    k.box('', 'metal', 0.5, 0.05, 0.08, s * 0.5 - s * 0.2, 0.5, 0)
    k.box('', 'metal', 0.5, 0.05, 0.08, s * 0.5 - s * 0.2, 1.0, 0)
  }
  k.beam('', 'metal', [-0.5, 1.35, 0], [0.5, 1.35, 0], 0.06)
  for (const [i, x] of ([-0.2, 0.2] as number[]).entries()) {
    const g = k.push('', x, 0, 0.12, i ? 0.05 : -0.05)
    g.rotation.z = 0
    k.prism('', 'mustard', [[-0.17, 0], [0.17, 0], [0.15, 1.5], [0, 1.75], [-0.15, 1.5]], 0.07, 0, 0, 0, { rot: [-0.08, 0, 0] })
    k.prism('', 'canvasWhite', [[-0.03, 0.2], [0.03, 0.2], [0.03, 1.4], [-0.03, 1.4]], 0.075, 0, 0, 0, { rot: [-0.08, 0, 0] })
    k.end()
  }
  k.end()
  // footprints from the ramp foot toward the water
  k.push('footprints')
  for (let i = 0; i < 14; i++) {
    const u = i / 13
    const x = lerp(7.0, 3.6, u) + Math.sin(u * 5) * 0.4
    const z = lerp(1.0, 7.4, u)
    const side = i % 2 ? 1 : -1
    k.cyl('', 'sandWet', 0.1, 0.09, 0.012, x + side * 0.13, 0.0, z, 6, { thin: true, scale: [1, 1, 1.7], rot: [0, -0.5 + u * 0.4, 0] })
  }
  k.end()

  // ---------------------------------------------------------------- props
  k.as('prop')
  // flag (live cloth)
  k.as('part')
  const flag = k.live('lifeguard flag', [{ tag: 'flag', geo: clothGeo(1.0, 0.65, 7, 3, () => 'red').translate(FX + 0.06, ROOF - 0.05 + 2.72, FZ) }], 0, 0, 0)
  k.as('prop')
  // guard on the balcony
  const g1 = k.dyn('balcony lifeguard', 0.9, PY + 0.2, 1.75)
  const guard = k.person('balcony lifeguard body', { pose: 'stand', shirt: 'red', skin: 'skinB' }, 0, 0, 0, 0)
  const guardArm = k.rigArm(guard, 'R')
  k.into(guardArm, () => {
    k.box('', 'ink', 0.2, 0.1, 0.12, 0, -0.62, 0)
    k.box('', 'metal', 0.14, 0.04, 0.06, 0, -0.56, 0.05)
  })
  k.into(guard, () => {
    k.cyl('', 'red', 0.14, 0.14, 0.05, 0, 1.64, 0, 8)
    k.cyl('', 'red', 0.09, 0.11, 0.07, 0, 1.69, 0, 8)
  })
  k.end()
  const g2 = k.dyn('ramp lifeguard', 6.9, 0, 1.3)
  k.person('ramp lifeguard body', { pose: 'stand', shirt: 'red', skin: 'skinA' }, 0, 0, 0, 0)
  k.push('')
  k.cyl('', 'red', 0.1, 0.1, 0.7, 0.32, 0.75, 0.0, 8, { rot: [0.0, 0, 0] })
  k.cyl('', 'canvasWhite', 0.105, 0.105, 0.07, 0.32, 0.95, 0.0, 8)
  k.cyl('', 'canvasWhite', 0.105, 0.105, 0.07, 0.32, 1.2, 0.0, 8)
  k.end()
  k.end()
  // umbrellas and towels
  umbrella(k, 'umbrella red', -5.2, 0, 3.0, 'red', 'canvasWhite')
  umbrella(k, 'umbrella mustard', -6.2, 0, -1.8, 'mustard', 'canvasWhite')
  umbrella(k, 'umbrella teal', 3.6, 0, 3.0, 'teal', 'canvasWhite')
  towel(k, 'towel 1', -4.6, 3.7, 0.15, 'sea', 'canvasWhite', 0, 1.8, 0.7)
  towel(k, 'towel 2', -5.9, 2.0, 0.6, 'mustard', 'canvasWhite', 0, 1.0, 0.6)
  towel(k, 'towel 3', -5.6, -1.2, -0.1, 'red', 'canvasWhite', 0, 1.8, 0.7)
  towel(k, 'towel 4', 3.9, 3.7, 0.3, 'teal', 'canvasWhite', 0, 1.0, 0.6)
  k.person('sunbather lying 1', { pose: 'lie', shirt: 'mustard', skin: 'skinB' }, -4.6, 0.03, 4.0, 0.15)
  k.person('sunbather sitting 2', { pose: 'sit', shirt: 'teal', skin: 'skinA' }, -5.9, 0.03 - 0.37 + 0.0, 2.0, 0.9)
  k.person('sunbather lying 3', { pose: 'lie', shirt: 'canvasWhite', skin: 'skinC' }, -5.6, 0.03, -0.9, -0.1)
  k.person('sunbather sitting 4', { pose: 'sit', shirt: 'sea', skin: 'skinB' }, 3.9, 0.03 - 0.37, 3.7, -0.5)
  // sandcastle and kids
  k.push('sandcastle', -1.4, 0, 3.9)
  k.box('', 'path', 0.9, 0.3, 0.9, 0, 0, 0)
  k.cone('', 'path', 0.22, 0.5, -0.25, 0.3, -0.25, 7)
  k.cone('', 'path', 0.26, 0.62, 0.2, 0.3, 0.1, 7)
  k.cone('', 'path', 0.18, 0.4, -0.15, 0.3, 0.25, 7)
  k.box('', 'red', 0.02, 0.18, 0.02, 0.2, 0.92, 0.1)
  k.prism('', 'red', [[0, 0], [0.12, 0.04], [0, 0.08]], 0.01, 0.2, 1.0, 0.1)
  k.end()
  k.person('kid 1', { pose: 'sit', shirt: 'red', skin: 'skinA' }, -0.5, 0.0 - 0.37 * 0.55, 4.5, -2.2, 0.55)
  k.person('kid 2', { pose: 'stand', shirt: 'sea', skin: 'skinC' }, -1.9, 0, 3.1, 0.8, 0.55)
  bucket(k, 'kid bucket', -0.9, 0, 4.1, 'red')
  bucketSpade(k, 'kid spade', -0.2, 4.2, 0.4)
  ball6(k, 'beach ball', 0.9, 0.2, 2.6, 0.2)
  // loungers
  for (const [i, p] of ([[5.2, 3.6], [7.0, 3.5]] as V2[]).entries()) {
    k.push(`sun lounger ${i + 1}`, p[0], 0, p[1], -0.4 + i * 0.1)
    k.box('', 'canvasWhite', 0.62, 0.07, 1.2, 0, 0.3, 0.1)
    k.box('', 'canvasWhite', 0.62, 0.07, 0.7, 0, 0.45, -0.75, { rot: [-0.7, 0, 0] })
    for (const sx of [-1, 1]) for (const sz of [-0.4, 0.6]) k.box('', 'metal', 0.05, 0.3, 0.05, sx * 0.3, 0, sz)
    k.end()
  }
  // cooler, bin, shower
  k.push('cooler box', -6.9, 0, 2.4, 0.3)
  k.box('', 'sea', 0.7, 0.4, 0.45, 0, 0, 0)
  k.box('', 'canvasWhite', 0.74, 0.08, 0.49, 0, 0.4, 0)
  k.box('', 'metal', 0.2, 0.05, 0.05, 0, 0.5, 0.24)
  k.end()
  bin(k, 'beach bin', 4.6, 0, 0.5)
  k.push('outdoor shower', -3.2, 0, -2.4)
  k.box('', 'sandWet', 1.1, 0.04, 1.1, 0, 0, 0)
  k.cyl('', 'metal', 0.04, 0.05, 2.3, 0, 0.04, 0, 6)
  k.beam('', 'metal', [0, 2.3, 0], [0.3, 2.25, 0], 0.04)
  k.cone('', 'metal', 0.14, 0.1, 0.3, 2.15, 0, 8, { rot: [Math.PI, 0, 0] }).position.y = 2.25
  k.box('', 'teal', 0.1, 0.1, 0.06, 0, 1.0, 0.06)
  k.end()
  // footwear
  for (const [i, p] of ([[-3.6, 3.4, 'red'], [-4.1, 2.9, 'teal'], [-5.0, 2.6, 'mustard']] as [number, number, 'red' | 'teal' | 'mustard'][]).entries()) {
    k.push(i < 2 ? `flip-flops ${i + 1}` : 'sandals', p[0], 0, p[1], i * 0.7)
    for (const s of [-1, 1]) {
      k.plan('', p[2], [[-0.05, -0.13], [0.05, -0.13], [0.06, 0.06], [0, 0.14], [-0.06, 0.06]], 0.025, s * 0.09, 0, 0)
      k.box('', 'ink', 0.1, 0.02, 0.02, s * 0.09, 0.025, 0.02)
    }
    k.end()
  }
  // swim zone: floats on a rope, swimmers
  k.push('swim float line')
  const floats: V3[] = []
  for (let i = 0; i < 14; i++) {
    const x = -3.25 + i * 0.5
    const z = 7.9 + Math.sin(i * 0.5) * 0.12
    floats.push([x, wy(x, z) + 0.08, z])
  }
  for (const [i, f] of floats.entries()) k.ball('', i % 2 ? 'canvasWhite' : 'mustard', 0.14, f[0], f[1], f[2], 1)
  for (let i = 0; i < 13; i++) k.rope('', 'sail', floats[i], floats[i + 1], 0.02, 0.018)
  k.end()
  const sw1 = k.person('swimmer 1', { pose: 'stand', shirt: 'teal', skin: 'skinA' }, -1.0, wy(-1.0, 7.3) - 1.0, 7.3, 0.3)
  const sw2 = k.person('swimmer 2', { pose: 'stand', shirt: 'red', skin: 'skinC' }, 1.5, wy(1.5, 7.5) - 1.0, 7.5, 2.8)
  k.person('swimmer on ring', { pose: 'stand', shirt: 'mustard', skin: 'skinB' }, 2.6, wy(2.6, 7.2) - 1.0, 7.2, -0.4)
  void sw1
  void sw2
  k.push('swim ring', 2.6, wy(2.6, 7.2), 7.2)
  for (let q = 0; q < 4; q++) k.ring('', q % 2 ? 'canvasWhite' : 'teal', 0.5, 0.14, 0, 0.0, 0, (q * Math.PI) / 2, Math.PI / 2 - 0.02, { rot: [Math.PI / 2, 0, 0] })
  k.end()
  gull(k, 'gull on roof', 1.3, ROOF - 0.05, -1.4, 0.8)

  if (ctx.mode === 'solo') {
    k.box('', 'seaCut', 21.96, 0.3, 4.1, 0, -0.3, 8.85)
    k.box('', 'sea', 21.96, 0.05, 4.1, 0, -0.02, 8.85)
  }
  k.finish()

  const guardRest = guardArm.rotation.z
  let lastT = 1220
  const update = (t: number, dt: number): void => {
    lastT = t
    insp.step(dt)
    const e = insp.e
    const g = windAt(t).gust
    // flag: half-mast to the top, red to accent, flutter rises to 2.4 Hz
    flag.mesh.position.y = lerp(-1.4, 0, e)
    flag.setPal('flag', e > 0.5 ? 'accent' : 'red')
    flutter(flag, 'flag', 1.0, t, lerp(1.4, 2.4, e) * g, lerp(0.12, 0.14, e), 5.5, FX + 0.06)
    // balcony guard scans, then raises the binoculars and holds
    g1.rotation.y = 0.7 * Math.sin((TAU * t) / 8) * (1 - e) + 0.15 * e
    guardArm.rotation.x = lerp(0, -2.1, e)
    guardArm.rotation.z = guardRest * (1 - e)
    // ramp guard turns to face the water
    g2.rotation.y = lerp(-1.2, 0.1, e)
  }
  update(1220, 0)
  return makeHandle(k, {
    id: 'lifeguard',
    update,
    setInspected(on, instant) {
      insp.set(on, instant)
      if (instant) update(lastT, 0)
    },
    inspectView: { yaw: 0.6, pitch: 0.28 },
  })
}

export const lifeguardTower: StructureModule = { id: 'lifeguard', build }
