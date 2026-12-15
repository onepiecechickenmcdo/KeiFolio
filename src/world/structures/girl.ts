import * as THREE from 'three'
import { windAt } from '../core/clock.ts'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import type { FigureHandle, Site, WorldCtx } from '../core/types.ts'
import { Change, Kit, groundAt, makeHandle } from './kit.ts'
import type { Opt, V3 } from './kit.ts'
import { LiveMesh, clothGeo } from './live.ts'

/** Ported from the owner's prototype (proto units, 1.55 tall) at island-person scale: 1.7 m like core/people.ts. */
const S = 1.1
const GIRL: V3 = [-0.28, 0, 0.05] // she stands off-centre so the flag mound fits the 3.2 m clearing
const POLE: V3 = [0.27, 0, -0.15]
const CAIRN: V3 = [0.58, 0, 0.14]
const POLE_H = 1.9
const GAP = 0.42
const BASE_YAW = -0.35

/** What she does when clicked, one at random each time: a face, a comic sign above her head and a move. */
export type Mood = 'peace' | 'wow' | 'mad' | 'huh'
const MOODS: readonly Mood[] = ['peace', 'wow', 'mad', 'huh']
const REACT = 3.2 // seconds a reaction lasts
const FACE_CAM = 0.8 // turn (radians) that faces her to the close-up camera

/** Geometry rotated (XYZ) then moved, ready to join a live mesh. */
const placed = (g: THREE.BufferGeometry, p: V3, rot: V3 = [0, 0, 0]): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'XYZ'))).translate(...p)

const win = (t: number, a: number, b: number, f = 0.5): number => {
  const u = (t - a) / (b - a)
  if (u <= 0 || u >= 1) return 0
  const r = Math.min(u / (f / 2), 1, (1 - u) / (f / 2))
  return r * r * (3 - 2 * r)
}

/** Open cylinder (three's theta convention) painted cell by cell with palette keys; outward faces only. */
function paintedTube(rt: number, rb: number, h: number, yc: number, a0: number, a1: number, nu: number, nv: number, keyAt: (i: number, j: number) => ColorKey): THREE.BufferGeometry {
  const pos: number[] = []
  const pal: number[] = []
  const P = (i: number, j: number): V3 => {
    const th = a0 + ((a1 - a0) * i) / nu
    const v = j / nv
    const r = rb + (rt - rb) * v
    return [Math.sin(th) * r * S, (yc + (v - 0.5) * h) * S, Math.cos(th) * r * S]
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1)
      pos.push(...a, ...b, ...c, ...a, ...c, ...d)
      const idx = PALETTE_KEYS.indexOf(keyAt(i, j))
      for (let q = 0; q < 6; q++) pal.push(idx)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aPal', new THREE.Float32BufferAttribute(pal, 1))
  g.computeVertexNormals()
  return g
}

export function buildGirl(ctx: WorldCtx, site: Site): FigureHandle {
  const k = new Kit(ctx)
  const insp = new Change()
  // ---- helpers: proto units in, scaled metres out; `org` is the local origin of the group being filled
  let org: V3 = [0, 0, 0]
  const at = (x: number, y: number, z: number): V3 => [(x - org[0]) * S, (y - org[1]) * S, (z - org[2]) * S]
  const O = (thin: boolean | undefined, rot?: V3): Opt => ({ thin, rot })
  const box = (name: string, key: ColorKey, w: number, h: number, d: number, x: number, y: number, z: number, thin?: boolean, rot?: V3): THREE.Mesh =>
    k.mesh(new THREE.BoxGeometry(w * S, h * S, d * S), key, name, ...at(x, y, z), O(thin, rot))
  const cyl = (name: string, key: ColorKey, rt: number, rb: number, h: number, x: number, y: number, z: number, seg = 8, thin?: boolean): THREE.Mesh =>
    k.mesh(new THREE.CylinderGeometry(rt * S, rb * S, h * S, seg), key, name, ...at(x, y, z), O(thin))
  const ball = (name: string, key: ColorKey, r: number, x: number, y: number, z: number, detail = 1, thin?: boolean, sc?: V3): THREE.Mesh =>
    k.mesh(new THREE.IcosahedronGeometry(r * S, detail), key, name, ...at(x, y, z), { thin, scale: sc })
  const eul = (m: THREE.Mesh, x: number, y: number, z: number): void => {
    m.rotation.order = 'XYZ'
    m.rotation.set(x, y, z)
  }

  k.as('part')
  // ---------------------------------------------------------------- the figure (sways as one)
  // the summit is not perfectly flat: seat everything on the final terrain under it (heights relative to the site centre)
  const gAt = (x: number, z: number): number => groundAt(ctx, site, x * S, z * S)
  const figY = gAt(GIRL[0], GIRL[2])
  const fig = k.dyn('girl', GIRL[0] * S, figY, GIRL[2] * S, BASE_YAW)

  for (const s of [-1, 1]) {
    box('sneakers', 'shoe', 0.11, 0.08, 0.21, s * 0.085, 0.045, 0.035)
    box('sneaker soles', 'concrete', 0.114, 0.026, 0.214, s * 0.085, 0.015, 0.035, true)
    box('laces', 'concrete', 0.06, 0.012, 0.08, s * 0.085, 0.09, 0.075, true)
    // one surface: the leg is cut into thigh, knee and shin, and the knee's front arc is the worn, lighter denim
    const r = (y: number) => 0.1 - ((y - 0.09) / 0.62) * 0.015 // the leg tapers from 0.1 at the hem to 0.085 at the hip
    const leg = (key: ColorKey, y0: number, y1: number, t0 = 0, len = Math.PI * 2) =>
      k.mesh(new THREE.CylinderGeometry(r(y1) * S, r(y0) * S, (y1 - y0) * S, 9, 1, len < 6, t0, len), key, 'baggy jeans', ...at(s * 0.085, (y0 + y1) / 2, 0))
    leg('denim', 0.09, 0.3)
    leg('denim', 0.6, 0.71)
    leg('cabinShade', 0.3, 0.6, -0.65, 1.3)
    leg('denim', 0.3, 0.6, 0.65, Math.PI * 2 - 1.3)
    cyl('stacked hems', 'denimShade', 0.101, 0.104, 0.04, s * 0.085, 0.11, 0, 9)
  }
  cyl('jeans hips', 'denim', 0.165, 0.17, 0.14, 0, 0.74, 0, 10)
  cyl('waistband', 'denimShade', 0.168, 0.168, 0.03, 0, 0.8, 0, 10)
  cyl('keychain ring', 'metal', 0.003, 0.003, 0.06, 0.12, 0.72, 0.14, 4, true)
  ball('keychain fob', 'woodLight', 0.02, 0.12, 0.68, 0.145, 0, true)
  cyl('white tee', 'tee', 0.15, 0.17, 0.44, 0, 1.0, 0, 12)
  cyl('tee shoulders', 'tee', 0.09, 0.15, 0.05, 0, 1.245, 0, 12)
  k.mesh(new THREE.TorusGeometry(0.05 * S, 0.008 * S, 4, 12), 'canvasWhite', 'crew neck', ...at(0, 1.262, 0.01), { thin: true, rot: [Math.PI / 2, 0, 0] })
  cyl('neck', 'skinD', 0.045, 0.05, 0.08, 0, 1.26, 0)

  // open check camp shirt: a shell a hair wider than the tee, painted from the palette (check base, light lines)
  const keyAt = (i: number, j: number): ColorKey => (i % 6 === 0 || j % 5 === 0 ? 'checkLine' : 'check')
  k.live(
    'check shirt',
    [
      { tag: 'body', geo: paintedTube(0.158, 0.179, 0.44, 1.0, GAP, Math.PI * 2 - GAP, 36, 14, keyAt) },
      { tag: 'yoke', geo: paintedTube(0.097, 0.158, 0.05, 1.245, GAP + 0.25, Math.PI * 2 - GAP - 0.25, 30, 2, keyAt) },
    ],
    0, 0, 0,
  )
  const ex = Math.sin(GAP) * 0.168
  const ez = Math.cos(GAP) * 0.168
  for (const s of [-1, 1]) {
    eul(box('shirt front edges', 'check', 0.014, 0.44, 0.006, s * ex, 1.0, ez, true), 0, s * GAP, 0)
    eul(box('shirt collar', 'flagRed', 0.075, 0.07, 0.012, s * 0.07, 1.225, 0.115, true), -0.6, s * -0.5, s * -0.5)
  }
  for (let b = 0; b < 4; b++) ball('shirt buttons', 'foam', 0.007, ex + 0.004, 1.15 - b * 0.1, ez + 0.004, 0, true)
  box('chest mark', 'foam', 0.05, 0.022, 0.004, -0.11, 1.12, 0.118, true, [0, -0.75, 0])
  // wired earphones: white cord from the ear down into the pocket
  const cord: V3[] = [[0.12, 1.4, 0.06], [0.1, 1.28, 0.13], [0.07, 1.12, 0.17], [0.1, 0.92, 0.175], [0.13, 0.8, 0.16]].map((p) => at(p[0], p[1], p[2]))
  k.tube('earphone wire', 'foam', cord, 0.0035 * S)

  // right arm: relaxed, static
  org = [0, 0, 0]
  const ra = k.push('right arm', 0.19 * S, 1.2 * S, 0)
  ra.rotation.z = 0.12
  cyl('right sleeve', 'check', 0.075, 0.068, 0.2, 0, -0.08, 0)
  cyl('right forearm', 'skinD', 0.042, 0.038, 0.14, 0, -0.2, 0)
  const re = k.push('', 0, -0.27 * S, 0)
  re.rotation.z = -0.05
  cyl('right arm', 'skinD', 0.036, 0.032, 0.24, 0, -0.12, 0)
  ball('right hand', 'skinD', 0.04, 0, -0.27, 0, 0)
  k.end()
  k.end()

  // left (free) arm: moves
  const la = k.dyn('left arm', -0.19 * S, 1.2 * S, 0)
  la.rotation.z = -0.12
  cyl('left sleeve', 'check', 0.075, 0.068, 0.2, 0, -0.08, 0)
  cyl('left upper arm', 'skinD', 0.042, 0.038, 0.14, 0, -0.2, 0)
  const le = k.dyn('', 0, -0.27 * S, 0)
  le.rotation.z = 0.08
  cyl('left forearm', 'skinD', 0.036, 0.032, 0.24, 0, -0.12, 0)
  ball('left hand', 'skinD', 0.04, 0, -0.27, 0, 0)
  cyl('silver watch', 'metal', 0.04, 0.04, 0.02, 0, -0.22, 0, 10)
  // two fingers for the peace sign, folded away (scaled to nothing) until she makes it
  const fingers = k.live(
    'peace fingers',
    [-1, 1].map((s) => ({ tag: `f${s}`, key: 'skinD' as ColorKey, geo: placed(new THREE.CylinderGeometry(0.011 * S, 0.013 * S, 0.085 * S, 5), at(s * 0.016, -0.33, 0), [0, 0, s * 0.28]) })),
    0, 0, 0, true,
  )
  k.end()
  k.end()

  // head: turns together with the glasses, hair cap, bangs and the five streaming strands
  const head = k.dyn('head', 0, 1.27 * S, 0)
  org = [0, 1.27, 0]
  ball('head', 'skinD', 0.135, 0, 1.4, 0.005, 1, false, [1, 1.08, 0.98])
  for (const s of [-1, 1]) {
    k.mesh(new THREE.CircleGeometry(0.018 * S, 8), 'shellB', 'blush', ...at(s * 0.078, 1.365, 0.118), { thin: true, rot: [0, s * 0.45, 0] })
    k.mesh(new THREE.TorusGeometry(0.03 * S, 0.005 * S, 5, 14), 'ink', 'round glasses', ...at(s * 0.052, 1.41, 0.142), { thin: true })
    eul(box('glasses arms', 'ink', 0.004, 0.006, 0.13, s * 0.13, 1.415, 0.07, true), 0, s * -0.12, 0)
  }
  box('glasses bridge', 'ink', 0.04, 0.005, 0.005, 0, 1.415, 0.145, true)
  // every face she can make, plus the comic signs above her head: one draw call; only the current set is unfolded
  type F = { set: string; key: ColorKey; geo: THREE.BufferGeometry }
  const face: F[] = []
  const add = (set: string, key: ColorKey, geo: THREE.BufferGeometry, x: number, y: number, z: number, rot?: V3) => face.push({ set, key, geo: placed(geo, at(x, y, z), rot) })
  const dot = (r0: number) => new THREE.IcosahedronGeometry(r0 * S, 0)
  const arc = (R: number, t: number, a = Math.PI) => new THREE.TorusGeometry(R * S, t * S, 4, 10, a)
  const bar = (w: number, h = 0.007) => new THREE.BoxGeometry(w * S, h * S, 0.004 * S)
  for (const s of [-1, 1]) {
    // calm: the everyday face
    add('calm', 'ink', dot(0.013), s * 0.05, 1.41, 0.125)
    add('calm', 'foam', dot(0.004), s * 0.05 + 0.004, 1.415, 0.137)
    // peace: eyes squeezed shut in a grin
    add('peace', 'ink', arc(0.017, 0.0045), s * 0.05, 1.4, 0.135)
    // wow: wide white eyes, tiny pupils, brows shot up
    add('wow', 'foam', new THREE.CircleGeometry(0.026 * S, 12), s * 0.05, 1.41, 0.136)
    add('wow', 'ink', dot(0.01), s * 0.05, 1.41, 0.139)
    add('wow', 'ink', bar(0.04), s * 0.052, 1.475, 0.135, [0, 0, s * -0.25])
    // mad: brows slammed down to the middle, small hard eyes, red cheeks
    add('mad', 'ink', bar(0.05, 0.009), s * 0.048, 1.448, 0.138, [0, 0, s * 0.45])
    add('mad', 'ink', dot(0.01), s * 0.05, 1.405, 0.13)
    add('mad', 'flagRed', new THREE.CircleGeometry(0.02 * S, 8), s * 0.078, 1.365, 0.121, [0, s * 0.45, 0])
    // huh: one brow up, one eye squinting flat
    add('huh', 'ink', s < 0 ? dot(0.013) : bar(0.032, 0.006), s * 0.05, 1.41, 0.13)
    add('huh', 'ink', bar(0.04), s * 0.052, s < 0 ? 1.48 : 1.455, 0.135, [0, 0, s < 0 ? 0.3 : 0])
  }
  // mouths
  add('calm', 'soilShade', arc(0.02, 0.005), 0, 1.352, 0.13, [0, 0, Math.PI])
  add('peace', 'hairShade', new THREE.CircleGeometry(0.032 * S, 12, Math.PI, Math.PI), 0, 1.36, 0.132)
  add('wow', 'hairShade', new THREE.CircleGeometry(0.019 * S, 12), 0, 1.335, 0.13, [0, 0, 0])
  for (let i = 0; i < 4; i++) add('mad', 'ink', bar(0.022, 0.006), -0.024 + i * 0.016, 1.345, 0.131, [0, 0, i % 2 ? -0.7 : 0.7])
  add('huh', 'soilShade', arc(0.012, 0.004), -0.012, 1.345, 0.131)
  add('huh', 'soilShade', arc(0.012, 0.004), 0.012, 1.345, 0.131, [0, 0, Math.PI])
  // comic signs, upper right of her head, facing out
  const star = (r0: number) => {
    const sh = new THREE.Shape()
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const rr = (i % 2 ? 0.32 : 1) * r0 * S
      if (i === 0) sh.moveTo(Math.sin(a) * rr, Math.cos(a) * rr)
      else sh.lineTo(Math.sin(a) * rr, Math.cos(a) * rr)
    }
    return new THREE.ExtrudeGeometry(sh, { depth: 0.012 * S, bevelEnabled: false })
  }
  add('peace', 'mustard', star(0.07), 0.2, 1.78, 0.05)
  add('peace', 'mustard', star(0.04), -0.2, 1.66, 0.05)
  add('wow', 'accent', new THREE.CylinderGeometry(0.03 * S, 0.016 * S, 0.14 * S, 6), 0.2, 1.84, 0.05)
  add('wow', 'accent', dot(0.024), 0.2, 1.73, 0.05)
  // the anger vein: four quarter curves, one per corner, each bulging toward the middle
  for (const [x, y, a] of [[-0.07, 0.07, -Math.PI / 2], [0.07, 0.07, -Math.PI], [0.07, -0.07, Math.PI / 2], [-0.07, -0.07, 0]] as const)
    add('mad', 'flagRed', arc(0.055, 0.014, Math.PI / 2), 0.2 + x, 1.78 + y, 0.05, [0, 0, a])
  add('huh', 'sea', arc(0.045, 0.013, Math.PI * 1.4), 0.2, 1.85, 0.05, [0, 0, -0.6])
  add('huh', 'sea', new THREE.CylinderGeometry(0.013 * S, 0.013 * S, 0.04 * S, 6), 0.2 + 0.0, 1.785, 0.05)
  add('huh', 'sea', dot(0.017), 0.2, 1.73, 0.05)
  const SIGN0 = at(0.2, 1.76, 0.05)
  for (const f of face) {
    f.geo.computeBoundingBox()
    if ((f.geo.boundingBox as THREE.Box3).min.y > SIGN0[1] - 0.12 * S) f.geo.translate(-SIGN0[0], -SIGN0[1], -SIGN0[2]).scale(3.4, 3.4, 3.4).translate(SIGN0[0] + 0.22 * S, SIGN0[1] + 0.3 * S, SIGN0[2])
  }
  const faceMesh = k.live('face', face.map((f, i) => ({ tag: `${f.set}:${i}`, key: f.key, geo: f.geo })), 0, 0, 0, true)
  const SIGN: V3 = [SIGN0[0] + 0.22 * S, SIGN0[1] + 0.3 * S, SIGN0[2]] // the comic sign pops out from here
  // anything above her head is part of a comic sign (it pops); the rest is face
  const faceTags = face.map((f, i) => {
    f.geo.computeBoundingBox()
    return { tag: `${f.set}:${i}`, set: f.set, sign: (f.geo.boundingBox as THREE.Box3).min.y > SIGN[1] - 0.3 * S }
  })
  ball('burgundy hair', 'hair', 0.15, 0, 1.435, -0.02, 1, false, [1.03, 0.95, 1.03])
  for (let i = -2; i <= 2; i++) {
    const m = k.mesh(new THREE.ConeGeometry(0.04 * S, 0.1 * S, 4), i % 2 ? 'hairShade' : 'hair', 'bangs', ...at(i * 0.045, 1.49, 0.11), { thin: true })
    eul(m, Math.PI - 0.5, 0, i * 0.15 + 0.2)
  }
  for (const s of [-1, 1]) box('side hair', 'hair', 0.05, 0.3, 0.09, s * 0.128, 1.3, 0)
  // five back strands of four segments each, one live draw call
  const rootY = (1.44 - 1.27) * S
  const strandItems: { tag: string; geo: THREE.BufferGeometry; key: ColorKey }[] = []
  for (let kk = 0; kk < 5; kk++) {
    for (let j = 0; j < 4; j++) {
      strandItems.push({
        tag: `s${kk}_${j}`,
        geo: new THREE.BoxGeometry(0.06 * S, 0.13 * S, 0.05 * S).translate((kk - 2) * 0.05 * S, rootY - (0.06 + j * 0.12) * S, -0.1 * S),
        key: j % 2 ? 'hairShade' : 'hair',
      })
    }
  }
  const hair = k.live('hair strands', strandItems, 0, 0, 0)
  k.end()
  org = [0, 0, 0]
  k.end() // fig

  // ---------------------------------------------------------------- the planted flag, rock mound and cairn (do not sway)
  k.as('prop')
  const px = POLE[0], pz = POLE[2]
  org = [0, 0, 0]
  // lowest point of a root-level mesh, to rest it on `y`
  const seat = (m: THREE.Mesh, y: number): number => {
    m.updateMatrix()
    m.geometry.computeBoundingBox()
    const bb = (m.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(m.matrix)
    m.position.y += y - bb.min.y
    return bb.max.y + (y - bb.min.y)
  }
  const poleY = gAt(px, pz)
  seat(cyl('flag pole', 'trunk', 0.016, 0.018, POLE_H, px, POLE_H / 2, pz, 6), poleY - 0.01)
  ball('pole knob', 'mustard', 0.032, px, POLE_H - 0.03, pz, 1).position.y += poleY
  for (let i = 0; i < 5; i++) {
    const x = px + Math.cos(i * 1.3) * 0.08
    const z = pz + Math.sin(i * 1.3) * 0.08
    const m = k.mesh(new THREE.DodecahedronGeometry((0.07 + (i % 2) * 0.02) * S, 0), i % 2 ? 'rockLight' : 'rock', 'rock mound', ...at(x, 0.03, z))
    m.rotation.y = i
    seat(m, gAt(x, z))
  }
  // cairn: the first stone rests on the rock, each next one on the one below
  let top = gAt(CAIRN[0], CAIRN[2])
  for (let i = 0; i < 4; i++) {
    const m = k.mesh(new THREE.DodecahedronGeometry((0.11 - i * 0.02) * S, 0), i % 2 ? 'rockLight' : 'rock', 'summit cairn', ...at(CAIRN[0] + (i % 2 ? 0.01 : -0.01), 0.07, CAIRN[2] + (i === 2 ? 0.01 : 0)))
    m.rotation.y = i * 1.1
    top = seat(m, i === 0 ? top : top - 0.02)
  }
  const FW = 0.56 * S
  const flag: LiveMesh = k.live('red flag', [{ tag: 'flag', geo: clothGeo(FW, 0.36 * S, 16, 8, () => 'flagRed') }], (px + 0.01) * S, poleY + (POLE_H - 0.26) * S, pz * S)
  k.finish()

  // ---------------------------------------------------------------- motion
  const wl = (): { x: number; z: number } => {
    const wx = ctx.wind.dir.x
    const wz = ctx.wind.dir.y
    const c = Math.cos(site.yaw)
    const s = Math.sin(site.yaw)
    return { x: wx * c - wz * s, z: wx * s + wz * c }
  }
  const wlocal = wl()
  flag.mesh.rotation.y = Math.atan2(-wlocal.z, wlocal.x)
  // wind in the figure's own frame, for the hair
  const hx = wlocal.x * Math.cos(BASE_YAW) - wlocal.z * Math.sin(BASE_YAW)
  const hz = wlocal.x * Math.sin(BASE_YAW) + wlocal.z * Math.cos(BASE_YAW)

  let lastT = NaN
  const still = ctx.reducedMotion
  // reactions: mood, seconds since it started (counts real time even with reduced motion)
  let mood: Mood | null = null
  let rt = 0
  let shown = ''
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0)
  const ID = new THREE.Matrix4()
  const pop = new THREE.Matrix4()
  const showFace = (set: string, signScale: number) => {
    const key = `${set}:${signScale.toFixed(2)}`
    if (key === shown) return
    shown = key
    pop.makeTranslation(...SIGN).multiply(new THREE.Matrix4().makeScale(signScale, signScale, signScale)).multiply(new THREE.Matrix4().makeTranslation(-SIGN[0], -SIGN[1], -SIGN[2]))
    for (const f of faceTags) faceMesh.setMatrix(f.tag, f.set !== set ? ZERO : f.sign ? pop : ID)
    const peace = set === 'peace'
    fingers.setMatrix('f-1', peace ? ID : ZERO)
    fingers.setMatrix('f1', peace ? ID : ZERO)
  }
  showFace('calm', 1)
  const react = (): void => {
    if (!mood) return showFace('calm', 1)
    const r = rt
    const w = win(r, 0, REACT, 0.25) // eases in and out of the move
    const signScale = still ? 1 : Math.min(1, r / 0.25) * (1 + 0.25 * Math.max(0, Math.sin(Math.min(r / 0.25, 1) * Math.PI)))
    showFace(mood, Number(signScale.toFixed(2)))
    if (still) return
    if (mood === 'peace') {
      fig.position.y += Math.abs(Math.sin((r * Math.PI) / 0.45)) * 0.1 * S * win(r, 0, 1.4, 0.2)
      la.rotation.set(-0.2 * w, 0, la.rotation.z * (1 - w) - 2.75 * w)
      le.rotation.set(0, 0, le.rotation.z * (1 - w) + 0.15 * w)
      head.rotation.z += 0.18 * w
    } else if (mood === 'wow') {
      const j = win(r, 0.1, 0.9, 0.9)
      fig.position.y += Math.sin(Math.min(1, Math.max(0, (r - 0.1) / 0.8)) * Math.PI) * 0.32 * S
      fig.scale.y = 1 - 0.12 * win(r, 0, 0.2, 1) - 0.08 * win(r, 0.85, 1.05, 1) + 0.05 * j
      la.rotation.set(0, 0, la.rotation.z * (1 - w) - 2.9 * w)
      le.rotation.set(0, 0, le.rotation.z * (1 - w))
      head.rotation.x -= 0.15 * w
    } else if (mood === 'mad') {
      fig.rotation.z += Math.sin(r * 38) * 0.045 * win(r, 0, 1.6, 0.2)
      fig.position.y += Math.abs(Math.sin(r * 9)) * 0.03 * S * win(r, 0, 1.6, 0.2)
      la.rotation.set(0.2 * w, 0, la.rotation.z * (1 - w) + 0.35 * w)
      le.rotation.set(0, 0, le.rotation.z * (1 - w) - 0.5 * w)
      head.rotation.x += 0.16 * w
    } else {
      head.rotation.z = head.rotation.z * (1 - w) + 0.32 * w
      la.rotation.set(-0.9 * w, 0, la.rotation.z * (1 - w) - 2.35 * w)
      le.rotation.set(0, 0, le.rotation.z * (1 - w) - (1.55 + Math.sin(r * 16) * 0.18) * w)
    }
  }
  const act = (t: number, e: number): void => {
    const c = t % 16
    const look = win(c, 0, 4.5, 0.4)
    const glasses = win(c, 5, 7, 0.5)
    const shade = win(c, 7.5, 11, 0.35)
    const wave = Math.max(win(c, 12, 15, 0.35), e)
    fig.position.y = figY + Math.sin(t * 1.6) * 0.006 * S
    fig.rotation.z = Math.sin(t * 0.5) * 0.01
    fig.rotation.y = BASE_YAW * (1 - e) + FACE_CAM * e + Math.sin(t * 0.23) * 0.08 * (1 - e)
    head.rotation.y = look * Math.sin((c / 4.5) * Math.PI * 2) * 0.55 + shade * Math.sin((c - 7.5) * 1.1) * 0.45
    head.rotation.x = shade * -0.12 + wave * Math.sin(c * 6) * 0.04 + glasses * 0.08
    head.rotation.z = look * 0.06 + wave * 0.1
    const lr = glasses + shade
    la.rotation.set(-lr * 1.25, 0, -0.12 + lr * 0.55 - wave * 2.45)
    le.rotation.set(-lr * 2.0 + glasses * Math.sin(c * 10) * 0.05, 0, 0.08 - lr * 0.2 - wave * (0.45 + Math.sin(c * 9) * 0.45))
    fig.scale.y = 1
    react()
  }
  const motion = (t: number): void => {
    // flag ripple from the pole outward, hair streaming downwind
    const gust = windAt(t).gust
    flag.deform('flag', (x, y, z, out) => {
      const u = x / S
      const v = y / S
      out.set(x, (v - u * u * 0.05 * (1 + Math.sin(t * 2) * 0.3)) * S, z + Math.sin(u * 9 - t * 6 + v * 2) * 0.045 * (u / 0.56) * S * (0.6 + 0.4 * gust))
    })
    for (let kk = 0; kk < 5; kk++) {
      for (let j = 0; j < 4; j++) {
        hair.deform(`s${kk}_${j}`, (x, y, z, out) => {
          const d = Math.max(0, (rootY - y) / S)
          const sway = Math.sin(t * 3 + kk * 0.7 + j) * 0.06 * d
          const stream = (0.12 + 0.18 * gust) * d * d
          out.set(x + (Math.sin(t * 2.2 + kk) * 0.03 * d + hx * stream) * S, y, z + (-(0.1 * d + 0.12 * d * d) + sway + hz * stream) * S)
        })
      }
    }
  }
  motion(0)
  act(0, 0)

  const update = (t: number, dt: number): void => {
    insp.step(dt)
    if (mood) {
      rt += dt
      if (rt >= REACT) mood = null
    }
    const tt = still ? 0 : t
    if (tt !== lastT || insp.v !== 0 || mood || shown !== 'calm:1.00') act(tt, insp.e)
    if (tt !== lastT) motion(tt)
    lastT = tt
  }

  let last: Mood | null = null
  const extra = new THREE.Box3(new THREE.Vector3(-1.3 * S, 0, -0.9 * S), new THREE.Vector3(1.0 * S, 2.2 * S, 0.9 * S)) // a little generous so she stays clickable
  const h = makeHandle(k, {
    id: 'girl' as never,
    update,
    setInspected: (on, instant) => {
      if (!on) mood = null
      insp.set(on, instant === true || still)
      act(lastT || 0, insp.e)
    },
    inspectView: { yaw: 0.4, pitch: 0.18 },
    extra,
  })
  /** a click on her in the close-up: a different reaction from last time, picked at random */
  const poke = () => {
    if (insp.to !== 1) return
    const pick = MOODS.filter((m) => m !== last)
    last = mood = pick[Math.floor(Math.random() * pick.length)]
    rt = 0
    act(lastT || 0, insp.e)
  }
  return Object.assign(h, { poke }) as unknown as FigureHandle
}
