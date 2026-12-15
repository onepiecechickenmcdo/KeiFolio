import * as THREE from 'three'
import { NO_OUTLINE } from '../core/layers.ts'
import { bakeStatic } from '../core/materials.ts'
import type { ColorKey } from '../core/palette.ts'
import { createPerson } from '../core/people.ts'
import type { PersonOpts } from '../core/people.ts'
import type { Site, StructureHandle, StructureId, WorldCtx } from '../core/types.ts'
import { LiveMesh } from './live.ts'
import type { LiveItem } from './live.ts'

export type V3 = [number, number, number]
export type V2 = [number, number]
export interface Opt {
  thin?: boolean
  rot?: V3
  scale?: V3
}

export interface Placed {
  name: string
  kind: 'part' | 'prop'
  x: number
  y: number
  z: number
  free: boolean
  /** half the larger plan extent, and the height span, of everything under it (for placement checks) */
  cx: number
  cz: number
  r: number
  y0: number
  y1: number
}

/** Ground height at a structure-local point, relative to the structure's own ground contact. */
export function groundAt(ctx: WorldCtx, site: Site, lx: number, lz: number): number {
  const c = Math.cos(site.yaw)
  const s = Math.sin(site.yaw)
  return ctx.ground.heightAt(site.x + lx * c + lz * s, site.z - lx * s + lz * c) - ctx.ground.heightAt(site.x, site.z)
}

/** Shore distance at a structure-local point. */
export function shoreAt(ctx: WorldCtx, site: Site, lx: number, lz: number): number {
  const c = Math.cos(site.yaw)
  const s = Math.sin(site.yaw)
  return ctx.ground.shoreDistance(site.x + lx * c + lz * s, site.z - lx * s + lz * c)
}

/** World point to structure-local (x, z). */
export function toLocal(site: Site, wx: number, wz: number): V2 {
  const dx = wx - site.x
  const dz = wz - site.z
  const c = Math.cos(site.yaw)
  const s = Math.sin(site.yaw)
  return [dx * c - dz * s, dx * s + dz * c]
}

export const smooth = (v: number): number => v * v * (3 - 2 * v)
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** Eased 0..1 state that plays over 600 ms; `instant` jumps. */
export class Change {
  v = 0
  to = 0
  set(on: boolean, instant = false): void {
    this.to = on ? 1 : 0
    if (instant) this.v = this.to
  }
  /** returns the eased value */
  step(dt: number): number {
    const d = dt / 0.6
    this.v += Math.max(-d, Math.min(d, this.to - this.v))
    return smooth(this.v)
  }
  get e(): number {
    return smooth(this.v)
  }
}

interface Frame {
  obj: THREE.Object3D
  locked: boolean
}

export class Kit {
  readonly ctx: WorldCtx
  readonly root = new THREE.Group()
  readonly names = { parts: new Set<string>(), props: new Set<string>() }
  kind: 'part' | 'prop' = 'part'
  /** props made while this is true are exempt from the zone test (pier deck, ferry over water) */
  free = false
  people = 0
  private stack: Frame[] = [{ obj: this.root, locked: false }]
  private lock = 0
  private named: THREE.Object3D[] = []
  private dyns: THREE.Group[] = []

  constructor(ctx: WorldCtx) {
    this.ctx = ctx
  }

  get cur(): THREE.Object3D {
    return this.stack[this.stack.length - 1].obj
  }

  as(kind: 'part' | 'prop'): this {
    this.kind = kind
    return this
  }

  private tag(o: THREE.Object3D, name: string): void {
    if (!name || this.lock > 0) return
    o.userData[this.kind] = name
    if (this.free) o.userData.free = true
    ;(this.kind === 'part' ? this.names.parts : this.names.props).add(name)
    this.named.push(o)
  }

  /** Adds a mesh with a toon material. */
  mesh(geo: THREE.BufferGeometry, key: ColorKey, name: string, x: number, y: number, z: number, o: Opt = {}): THREE.Mesh {
    const m = new THREE.Mesh(geo, this.ctx.mats.toon(key))
    m.position.set(x, y, z)
    if (o.rot) {
      m.rotation.order = 'YXZ'
      m.rotation.set(o.rot[0], o.rot[1], o.rot[2])
    }
    if (o.scale) m.scale.set(o.scale[0], o.scale[1], o.scale[2])
    if (o.thin) m.layers.set(NO_OUTLINE)
    this.tag(m, name)
    this.cur.add(m)
    return m
  }

  /** Box sitting on y, centred on x and z. */
  box(name: string, key: ColorKey, w: number, h: number, d: number, x: number, y: number, z: number, o: Opt = {}): THREE.Mesh {
    return this.mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), key, name, x, y, z, o)
  }

  /** Cylinder (or frustum) sitting on y. */
  cyl(name: string, key: ColorKey, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 8, o: Opt = {}): THREE.Mesh {
    return this.mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(0, h / 2, 0), key, name, x, y, z, o)
  }

  cone(name: string, key: ColorKey, r: number, h: number, x: number, y: number, z: number, seg = 8, o: Opt = {}): THREE.Mesh {
    return this.mesh(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), key, name, x, y, z, o)
  }

  /** Faceted ball centred on (x, y, z). */
  ball(name: string, key: ColorKey, r: number, x: number, y: number, z: number, detail = 1, o: Opt = {}): THREE.Mesh {
    return this.mesh(new THREE.IcosahedronGeometry(r, detail), key, name, x, y, z, o)
  }

  /** Square pyramid sitting on y. */
  pyramid(name: string, key: ColorKey, w: number, d: number, h: number, x: number, y: number, z: number, o: Opt = {}): THREE.Mesh {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0)
    g.scale(w, 1, d)
    return this.mesh(g, key, name, x, y, z, o)
  }

  /** Square-section bar from a to b. Under 0.15 thick it goes on the no-outline layer. */
  beam(name: string, key: ColorKey, a: V3, b: V3, w: number, o: Opt = {}): THREE.Mesh {
    const A = new THREE.Vector3(...a)
    const B = new THREE.Vector3(...b)
    const len = A.distanceTo(B)
    const m = this.mesh(new THREE.BoxGeometry(w, len, w).translate(0, len / 2, 0), key, name, a[0], a[1], a[2], { ...o, thin: o.thin ?? w < 0.15 })
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize())
    return m
  }

  /** Round tube through points (ropes, cables). Thin by default. */
  tube(name: string, key: ColorKey, pts: V3[], r: number, o: Opt = {}): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
    const g = new THREE.TubeGeometry(curve, Math.max(6, pts.length * 4), r, 4, false)
    return this.mesh(g, key, name, 0, 0, 0, { ...o, thin: o.thin ?? true })
  }

  /** Rope sagging between two points. */
  rope(name: string, key: ColorKey, a: V3, b: V3, sag: number, r = 0.03): THREE.Mesh {
    const pts: V3[] = []
    for (let i = 0; i <= 6; i++) {
      const u = i / 6
      pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)])
    }
    return this.tube(name, key, pts, r)
  }

  /** Arc of a torus lying in the local xy plane. */
  ring(name: string, key: ColorKey, R: number, r: number, x: number, y: number, z: number, arc0 = 0, arc = Math.PI * 2, o: Opt = {}): THREE.Mesh {
    const g = new THREE.TorusGeometry(R, r, 5, 12, arc)
    if (arc0) g.rotateZ(arc0)
    return this.mesh(g, key, name, x, y, z, o)
  }

  /** Plan polygon (x, z points) extruded up by h, sitting on y. */
  plan(name: string, key: ColorKey, pts: V2[], h: number, x: number, y: number, z: number, o: Opt = {}): THREE.Mesh {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])))
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, h, 0)
    return this.mesh(g, key, name, x, y, z, o)
  }

  /** Profile polygon (x, y points) extruded along z, centred on z. */
  prism(name: string, key: ColorKey, pts: V2[], depth: number, x: number, y: number, z: number, o: Opt = {}): THREE.Mesh {
    const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])))
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
    return this.mesh(g, key, name, x, y, z, o)
  }

  /** Named group (children are not named separately). */
  push(name: string, x = 0, y = 0, z = 0, ry = 0): THREE.Group {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = ry
    this.tag(g, name)
    this.cur.add(g)
    const locked = !!name && this.lock === 0
    if (locked) this.lock++
    this.stack.push({ obj: g, locked })
    return g
  }

  /** Group that moves at runtime. Its static meshes are baked into their own draw calls at `finish`. */
  dyn(name: string, x = 0, y = 0, z = 0, ry = 0): THREE.Group {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = ry
    this.tag(g, name)
    this.cur.add(g)
    this.dyns.push(g)
    this.stack.push({ obj: g, locked: false })
    return g
  }

  end(): void {
    const f = this.stack.pop()
    if (f?.locked) this.lock--
  }

  /** Runs `fn` with `obj` as the current parent (for accessories on a person or a prop). */
  into<T>(obj: THREE.Object3D, fn: () => T): T {
    this.stack.push({ obj, locked: false })
    this.lock++
    try {
      return fn()
    } finally {
      this.lock--
      this.stack.pop()
    }
  }

  person(name: string, opts: PersonOpts, x: number, y: number, z: number, yaw = 0, scale = 1): THREE.Group {
    const p = createPerson(this.ctx.mats, { ...opts, name })
    p.position.set(x, y, z)
    p.rotation.y = yaw
    if (scale !== 1) p.scale.setScalar(scale)
    this.people++
    this.names.props.add(name)
    if (this.free) p.userData.free = true
    this.named.push(p)
    this.cur.add(p)
    return p
  }

  /**
   * Detaches one arm of a person into a moving group pivoting at the shoulder. The arm becomes its own draw call;
   * rotate the returned group (x swings forward, z swings out).
   */
  rigArm(person: THREE.Group, side: 'L' | 'R'): THREE.Group {
    const hip = person.children[0]
    const arm = hip.children[side === 'L' ? 4 : 5]
    const d = new THREE.Group()
    d.position.copy(arm.position)
    arm.position.set(0, 0, 0)
    arm.rotation.set(0, 0, 0)
    hip.remove(arm)
    d.add(arm)
    hip.add(d)
    d.rotation.z = side === 'L' ? -0.1 : 0.1
    d.userData.restZ = d.rotation.z
    this.dyns.push(d)
    return d
  }

  /** One live draw call (cloth, recolourable or movable ranges). */
  live(name: string, items: LiveItem[], x: number, y: number, z: number, thin = false): LiveMesh {
    const lm = new LiveMesh(this.ctx.mats, items, thin)
    lm.mesh.position.set(x, y, z)
    this.tag(lm.mesh, name)
    this.cur.add(lm.mesh)
    return lm
  }

  /** Bakes everything, records the manifest and where every named thing stands. */
  finish(): void {
    const { root } = this
    root.updateMatrixWorld(true)
    const v = new THREE.Vector3()
    const box = new THREE.Box3()
    const placed: Placed[] = this.named.map((o) => {
      o.getWorldPosition(v)
      box.setFromObject(o)
      const part = typeof o.userData.part === 'string'
      const r = box.isEmpty() ? 0 : Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2
      return { name: (part ? o.userData.part : o.userData.prop) as string, kind: part ? 'part' : 'prop', x: v.x, y: v.y, z: v.z, free: !!o.userData.free, cx: (box.max.x + box.min.x) / 2, cz: (box.max.z + box.min.z) / 2, r, y0: box.min.y, y1: box.max.y }
    })
    root.userData.placed = placed
    root.userData.people = this.people
    for (const g of [...this.dyns].reverse()) {
      bakeStatic(g)
      g.userData.dynamic = true
    }
    root.userData.manifest = { parts: [...this.names.parts], props: [...this.names.props] }
    bakeStatic(root)
  }
}

export interface HandleParts {
  id: StructureId
  update: (t: number, dt: number) => void
  setInspected: (on: boolean, instant?: boolean) => void
  inspectView?: { yaw: number; pitch: number }
  /** extra box to include in bounds (docked pose pieces that are not built yet) */
  extra?: THREE.Box3
}

/** Bounds, hitbox and the handle shell shared by every structure. */
export function makeHandle(k: Kit, h: HandleParts): StructureHandle {
  const bounds = new THREE.Box3()
  k.root.updateMatrixWorld(true)
  k.root.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && m.visible) {
      const g = m.geometry
      if (!g.boundingBox) g.computeBoundingBox()
      bounds.union(g.boundingBox!.clone().applyMatrix4(m.matrixWorld))
    }
  })
  if (h.extra) bounds.union(h.extra)
  bounds.expandByScalar(0.05)
  const size = bounds.getSize(new THREE.Vector3())
  const centre = bounds.getCenter(new THREE.Vector3())
  const hitbox = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }))
  hitbox.position.copy(centre)
  hitbox.userData.target = h.id
  k.root.add(hitbox)
  k.root.userData.id = h.id
  return {
    id: h.id,
    root: k.root,
    hitbox,
    height: bounds.max.y,
    bounds,
    inspectView: h.inspectView ?? { yaw: 0.6, pitch: 0.28 },
    update: h.update,
    setInspected: h.setInspected,
    dispose() {
      k.root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const map = (m.material as THREE.MeshBasicMaterial | undefined)?.map
        map?.dispose()
      })
    },
  }
}

/** Counts draw calls and triangles under an object (invisible hitboxes excluded). */
export function measure(root: THREE.Object3D): { calls: number; tris: number } {
  let calls = 0
  let tris = 0
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || !m.visible) return
    const mat = m.material as THREE.Material
    if (!mat.visible) return
    calls++
    const g = m.geometry
    const n = g.index ? g.index.count / 3 : g.getAttribute('position').count / 3
    tris += n * ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1)
  })
  return { calls, tris }
}
