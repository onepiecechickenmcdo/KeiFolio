import * as THREE from 'three'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import { bakeStatic, concatGeometries } from '../core/materials.ts'
import { createPerson, peopleInstanced } from '../core/people.ts'
import type { PersonSpec, ShirtKey, SkinKey } from '../core/people.ts'
import { SITES, FERRY_ROUTE, SEA_STACKS } from '../core/sites.ts'
import type { Tick, WorldCtx } from '../core/types.ts'
import { hash2 } from './noise.ts'
import type { Plan, Route } from './scatter.ts'
import { ico, Soup } from './shapes.ts'

const P = (k: ColorKey) => PALETTE_KEYS.indexOf(k)
type V3 = [number, number, number]

// ---------------------------------------------------------------- gulls

function gullBody(): THREE.BufferGeometry {
  const s = new Soup()
  // body along +z, head forward
  const ring = (z: number, r: number, y: number): V3[] => [0, 1, 2, 3, 4].map((k) => [Math.cos((k / 5) * 6.283) * r, y + Math.sin((k / 5) * 6.283) * r * 0.8, z] as V3)
  const zs: [number, number, number][] = [[-0.55, 0.0, 0], [-0.3, 0.12, 0.0], [0.05, 0.17, 0], [0.38, 0.13, 0.02], [0.62, 0.07, 0.05]]
  for (let i = 0; i + 1 < zs.length; i++) {
    const a = ring(zs[i][0], zs[i][1], zs[i][2])
    const b = ring(zs[i + 1][0], zs[i + 1][1], zs[i + 1][2])
    for (let k = 0; k < 5; k++) s.quad(a[(k + 1) % 5], a[k], b[k], b[(k + 1) % 5], k < 2 ? 'canvasWhite' : 'cabinShade')
  }
  ico(s, [0, 0.07, 0.66], 0.075, 'canvasWhite')
  s.tri([-0.025, 0.07, 0.72], [0.025, 0.07, 0.72], [0, 0.04, 0.86], 'mustard')
  s.card([0, 0.02, -0.5], [-0.12, 0.0, -0.78], [0.12, 0.0, -0.78], 'canvasWhite')
  return s.build()
}

function gullWing(): THREE.BufferGeometry {
  const s = new Soup()
  // root at the origin, extends along +x, slightly swept back
  const root0: V3 = [0, 0, 0.22]
  const root1: V3 = [0, 0, -0.2]
  const mid0: V3 = [0.55, 0.02, 0.2]
  const mid1: V3 = [0.55, 0.02, -0.28]
  const tip: V3 = [1.25, 0.05, -0.42]
  s.card(root0, mid0, mid1, 'canvasWhite')
  s.card(root0, mid1, root1, 'canvasWhite')
  s.card(mid0, tip, mid1, 'canvasWhite', 0, 'inkMid')
  return s.build()
}

function palMesh(ctx: WorldCtx, geo: THREE.BufferGeometry, count: number): THREE.InstancedMesh {
  const m = new THREE.InstancedMesh(geo, ctx.mats.toonPal(), count)
  m.frustumCulled = false
  m.castShadow = false
  return m
}

export function buildGulls(ctx: WorldCtx): { group: THREE.Group; update: Tick; count: number } {
  const group = new THREE.Group()
  const rng = ctx.rng(7)
  const bodies = palMesh(ctx, gullBody(), 7)
  const wings = palMesh(ctx, gullWing(), 14)
  group.add(bodies, wings)
  interface Path { cx: number; cz: number; rx: number; rz: number; y: number; period: number; phase: number; flapT: number }
  const paths: Path[] = [
    { cx: -20, cz: -21, rx: 21, rz: 19, y: 25, period: 19, phase: 0, flapT: 4.2 },
    { cx: -20, cz: -21, rx: 16, rz: 15, y: 31, period: 16, phase: 2.1, flapT: 3.4 },
    { cx: -24, cz: -26, rx: 26, rz: 22, y: 21, period: 20, phase: 4.2, flapT: 4.8 },
    { cx: -18, cz: 28, rx: 11, rz: 8, y: 17, period: 15, phase: 1.0, flapT: 3.7 },
    { cx: -14, cz: 26, rx: 8, rz: 10, y: 21, period: 18, phase: 3.3, flapT: 4.4 },
    { cx: -52, cz: -4, rx: 4, rz: 40, y: 20, period: 20, phase: 0.6, flapT: 3.9 },
    { cx: 48, cz: -24, rx: 5, rz: 28, y: 23, period: 17, phase: 5.2, flapT: 3.1 },
  ]
  void rng
  const m = new THREE.Matrix4()
  const mw = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const one = new THREE.Vector3(1, 1, 1)
  const mirror = new THREE.Vector3(-1, 1, 1)
  const pos = new THREE.Vector3()
  const wpos = new THREE.Vector3()
  const wq = new THREE.Quaternion()
  const update: Tick = (t) => {
    paths.forEach((p, i) => {
      const a = (t / p.period) * 6.283 + p.phase
      const x = p.cx + Math.cos(a) * p.rx
      const z = p.cz + Math.sin(a) * p.rz
      const dx = -Math.sin(a) * p.rx
      const dz = Math.cos(a) * p.rz
      const yaw = Math.atan2(dx, dz)
      const bank = -0.28 * Math.sign(p.rx * p.rz)
      const ct = (t + p.phase * 3) % p.flapT
      const flap = ct < 1.2 ? Math.sin((ct / 1.2) * Math.PI * 2.4) * Math.sin((ct / 1.2) * Math.PI) : 0
      const y = p.y + 0.5 * Math.sin(t * 0.4 + i) + flap * 0.15
      pos.set(x, y, z)
      e.set(0.05 + flap * 0.04, yaw, bank, 'YXZ')
      q.setFromEuler(e)
      m.compose(pos, q, one)
      bodies.setMatrixAt(i, m)
      for (const side of [0, 1]) {
        const ang = 0.18 + flap * 0.75
        wpos.set(0, 0.08, 0)
        wq.setFromEuler(new THREE.Euler(0, 0, side ? Math.PI - ang : ang, 'XYZ'))
        // side 0: right wing (+x) rises with ang; side 1: left wing mirrored
        mw.compose(wpos, wq, side ? mirror : one)
        if (side) {
          wq.setFromEuler(new THREE.Euler(0, 0, -ang, 'XYZ'))
          mw.compose(wpos, wq, mirror)
        }
        wings.setMatrixAt(i * 2 + side, new THREE.Matrix4().multiplyMatrices(m, mw))
      }
    })
    bodies.instanceMatrix.needsUpdate = true
    wings.instanceMatrix.needsUpdate = true
  }
  update(0, 0)
  return { group, update, count: paths.length }
}

// ---------------------------------------------------------------- walkers and swimmers

export function buildWalkers(ctx: WorldCtx, plan: Plan): { root: THREE.Group; update: Tick; count: number; dispose: () => void } {
  const shirts: ShirtKey[] = ['red', 'sea', 'mustard']
  const skins: SkinKey[] = ['skinA', 'skinB', 'skinA']
  const swimmers = plan.beachPeople.filter((b) => b.kind === 'swimmer')
  const list: PersonSpec[] = [
    ...plan.walkers.map((w, i) => ({ x: w.pts[0][0], y: 0, z: w.pts[0][1], yaw: 0, shirt: shirts[i % 3], skin: skins[i % 3] })),
    ...swimmers.map((s, i) => ({ x: s.x, y: -0.9, z: s.z, yaw: s.yaw, shirt: shirts[i % 2], skin: skins[i % 2] })),
  ]
  const people = peopleInstanced(ctx.mats, list)
  const nW = plan.walkers.length
  const lens = plan.walkers.map((w) => w.len)
  const seg = (r: Route, s: number) => {
    // point and heading at arc length s along the route polyline
    let acc = 0
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const dx = r.pts[i + 1][0] - r.pts[i][0]
      const dz = r.pts[i + 1][1] - r.pts[i][1]
      const l = Math.hypot(dx, dz)
      if (s <= acc + l || i + 2 === r.pts.length) {
        const u = l === 0 ? 0 : Math.min(1, Math.max(0, (s - acc) / l))
        return { x: r.pts[i][0] + dx * u, z: r.pts[i][1] + dz * u, hx: dx / (l || 1), hz: dz / (l || 1) }
      }
      acc += l
    }
    return { x: r.pts[0][0], z: r.pts[0][1], hx: 0, hz: 1 }
  }
  const update: Tick = (t) => {
    plan.walkers.forEach((r, i) => {
      const leg = lens[i] / r.speed
      const period = 2 * (leg + 1)
      const ph = (t + r.s0 / r.speed) % period
      let s: number
      let dir = 1
      let moving = true
      if (ph < leg) s = ph * r.speed
      else if (ph < leg + 1) { s = lens[i]; moving = false }
      else if (ph < 2 * leg + 1) { s = lens[i] - (ph - leg - 1) * r.speed; dir = -1 }
      else { s = 0; moving = false }
      const p = seg(r, s)
      const swing = moving ? 0.35 * Math.sin(t * 6.283 * 2 + i) : 0
      const bob = moving ? 0.04 * Math.abs(Math.sin(t * 6.283 * 2 + i)) : 0
      const y = Math.max(0.02, ctx.ground.heightAt(p.x, p.z)) + bob
      people.set(i, p.x, y, p.z, Math.atan2(p.hx * dir, p.hz * dir), swing)
    })
    swimmers.forEach((sw, k) => {
      const y = Math.max(-1.05, ctx.ground.heightAt(sw.x, sw.z) + 0.02) + 0.06 * Math.sin(t * 2.1 + k * 2)
      people.set(nW + k, sw.x, y, sw.z, sw.yaw + 0.2 * Math.sin(t * 0.5 + k), 0)
    })
    people.commit()
  }
  update(0, 0)
  return { root: people.root, update, count: list.length, dispose: people.dispose }
}

// ---------------------------------------------------------------- goats

export function buildGoats(ctx: WorldCtx, plan: Plan): { root: THREE.Group; update: Tick; count: number } {
  const root = new THREE.Group()
  const body = new Soup()
  const legs = new Soup()
  // goat faces +z
  const box = (s: Soup, cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, key: ColorKey) => {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2
    s.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], key, 0.03)
    s.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], key)
    s.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], key, -0.03)
    s.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], key, -0.02)
    s.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], key, -0.02)
    s.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], key)
  }
  box(body, 0, 0.62, 0, 0.36, 0.34, 0.74, 'canvasWhite')
  box(body, 0, 0.75, 0.46, 0.2, 0.3, 0.24, 'canvasWhite')
  box(body, 0, 0.78, 0.62, 0.16, 0.18, 0.16, 'trunk')
  box(body, -0.07, 0.98, 0.5, 0.04, 0.2, 0.04, 'woodLight')
  box(body, 0.07, 0.98, 0.5, 0.04, 0.2, 0.04, 'woodLight')
  box(body, 0, 0.62, -0.42, 0.06, 0.16, 0.06, 'trunk')
  box(body, 0, 0.56, 0.7, 0.05, 0.1, 0.05, 'canvasWhite')
  box(legs, 0, -0.22, 0, 0.07, 0.44, 0.07, 'trunk') // one leg, pivot at its top
  const bodies = palMesh(ctx, body.build(), 3)
  const legGeo = legs.build()
  const legMesh = palMesh(ctx, legGeo, 12)
  root.add(bodies, legMesh)
  const m = new THREE.Matrix4()
  const lm = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const qx = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const one = new THREE.Vector3(1, 1, 1)
  const legPos: [number, number][] = [[-0.12, 0.3], [0.12, 0.3], [-0.12, -0.3], [0.12, -0.3]]
  const update: Tick = (t) => {
    plan.goats.forEach((g, i) => {
      const period = 6 + (i % 3) * 2 // a step every 6 to 10 s
      const cyc = Math.floor((t + i * 3.1) / period)
      const ph = ((t + i * 3.1) % period) / 1.4
      const stepping = ph < 1
      const u = stepping ? ph : 1
      const back = cyc % 2 === 0
      const base = (cyc * 0.5) % 1
      void base
      const off = (back ? u - 1 : -u) * 0.25 + (back ? 0.25 : 0.25) * 0 // moves 0.5 m back and forth
      const yaw = g.yaw + (cyc % 2 === 0 ? 0 : 0)
      const fx = Math.sin(yaw)
      const fz = Math.cos(yaw)
      const x = g.x + fx * off * 2
      const z = g.z + fz * off * 2
      const y = ctx.ground.heightAt(x, z) + (stepping ? 0.03 * Math.sin(u * 3.14) : 0)
      const headDip = stepping ? 0 : 0
      void headDip
      q.setFromAxisAngle(up, yaw)
      m.compose(new THREE.Vector3(x, y, z), q, one)
      bodies.setMatrixAt(i, m)
      legPos.forEach(([lx, lz], k) => {
        const sw = stepping ? 0.55 * Math.sin(u * 6.283 + (k % 2 ? 3.14 : 0) + (k > 1 ? 1.5 : 0)) : 0
        qx.setFromAxisAngle(new THREE.Vector3(1, 0, 0), sw)
        lm.compose(new THREE.Vector3(lx, 0.46, lz), qx, one)
        legMesh.setMatrixAt(i * 4 + k, new THREE.Matrix4().multiplyMatrices(m, lm))
      })
    })
    bodies.instanceMatrix.needsUpdate = true
    legMesh.instanceMatrix.needsUpdate = true
  }
  update(0, 0)
  return { root, update, count: plan.goats.length }
}

// ---------------------------------------------------------------- crab

export function buildCrab(ctx: WorldCtx, plan: Plan): { root: THREE.Group; update: Tick; count: number } | null {
  const pool = plan.pools.find((p) => p.crab)
  if (!pool) return null
  const g = new THREE.Group()
  const s = new Soup()
  ico(s, [0, 0.07, 0], 0.1, 'red', 0.55)
  for (const sd of [-1, 1]) {
    ico(s, [sd * 0.17, 0.08, 0.1], 0.045, 'red')
    s.card([sd * 0.1, 0.07, 0.05], [sd * 0.2, 0.07, 0.08], [sd * 0.19, 0.12, 0.13], 'red')
    for (let k = 0; k < 3; k++) s.card([sd * 0.08, 0.05, -0.05 + k * 0.05], [sd * 0.2, 0.0, -0.07 + k * 0.07], [sd * 0.2, 0.03, -0.05 + k * 0.07], 'red')
  }
  ico(s, [-0.04, 0.15, 0.07], 0.018, 'ink')
  ico(s, [0.04, 0.15, 0.07], 0.018, 'ink')
  const mesh = new THREE.Mesh(s.build(), ctx.mats.toonPal())
  mesh.castShadow = false
  g.add(mesh)
  const update: Tick = (t) => {
    // sidles 1 m every 8 s: 1.2 s of moving, then still
    const cyc = Math.floor(t / 8)
    const ph = (t % 8) / 1.2
    const u = Math.min(1, ph)
    const dir = cyc % 2 === 0 ? 1 : -1
    const off = (cyc % 2 === 0 ? u : 1 - u) - 0.5
    void dir
    const x = pool.x + off * 1.0 + pool.r * 0.9
    const z = pool.z + pool.r * 0.4
    g.position.set(x, ctx.ground.heightAt(x, z) + 0.01, z)
    g.rotation.y = 1.57
    g.rotation.z = ph < 1 ? 0.08 * Math.sin(t * 25) : 0
  }
  update(0, 0)
  return { root: g, update, count: 1 }
}

// ---------------------------------------------------------------- boats and buoys

interface HullOpts {
  /** open top (people sit inside) instead of a closed deck */
  open?: boolean
  /** bow and stern rise as a fraction of H */
  rise?: number
}

/** Hull with its gunwale about at y = 0 mid-ship and its keel at -H. Callers lift it by 2H/3 so a third sits under water. */
function hullGeometry(L: number, W: number, H: number, hull: ColorKey, deck: ColorKey, stripe: ColorKey | null, o: HullOpts = {}): THREE.BufferGeometry {
  const s = new Soup()
  const n = 10
  const rk = o.rise ?? 0.55
  const st = (i: number) => {
    const u = i / n
    const z = (u - 0.5) * L
    const w = (W / 2) * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.06 + u * 0.88)), 0.7)
    const rise = H * rk * Math.pow(Math.abs(u - 0.5) * 2, 3)
    return { z, w: i === n ? w * 0.12 : w, rise }
  }
  const pts = (c: ReturnType<typeof st>, k = 1): V3[] => {
    const yr = c.rise
    const ys = Math.max(-H * 0.5, yr - H * 0.3 * k) // lower edge of the painted stripe
    return [[-c.w, yr, c.z], [-c.w * 0.97, ys, c.z], [-c.w * 0.82, -H * 0.55, c.z], [0, -H, c.z], [c.w * 0.82, -H * 0.55, c.z], [c.w * 0.97, ys, c.z], [c.w, yr, c.z]]
  }
  const inner = (p: V3[]): V3[] => p.map(([x, y, z]) => [x * 0.88, y < 0 ? y * 0.86 + 0.02 : y - 0.01, z] as V3)
  for (let i = 0; i < n; i++) {
    const pa = pts(st(i))
    const pb = pts(st(i + 1))
    const keys: ColorKey[] = [stripe ?? hull, hull, hull, hull, hull, stripe ?? hull]
    for (let k = 0; k < 6; k++) s.quad(pa[k + 1], pb[k + 1], pb[k], pa[k], keys[k], k >= 4 ? 0.04 : 0)
    if (o.open) {
      const ia = inner(pa)
      const ib = inner(pb)
      for (let k = 0; k < 6; k++) s.quad(ia[k], ib[k], ib[k + 1], ia[k + 1], deck, 0.02) // inner liner, facing in
      s.quad(ia[0], ib[0], pb[0], pa[0], deck, 0.05) // rim, left
      s.quad(pa[6], pb[6], ib[6], ia[6], deck, 0.05) // rim, right
    } else {
      s.quad(pa[0], pb[0], pb[6], pa[6], deck, 0.03) // closed deck
    }
  }
  return s.build()
}

/** Thin rod between two points. */
function rod(a: V3, b: V3, r: number, key: ColorKey, n = 5): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a)
  const vb = new THREE.Vector3(...b)
  const len = va.distanceTo(vb)
  const g = new THREE.CylinderGeometry(r, r, len, n, 1).toNonIndexed()
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()))
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
  g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(P(key)), 1))
  g.computeVertexNormals()
  return g
}

/** Flat foam ring on the water around a hull of length L and beam W (y relative to the water, group lifts handle the rest). */
function foamRing(L: number, W: number): THREE.BufferGeometry {
  const s = new Soup()
  const m = 20
  const pt = (i: number, grow: number): V3 => {
    const a = (i / m) * Math.PI * 2
    return [Math.cos(a) * (W / 2 + grow), 0, Math.sin(a) * (L / 2 + grow * 1.2)]
  }
  for (let i = 0; i < m; i++) s.quad(pt(i, -0.04), pt(i + 1, -0.04), pt(i + 1, 0.28), pt(i, 0.28), 'foam')
  return s.build()
}

/** Lift every child of a boat so a third of the hull is under the water, and add the foam ring at the waterline. */
function floatBoat(g: THREE.Group, ctx: WorldCtx, lift: number, L: number, W: number): void {
  const ring = new THREE.Mesh(foamRing(L, W), ctx.mats.toonPal())
  ring.position.y = 0.07 - lift
  g.add(ring)
  for (const c of g.children) c.position.y += lift
}

function addPerson(g: THREE.Group, ctx: WorldCtx, x: number, y: number, z: number, yaw: number, pose: 'sit' | 'stand', shirt: ShirtKey, skin: SkinKey, name: string): void {
  const p = createPerson(ctx.mats, { pose, shirt, skin, name })
  p.position.set(x, y, z)
  p.rotation.y = yaw
  g.add(p)
}

function mastMesh(ctx: WorldCtx, g: THREE.Group, parts: { geo: THREE.BufferGeometry }[]): void {
  const mesh = new THREE.Mesh(concatGeometries(parts), ctx.mats.toonPal())
  g.add(mesh)
}

function cylGeo(x: number, y: number, z: number, r: number, h: number, key: ColorKey, rotX = 0, rotZ = 0, n = 5): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, h, n, 1).toNonIndexed().rotateX(rotX).rotateZ(rotZ).translate(x, y, z)
  g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(P(key)), 1))
  g.computeVertexNormals()
  return g
}

export function buildBoats(ctx: WorldCtx, plan: Plan): { root: THREE.Group; update: Tick; count: Record<string, number> } {
  const root = new THREE.Group()
  const bobbers: { g: THREE.Group; ph: number; roll: number }[] = []
  const bob = (g: THREE.Group, ph: number, roll = 1) => {
    root.add(g)
    bobbers.push({ g, ph, roll })
  }

  // sailboat
  const sail = new THREE.Group()
  {
    sail.add(new THREE.Mesh(hullGeometry(3.8, 1.3, 0.6, 'boatGreen', 'woodLight', 'canvasWhite', { open: true, rise: 0.8 }), ctx.mats.toonPal()))
    const s = new Soup()
    s.card([0, 0.7, 0.2], [0, 4.4, 0.2], [0, 0.7, 1.7], 'sail', 0.02)
    s.card([0, 0.7, -0.15], [0, 4.0, -0.05], [0, 0.7, -1.5], 'sail', -0.03)
    s.card([0, 4.4, 0.2], [0.02, 4.7, 0.2], [0.02, 4.4, 0.55], 'red')
    s.quad([-0.35, 0.05, -0.2], [0.35, 0.05, -0.2], [0.35, 0.05, -0.7], [-0.35, 0.05, -0.7], 'woodLight')
    mastMesh(ctx, sail, [{ geo: s.build() }, { geo: cylGeo(0, 2.4, 0.15, 0.06, 4.1, 'trunk') }, { geo: cylGeo(0, 0.95, 0.55, 0.045, 2.2, 'trunk', Math.PI / 2) }])
    addPerson(sail, ctx, 0, -0.25, -0.9, 0, 'sit', 'canvasWhite', 'skinB', 'sailor')
    floatBoat(sail, ctx, 0.4, 3.8, 1.3)
    bakeStatic(sail)
  }
  sail.userData = { loop: 80 }
  sail.name = 'boat:sailboat'
  bob(sail, 0.4)

  // bangka with two outriggers and two fishers, anchored
  const bangka = new THREE.Group()
  {
    bangka.add(new THREE.Mesh(hullGeometry(5.6, 0.85, 0.7, 'canvasWhite', 'woodLight', 'red', { open: true, rise: 1.1 }), ctx.mats.toonPal()))
    const parts: { geo: THREE.BufferGeometry }[] = []
    const lift = 0.47
    const AMA = 1.75
    for (const sd of [-1, 1]) {
      // float: slim, long, pointed, half in the water (centre at the waterline)
      parts.push({ geo: cylGeo(sd * AMA, 0.0 - lift, 0, 0.1, 3.6, 'canvasWhite', Math.PI / 2) })
      parts.push({ geo: new THREE.ConeGeometry(0.1, 0.4, 5).toNonIndexed().rotateX(Math.PI / 2).translate(sd * AMA, 0 - lift, 1.95) })
      parts.push({ geo: new THREE.ConeGeometry(0.1, 0.4, 5).toNonIndexed().rotateX(-Math.PI / 2).translate(sd * AMA, 0 - lift, -1.95) })
      // two curved crossbeams (akas): rim -> up -> down to the float
      for (const zz of [-1.15, 1.15]) {
        const pts: V3[] = [[sd * 0.42, 0.04, zz], [sd * 0.85, 0.2, zz], [sd * 1.3, 0.2 - lift + 0.38, zz], [sd * AMA, 0.05 - lift, zz]]
        for (let i = 0; i < 3; i++) parts.push({ geo: rod(pts[i], pts[i + 1], 0.04, 'woodLight') })
      }
    }
    // thwart seats and a blue tarp over the stern
    const s = new Soup()
    s.quad([-0.34, -0.3, 0.85], [0.34, -0.3, 0.85], [0.34, -0.3, 0.55], [-0.34, -0.3, 0.55], 'woodLight')
    s.quad([-0.34, -0.3, -1.15], [0.34, -0.3, -1.15], [0.34, -0.3, -1.45], [-0.34, -0.3, -1.45], 'woodLight')
    s.quad([-0.4, 0.18, -1.9], [0.4, 0.18, -1.9], [0.4, 0.18, -2.3], [-0.4, 0.18, -2.3], 'sea')
    parts.push({ geo: s.build() })
    mastMesh(ctx, bangka, parts)
    // children before floatBoat are lifted by `lift`, so the float and beam coordinates above already subtract it for the amas only
    addPerson(bangka, ctx, 0, -0.28, 0.7, 3.1, 'sit', 'red', 'skinC', 'fisher')
    addPerson(bangka, ctx, 0, -0.28, -1.3, 0.2, 'sit', 'mustard', 'skinB', 'fisher')
    floatBoat(bangka, ctx, lift, 5.6, 0.85)
    bakeStatic(bangka)
  }
  bangka.position.set(8, 0, 44)
  bangka.rotation.y = 0.6
  bangka.name = 'boat:bangka'
  bob(bangka, 1.7)

  // kayaks
  const kayaks: THREE.Group[] = []
  for (const [shell, shirt] of [['teal', 'mustard'], ['mustard', 'red']] as const) {
    const k = new THREE.Group()
    k.add(new THREE.Mesh(hullGeometry(3.4, 0.6, 0.34, shell, 'canvasWhite', null, { rise: 0.9 }), ctx.mats.toonPal()))
    mastMesh(ctx, k, [{ geo: cylGeo(0, 0.5, 0.15, 0.015, 2.1, 'woodLight', 0, Math.PI / 2, 4) }])
    addPerson(k, ctx, 0, -0.3, -0.1, 0, 'sit', shirt, shell === 'teal' ? 'skinA' : 'skinC', 'kayaker')
    floatBoat(k, ctx, 0.23, 3.4, 0.6)
    bakeStatic(k)
    k.name = 'boat:kayak'
    kayaks.push(k)
    bob(k, kayaks.length * 1.1)
  }

  // buoys: 2 red cans, 2 green cones, 1 mustard mooring buoy, one merged mesh bobbing together
  const buoys = new THREE.Group()
  {
    const parts: { geo: THREE.BufferGeometry }[] = []
    for (const b of plan.buoys) {
      const key: ColorKey = b.kind === 'can' ? 'red' : b.kind === 'cone' ? 'boatGreen' : 'mustard'
      if (b.kind === 'cone') {
        const c = new THREE.ConeGeometry(0.4, 0.9, 8).toNonIndexed().translate(b.x, 0.65, b.z)
        c.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(c.getAttribute('position').count).fill(P(key)), 1))
        c.computeVertexNormals()
        parts.push({ geo: c })
      } else {
        const r = b.kind === 'can' ? 0.36 : 0.5
        parts.push({ geo: cylGeo(b.x, 0.3, b.z, r, b.kind === 'can' ? 0.9 : 0.7, key, 0, 0, 8) })
        parts.push({ geo: cylGeo(b.x, 0.8, b.z, r * 0.85, 0.12, 'canvasWhite', 0, 0, 8) })
      }
      parts.push({ geo: cylGeo(b.x, -0.02, b.z, 0.5, 0.1, 'canvasWhite', 0, 0, 8) })
    }
    mastMesh(ctx, buoys, parts)
    buoys.children[0].frustumCulled = false
    root.add(buoys)
  }

  // Lanes: the sailboat circles in the south-east corner, the kayak pair shares one loop off the west beach (opposite
  // sides, so always 4 m or more hull to hull), the bangka stays at anchor. None crosses the ferry route or the swim lane.
  const loopSail = { cx: 51, cz: 49, rx: 4, rz: 6 }
  const loopKayak = { cx: -52, cz: 3, rx: 4.2, rz: 9 }
  const update: Tick = (t) => {
    buoys.position.y = 0.07 * Math.sin((t / 3.4) * 6.283)
    for (const b of bobbers) {
      b.g.position.y = 0.03 * Math.sin((t / 3) * 6.283 + b.ph)
      b.g.rotation.z = 0.035 * b.roll * Math.sin((t / 4.2) * 6.283 + b.ph)
    }
    {
      const a = (t / 80) * 6.283
      sail.position.x = loopSail.cx + Math.cos(a) * loopSail.rx
      sail.position.z = loopSail.cz + Math.sin(a) * loopSail.rz
      sail.rotation.y = Math.atan2(-Math.sin(a) * loopSail.rx, Math.cos(a) * loopSail.rz)
    }
    kayaks.forEach((k, i) => {
      const a = (t / 60) * 6.283 + i * Math.PI
      k.position.x = loopKayak.cx + Math.cos(a) * loopKayak.rx
      k.position.z = loopKayak.cz + Math.sin(a) * loopKayak.rz
      k.rotation.y = Math.atan2(-Math.sin(a) * loopKayak.rx, Math.cos(a) * loopKayak.rz)
    })
  }
  update(0, 0)
  return { root, update, count: { sailboat: 1, bangka: 1, bangkaFishers: 2, kayaks: kayaks.length } }
}

export { SITES, FERRY_ROUTE, SEA_STACKS, hash2 }
