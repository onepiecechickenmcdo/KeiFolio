import * as THREE from 'three'
import type { ColorKey } from '../core/palette.ts'
import type { Kit, V2, V3 } from './kit.ts'

const TAU = Math.PI * 2

/**
 * Railing between two floor points: plinth, post, cap on every post, top bar, mid bar and balusters
 * (or a sagging rope instead of the bars). One named group.
 */
export function rail(k: Kit, name: string, key: ColorKey, a: V2, b: V2, y: number, h: number, gap: number, style: 'bars' | 'rope' = 'bars', ropeKey: ColorKey = 'sail'): void {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const n = Math.max(1, Math.round(len / gap))
  k.push(name)
  const P = (u: number, yy: number): V3 => [a[0] + (b[0] - a[0]) * u, y + yy, a[1] + (b[1] - a[1]) * u]
  for (let i = 0; i <= n; i++) {
    const p = P(i / n, 0)
    k.box('', key, 0.14, 0.04, 0.14, p[0], p[1], p[2])
    k.box('', key, 0.08, h, 0.08, p[0], p[1] + 0.04, p[2])
    k.box('', key, 0.12, 0.05, 0.12, p[0], p[1] + h + 0.04, p[2])
  }
  if (style === 'rope') {
    for (let i = 0; i < n; i++) k.rope('', ropeKey, P(i / n, h * 0.92), P((i + 1) / n, h * 0.92), 0.07)
  } else {
    k.beam('', key, P(0, h + 0.1), P(1, h + 0.1), 0.06)
    k.beam('', key, P(0, h * 0.5), P(1, h * 0.5), 0.04)
    const m = Math.max(2, Math.round(len / 0.3))
    for (let i = 1; i < m; i++) {
      const p = P(i / m, 0.08)
      k.cyl('', key, 0.016, 0.016, h * 0.92, p[0], p[1], p[2], 4, { thin: true })
    }
  }
  k.end()
}

export function crate(k: Kit, name: string, x: number, y: number, z: number, ry = 0, s = 0.6): void {
  k.push(name, x, y, z, ry)
  k.box('', 'woodLight', s, s, s, 0, 0, 0)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box('', 'wood', 0.07, s + 0.02, 0.07, (sx * s) / 2, 0, (sz * s) / 2)
  for (const yy of [0.28, 0.66]) {
    for (const sg of [-1, 1]) {
      k.box('', 'wood', s * 0.9, 0.07 * s, 0.025, 0, s * yy - 0.02, (sg * s) / 2)
      k.box('', 'wood', 0.025, 0.07 * s, s * 0.9, (sg * s) / 2, s * yy - 0.02, 0)
    }
  }
  k.end()
}

export function sack(k: Kit, name: string, x: number, y: number, z: number, ry = 0, key: ColorKey = 'sail'): void {
  k.push(name, x, y, z, ry)
  k.ball('', key, 0.3, 0, 0.28, 0, 1, { scale: [1, 0.95, 0.72] })
  k.cone('', key, 0.1, 0.16, 0, 0.5, 0, 6)
  k.ring('', 'trunk', 0.07, 0.015, 0, 0.5, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
  k.box('', key, 0.5, 0.04, 0.12, 0, 0.1, 0.2, { rot: [0, 0, 0.05] })
  k.end()
}

export function ropeCoil(k: Kit, name: string, x: number, y: number, z: number, key: ColorKey = 'sail'): void {
  k.push(name, x, y, z)
  for (let i = 0; i < 3; i++) k.ring('', key, 0.26 - i * 0.015, 0.045, 0, 0.05 + i * 0.07, 0, 0, TAU, { rot: [Math.PI / 2, 0, 0] })
  k.tube('', key, [[0.25, 0.07, 0], [0.4, 0.04, 0.1], [0.6, 0.03, 0.12]], 0.035)
  k.end()
}

export function bin(k: Kit, name: string, x: number, y: number, z: number, key: ColorKey = 'metal'): void {
  k.push(name, x, y, z)
  k.cyl('', key, 0.26, 0.2, 0.75, 0, 0.03, 0)
  k.cyl('', 'ink', 0.205, 0.205, 0.1, 0, 0.03, 0, 8)
  k.cyl('', 'ink', 0.27, 0.27, 0.05, 0, 0.78, 0)
  k.cyl('', key, 0.16, 0.26, 0.1, 0, 0.83, 0)
  k.cyl('', 'ink', 0.04, 0.04, 0.06, 0, 0.93, 0, 6)
  k.box('', 'ink', 0.3, 0.03, 0.3, 0, 0, 0)
  k.end()
}

/** Parked bike facing +x: two wheels in the same vertical plane (xy), a diamond frame between them, saddle, bars, optional front basket. */
export function bicycle(k: Kit, name: string, x: number, y: number, z: number, ry = 0, basket = false): void {
  k.push(name, x, y, z, ry)
  const R = 0.32
  const HY = 0.35 // hub height
  const wheel = (px: number): void => {
    k.ring('', 'ink', R, 0.03, px, HY, 0, 0, TAU, { thin: true })
    k.cyl('', 'metal', 0.04, 0.04, 0.1, px, HY - 0.05, 0, 6, { rot: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 3; i++) {
      const c = Math.cos((i * Math.PI) / 3) * (R - 0.02)
      const sn = Math.sin((i * Math.PI) / 3) * (R - 0.02)
      k.beam('', 'metal', [px + c, HY + sn, 0], [px - c, HY - sn, 0], 0.012)
    }
  }
  wheel(-0.5)
  wheel(0.5)
  const BB: V3 = [-0.05, 0.3, 0] // bottom bracket
  const ST: V3 = [-0.2, 0.82, 0] // seat tube top
  const HT: V3 = [0.38, 0.84, 0] // head tube top
  const HB: V3 = [0.4, 0.6, 0] // head tube bottom
  k.beam('', 'red', BB, ST, 0.045) // seat tube
  k.beam('', 'red', ST, HT, 0.045) // top tube
  k.beam('', 'red', BB, HB, 0.05) // down tube
  k.beam('', 'red', HB, HT, 0.05) // head tube
  k.beam('', 'red', ST, [-0.5, HY, 0], 0.035) // seat stay
  k.beam('', 'red', BB, [-0.5, HY, 0], 0.035) // chain stay
  k.beam('', 'metal', HB, [0.5, HY, 0], 0.035) // fork
  k.beam('', 'metal', [BB[0] - 0.12, BB[1] - 0.04, 0.1], [BB[0] + 0.12, BB[1] + 0.04, 0.1], 0.025) // pedal crank
  k.box('', 'ink', 0.24, 0.05, 0.12, ST[0] + 0.02, ST[1] + 0.02, 0) // saddle
  k.beam('', 'metal', [0.38, 0.84, -0.22], [0.38, 0.84, 0.22], 0.03) // handlebars
  k.box('', 'ink', 0.05, 0.05, 0.1, 0.38, 0.82, 0.25)
  k.box('', 'ink', 0.05, 0.05, 0.1, 0.38, 0.82, -0.25)
  if (basket) {
    k.box('', 'woodLight', 0.28, 0.2, 0.34, 0.62, 0.72, 0) // front basket on the bars
    k.beam('', 'metal', [0.4, 0.8, 0], [0.5, 0.78, 0], 0.02)
  }
  k.end()
}

export function bucket(k: Kit, name: string, x: number, y: number, z: number, key: ColorKey = 'teal'): void {
  k.push(name, x, y, z)
  k.cyl('', key, 0.14, 0.1, 0.24, 0, 0, 0, 8)
  k.ring('', 'metal', 0.14, 0.012, 0, 0.24, 0, 0, Math.PI, { rot: [Math.PI / 2, 0, 0], thin: true })
  k.cyl('', 'ink', 0.145, 0.145, 0.025, 0, 0.21, 0, 8)
  k.end()
}

export function lampPost(k: Kit, name: string, x: number, y: number, z: number, h = 2.6, ry = 0): void {
  k.push(name, x, y, z, ry)
  k.box('', 'metal', 0.34, 0.08, 0.34, 0, 0, 0)
  k.cyl('', 'metal', 0.06, 0.12, 0.35, 0, 0.08, 0, 8)
  k.cyl('', 'metal', 0.05, 0.05, h - 0.4, 0, 0.43, 0, 8)
  k.cyl('', 'ink', 0.075, 0.075, 0.05, 0, 0.9, 0, 8)
  k.cyl('', 'ink', 0.075, 0.075, 0.05, 0, h - 0.5, 0, 8)
  k.beam('', 'metal', [0, h - 0.1, 0], [0.32, h - 0.02, 0], 0.05)
  k.cyl('', 'metal', 0.14, 0.14, 0.04, 0.32, h - 0.14, 0, 8)
  k.ball('', 'canvasWhite', 0.11, 0.32, h - 0.2, 0, 1)
  k.cone('', 'metal', 0.18, 0.12, 0.32, h - 0.1, 0, 8)
  k.ball('', 'metal', 0.035, 0.32, h + 0.04, 0, 0)
  k.end()
}

export function bench(k: Kit, name: string, x: number, y: number, z: number, ry = 0, len = 1.6): void {
  k.push(name, x, y, z, ry)
  for (let i = 0; i < 3; i++) k.box('', 'woodLight', len, 0.04, 0.12, 0, 0.42, -0.17 + i * 0.17)
  for (let i = 0; i < 2; i++) k.box('', 'woodLight', len, 0.1, 0.03, 0, 0.62 + i * 0.14, -0.27, { rot: [-0.18, 0, 0] })
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) k.box('', 'metal', 0.05, 0.42, 0.05, sx * (len / 2 - 0.1), 0, sz * 0.2)
    k.box('', 'metal', 0.05, 0.25, 0.05, sx * (len / 2 - 0.1), 0.42, -0.26, { rot: [-0.18, 0, 0] })
    k.box('', 'metal', 0.06, 0.05, 0.46, sx * (len / 2 - 0.1), 0.44, 0)
  }
  k.end()
}

/** Umbrella with 8 alternating gores. */
export function umbrella(k: Kit, name: string, x: number, y: number, z: number, a: ColorKey, b: ColorKey, h = 2.2, r = 1.2, tilt = 0.08): void {
  k.push(name, x, y, z)
  k.cyl('', 'metal', 0.025, 0.03, h, 0, 0, 0, 6, { rot: [0, 0, tilt] })
  k.cone('', 'metal', 0.08, 0.1, 0, 0, 0, 8)
  const canopy = k.push('', 0, h - 0.05, 0)
  canopy.rotation.z = tilt
  canopy.position.x = -Math.sin(tilt) * 0.05
  for (let i = 0; i < 8; i++) {
    const g = goreGeo(r, 0.5, i)
    k.mesh(g, i % 2 ? a : b, '', 0, 0, 0)
  }
  k.ball('', 'metal', 0.05, 0, 0.55, 0, 0)
  k.end()
  k.end()
}

/** One gore of an umbrella canopy. */
function goreGeo(r: number, h: number, i: number): THREE.BufferGeometry {
  return new THREE.ConeGeometry(r, h, 1, 1, false, (i * TAU) / 8, TAU / 8).translate(0, h / 2, 0)
}

export function towel(k: Kit, name: string, x: number, z: number, ry: number, a: ColorKey, b: ColorKey, y = 0, w = 0.9, d = 0.5): void {
  k.push(name, x, y, z, ry)
  k.box('', a, w, 0.03, d, 0, 0, 0)
  for (const s of [-1, 1]) k.box('', b, w, 0.012, d * 0.18, 0, 0.03, s * d * 0.25)
  k.end()
}

export function gull(k: Kit, name: string, x: number, y: number, z: number, ry = 0): void {
  k.push(name, x, y, z, ry)
  k.ball('', 'canvasWhite', 0.15, 0, 0.26, 0, 1, { scale: [0.85, 0.75, 1.45] })
  k.ball('', 'canvasWhite', 0.08, 0, 0.42, 0.17, 0)
  k.cone('', 'mustard', 0.025, 0.1, 0, 0.41, 0.27, 4, { rot: [Math.PI / 2, 0, 0] })
  k.ball('', 'ink', 0.015, 0.045, 0.44, 0.22, 0)
  k.ball('', 'ink', 0.015, -0.045, 0.44, 0.22, 0)
  for (const s of [-1, 1]) {
    k.box('', 'cabinShade', 0.04, 0.05, 0.36, s * 0.14, 0.28, -0.02, { rot: [0.1, 0, s * 0.12] })
    k.box('', 'ink', 0.04, 0.045, 0.1, s * 0.14, 0.28, -0.21)
    k.beam('', 'mustard', [s * 0.05, 0.12, 0], [s * 0.05, 0, 0.02], 0.015)
  }
  k.box('', 'cabinShade', 0.14, 0.03, 0.2, 0, 0.25, -0.26, { rot: [0.25, 0, 0] })
  k.end()
}

export function bucketSpade(k: Kit, name: string, x: number, z: number, ry: number): void {
  k.push(name, x, 0, z, ry)
  k.box('', 'red', 0.04, 0.3, 0.012, 0, 0, 0, { rot: [0, 0, 0.3] })
  k.box('', 'red', 0.1, 0.1, 0.012, 0.09, 0.28, 0, { rot: [0, 0, 0.3] })
  k.end()
}

export function cone(k: Kit, name: string, x: number, y: number, z: number): void {
  k.push(name, x, y, z)
  k.box('', 'ink', 0.3, 0.03, 0.3, 0, 0, 0)
  k.cone('', 'mustard', 0.13, 0.5, 0, 0.03, 0, 8)
  k.cyl('', 'canvasWhite', 0.08, 0.095, 0.08, 0, 0.2, 0, 8)
  k.end()
}
