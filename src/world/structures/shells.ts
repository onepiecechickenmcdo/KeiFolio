import * as THREE from 'three'
import { SHELL_TOOLS } from '../../content/shells.ts'
import { U } from '../core/palette.ts'
import { SHELLS } from '../core/sites.ts'
import type { ShellId, ShellsHandle, WorldCtx } from '../core/types.ts'
import { smooth } from './kit.ts'

const TAU = Math.PI * 2
const LIFT = 0.18
const BOB = 0.025
const SCALE_UP = 0.15
const THICK = 0.08
const TILT = (15 * Math.PI) / 180

// ---------------------------------------------------------------- svg path -> shapes
function arcToCubics(x1: number, y1: number, rx0: number, ry0: number, phiDeg: number, fa: number, fs: number, x2: number, y2: number): number[][] {
  if (rx0 === 0 || ry0 === 0) return [[x1, y1, x2, y2, x2, y2]]
  const phi = (phiDeg * Math.PI) / 180
  const cp = Math.cos(phi), sp = Math.sin(phi)
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy
  let rx = Math.abs(rx0), ry = Math.abs(ry0)
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
  if (lam > 1) { const k = Math.sqrt(lam); rx *= k; ry *= k }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
  const co = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, num / den))
  const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2
  const ang = (ux: number, uy: number, vx: number, vy: number): number => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry)
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry)
  if (!fs && dth > 0) dth -= TAU
  if (fs && dth < 0) dth += TAU
  const n = Math.max(1, Math.ceil(Math.abs(dth) / (Math.PI / 2)))
  const delta = dth / n
  const t = (4 / 3) * Math.tan(delta / 4)
  const pt = (a: number): [number, number] => [cx + rx * Math.cos(a) * cp - ry * Math.sin(a) * sp, cy + rx * Math.cos(a) * sp + ry * Math.sin(a) * cp]
  const dv = (a: number): [number, number] => [-rx * Math.sin(a) * cp - ry * Math.cos(a) * sp, -rx * Math.sin(a) * sp + ry * Math.cos(a) * cp]
  const out: number[][] = []
  for (let i = 0; i < n; i++) {
    const a1 = th1 + i * delta, a2 = a1 + delta
    const p1 = pt(a1), p2 = pt(a2), d1 = dv(a1), d2 = dv(a2)
    out.push([p1[0] + t * d1[0], p1[1] + t * d1[1], p2[0] - t * d2[0], p2[1] - t * d2[1], p2[0], p2[1]])
  }
  return out
}

/** A 24x24 simple-icons path as THREE shapes, y up, centred on the origin. */
export function pathShapes(d: string): THREE.Shape[] {
  const sp = new THREE.ShapePath()
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []
  let i = 0
  const num = (): number => parseFloat(tok[i++])
  const flag = (): number => {
    const t = tok[i]
    const f = t[0] === '1' ? 1 : 0
    if (t.length > 1) tok[i] = t.slice(1)
    else i++
    return f
  }
  const X = (x: number): number => x - 12
  const Y = (y: number): number => 12 - y
  let cx = 0, cy = 0, sx = 0, sy = 0
  let lcx = 0, lcy = 0 // last control point
  let cmd = ''
  let prev = ''
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++]
    else if (cmd === 'M') cmd = 'L'
    else if (cmd === 'm') cmd = 'l'
    const rel = cmd === cmd.toLowerCase()
    const ox = rel ? cx : 0, oy = rel ? cy : 0
    const C = cmd.toUpperCase()
    if (C === 'Z') {
      sp.currentPath?.closePath()
      cx = sx; cy = sy
    } else if (C === 'M') {
      cx = ox + num(); cy = oy + num(); sx = cx; sy = cy
      sp.moveTo(X(cx), Y(cy))
    } else if (C === 'L') {
      cx = ox + num(); cy = oy + num()
      sp.lineTo(X(cx), Y(cy))
    } else if (C === 'H') {
      cx = ox + num()
      sp.lineTo(X(cx), Y(cy))
    } else if (C === 'V') {
      cy = oy + num()
      sp.lineTo(X(cx), Y(cy))
    } else if (C === 'C' || C === 'S') {
      let x1: number, y1: number
      if (C === 'C') { x1 = ox + num(); y1 = oy + num() } else { const r = /[CcSs]/.test(prev); x1 = r ? 2 * cx - lcx : cx; y1 = r ? 2 * cy - lcy : cy }
      const x2 = ox + num(), y2 = oy + num(), x = ox + num(), y = oy + num()
      sp.bezierCurveTo(X(x1), Y(y1), X(x2), Y(y2), X(x), Y(y))
      lcx = x2; lcy = y2; cx = x; cy = y
    } else if (C === 'Q' || C === 'T') {
      let x1: number, y1: number
      if (C === 'Q') { x1 = ox + num(); y1 = oy + num() } else { const r = /[QqTt]/.test(prev); x1 = r ? 2 * cx - lcx : cx; y1 = r ? 2 * cy - lcy : cy }
      const x = ox + num(), y = oy + num()
      sp.quadraticCurveTo(X(x1), Y(y1), X(x), Y(y))
      lcx = x1; lcy = y1; cx = x; cy = y
    } else if (C === 'A') {
      const rx = num(), ry = num(), rot = num(), fa = flag(), fs = flag()
      const x = ox + num(), y = oy + num()
      for (const c of arcToCubics(cx, cy, rx, ry, rot, fa, fs, x, y)) sp.bezierCurveTo(X(c[0]), Y(c[1]), X(c[2]), Y(c[3]), X(c[4]), Y(c[5]))
      cx = x; cy = y
    } else {
      i++ // unknown command: skip a token so we always progress
    }
    prev = cmd
  }
  return sp.toShapes()
}

// ---------------------------------------------------------------- tokens
interface Item {
  id: ShellId
  verts: Float32Array // local vertices, lying flat, centred on x/z, bottom at y = 0
  baseCol: Float32Array
  start: number // first vertex in the merged buffer
  count: number
  pos: THREE.Vector3
  yaw: number
  restQ: THREE.Quaternion
  restLift: number
  hidden: boolean
  length: number
  active: number // 0..1
  bob: number // 0..1 glint/bob pulse
  target: number
}

/** Flat, shaded vertex colours: tops full tone, sides darker. */
function paint(geo: THREE.BufferGeometry, col: THREE.Color, out: number[]): void {
  const n = geo.getAttribute('normal')
  for (let i = 0; i < n.count; i++) {
    const sh = n.getY(i) > 0.5 ? 1 : 0.7
    out.push(col.r * sh, col.g * sh, col.b * sh)
  }
}

function token(tool: (typeof SHELL_TOOLS)[number], length: number): { pos: Float32Array; col: Float32Array } {
  const colors: number[] = []
  const raw = new THREE.ExtrudeGeometry(pathShapes(tool.path), { depth: 1, bevelEnabled: false, curveSegments: 2 })
  raw.computeBoundingBox()
  const bb = raw.boundingBox as THREE.Box3
  const k = length / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y)
  raw.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, 0)
  raw.scale(k, k, THICK)
  raw.rotateX(-Math.PI / 2)
  const c = new THREE.Color().setHex(parseInt(tool.hex, 16))
  // very dark logos vanish on sand: lift their top tone toward inkMid
  if (c.r + c.g + c.b < 0.6) c.lerp(U.inkMid.value, 0.55)
  paint(raw, c, colors)
  const pos = (raw.getAttribute('position').array as Float32Array).slice()
  raw.dispose()
  return { pos, col: Float32Array.from(colors) }
}

export function buildShells(ctx: WorldCtx): ShellsHandle {
  const root = new THREE.Group()
  const rng = ctx.rng(14)
  const solo = ctx.mode === 'solo'
  const items: Item[] = []
  const stats: { id: ShellId; tris: number; length: number; thickness: number }[] = []
  const posParts: Float32Array[] = []
  const colParts: Float32Array[] = []
  let at = 0
  const up = new THREE.Vector3(0, 1, 0)

  SHELLS.forEach((s, n) => {
    const tool = SHELL_TOOLS.find((t) => t.id === s.id)
    if (!tool) throw new Error(`no tool for shell ${s.id}`)
    const length = 0.7 + rng() * 0.3
    const t = token(tool, length)
    const yaw = Math.PI / 4 + (rng() * 2 - 1) * ((35 * Math.PI) / 180) // logo up faces away from the +x,+z camera
    const phi = rng() * TAU
    const tilt = ((8 + rng() * 8) * Math.PI) / 180
    const restQ = new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(Math.cos(phi), 0, Math.sin(phi)), tilt)
      .multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw))
    // lowest vertex rests on the sand
    let low = Infinity
    const tmp = new THREE.Vector3()
    for (let i = 0; i < t.pos.length; i += 3) low = Math.min(low, tmp.set(t.pos[i], t.pos[i + 1], t.pos[i + 2]).applyQuaternion(restQ).y)
    const count = t.pos.length / 3
    const x = solo ? -4.8 + (n % 7) * 1.6 : s.x
    const z = solo ? (n < 7 ? -0.8 : 0.8) : s.z
    const y = solo ? 0 : ctx.ground.heightAt(s.x, s.z) + 0.01
    items.push({
      id: s.id,
      verts: t.pos,
      baseCol: t.col,
      start: at,
      count,
      pos: new THREE.Vector3(x, y, z),
      yaw,
      restQ,
      restLift: -low,
      hidden: false,
      length,
      active: 0,
      bob: 0,
      target: 0,
    })
    posParts.push(new Float32Array(t.pos.length))
    colParts.push(t.col)
    stats.push({ id: s.id, tris: count / 3, length, thickness: THICK })
    at += count
  })

  const posArr = new Float32Array(at * 3)
  const colArr = new Float32Array(at * 3)
  items.forEach((it) => colArr.set(it.baseCol, it.start * 3))
  const geo = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(posArr, 3)
  pos.setUsage(THREE.DynamicDrawUsage)
  const col = new THREE.BufferAttribute(colArr, 3)
  col.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', col)
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(at * 2), 2))
  // same flags as the ferry board so both share one basic shader program
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1)
  white.needsUpdate = true
  const mat = new THREE.MeshBasicMaterial({ map: white, vertexColors: true, alphaTest: 0.05, toneMapped: false })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.name = 'shell tokens'
  root.add(mesh)

  const q = new THREE.Quaternion()
  const qt = new THREE.Quaternion()
  const tiltAxis = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2)
  const v = new THREE.Vector3()

  const apply = (n: number): void => {
    const it = items[n]
    const a = smooth(it.active)
    qt.setFromAxisAngle(tiltAxis, TILT * a)
    q.copy(qt).multiply(it.restQ)
    const sc = 1 + SCALE_UP * a
    const base = it.start * 3
    if (it.hidden) {
      for (let i = 0; i < it.count; i++) {
        posArr[base + i * 3] = it.pos.x
        posArr[base + i * 3 + 1] = it.pos.y
        posArr[base + i * 3 + 2] = it.pos.z
      }
      return
    }
    for (let i = 0; i < it.count; i++) {
      v.set(it.verts[i * 3], it.verts[i * 3 + 1], it.verts[i * 3 + 2]).multiplyScalar(sc).applyQuaternion(q)
      posArr[base + i * 3] = v.x + it.pos.x
      posArr[base + i * 3 + 1] = v.y + it.pos.y + it.restLift * sc + LIFT * a + BOB * it.bob
      posArr[base + i * 3 + 2] = v.z + it.pos.z
    }
    // glint: a brief wash toward white while at rest
    const w = 0.35 * it.bob * (1 - a)
    for (let i = 0; i < it.count * 3; i++) colArr[base + i] = it.baseCol[i] + (1 - it.baseCol[i]) * w
  }
  items.forEach((_, n) => apply(n))
  pos.needsUpdate = true
  col.needsUpdate = true

  let manual = false
  let auto = -1
  const setActive = (id: ShellId | null): void => {
    items.forEach((it) => (it.target = it.id === id ? 1 : 0))
    if (ctx.reducedMotion) {
      items.forEach((it, n) => {
        it.active = it.target
        apply(n)
      })
      pos.needsUpdate = true
      col.needsUpdate = true
    }
  }
  const update = (t: number, dt: number): void => {
    if (solo && !manual) {
      const idx = Math.floor(t / 2) % items.length
      if (idx !== auto) {
        auto = idx
        setActive(items[idx].id)
      }
    }
    let dirty = false
    items.forEach((it, n) => {
      // a brief glint and 2.5 cm bob every 6 s, staggered per token; none under reduced motion
      const u = ctx.reducedMotion ? 1 : ((t + n * 0.43) % 6) / 1.2
      const b = u < 1 ? Math.sin(Math.PI * u) : 0
      if (b !== it.bob) {
        it.bob = b
        apply(n)
        dirty = true
      }
      if (it.active !== it.target) {
        const d = dt / 0.15
        it.active += Math.max(-d, Math.min(d, it.target - it.active))
        apply(n)
        dirty = true
      }
    })
    if (dirty) {
      pos.needsUpdate = true
      col.needsUpdate = true
    }
  }

  const pieces = new Map<ShellId, { root: THREE.Group; bounds: THREE.Box3 }>()
  const hitGeo = new THREE.SphereGeometry(0.7, 6, 4)
  const hitMat = new THREE.MeshBasicMaterial({ visible: false })
  const out = items.map((it) => {
    const hb = new THREE.Mesh(hitGeo, hitMat)
    hb.position.set(it.pos.x, it.pos.y + 0.15, it.pos.z)
    hb.userData.target = `shell:${it.id}`
    root.add(hb)
    return { id: it.id, label: SHELL_TOOLS.find((s) => s.id === it.id)?.label ?? it.id, position: it.pos.clone(), hitbox: hb as THREE.Object3D }
  })
  root.userData.shells = stats
  return {
    root,
    items: out,
    update,
    setActive(id) {
      manual = true
      setActive(id)
    },
    inspectPiece(id) {
      let p = pieces.get(id)
      if (!p) {
        const it = items.find((x) => x.id === id)
        if (!it) throw new Error(`no shell ${id}`)
        const g = new THREE.BufferGeometry()
        const pv = it.verts.slice()
        g.setAttribute('position', new THREE.BufferAttribute(pv, 3))
        g.setAttribute('color', new THREE.BufferAttribute(it.baseCol.slice(), 3))
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pv.length / 3) * 2), 2))
        g.rotateX(Math.PI / 2) // lie flat -> face +z, logo upright
        g.computeBoundingBox()
        const bounds = g.boundingBox as THREE.Box3
        g.translate(-(bounds.min.x + bounds.max.x) / 2, -(bounds.min.y + bounds.max.y) / 2, -(bounds.min.z + bounds.max.z) / 2)
        g.computeBoundingBox()
        const m = new THREE.Mesh(g, mat)
        m.name = `logo ${id}`
        m.frustumCulled = false
        const group = new THREE.Group()
        group.name = `logo piece ${id}`
        group.userData.shell = id
        group.add(m)
        p = { root: group, bounds: (g.boundingBox as THREE.Box3).clone() }
        pieces.set(id, p)
      }
      return { root: p.root, bounds: p.bounds.clone() }
    },
    setHidden(id, hidden) {
      const n = items.findIndex((x) => x.id === id)
      if (n < 0) return
      items[n].hidden = hidden
      apply(n)
      pos.needsUpdate = true
      col.needsUpdate = true
    },
    dispose() {
      pieces.forEach((p) => p.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()))
      geo.dispose()
      mat.dispose()
      white.dispose()
      hitGeo.dispose()
    },
  }
}
