// Pure orthographic camera maths. A View is a camera described by its angles, the world point it looks at,
// a scale (CSS px per metre) and the screen position (CSS px) where that point lands.
export type V3 = readonly [number, number, number]
export interface View {
  az: number // radians, camera sits at (+sin az, +, +cos az) from the target
  el: number
  target: V3
  scale: number
  cx: number
  cy: number
}
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const DEG = Math.PI / 180

export function basis(az: number, el: number): { right: V3; up: V3; dir: V3 } {
  const sa = Math.sin(az)
  const ca = Math.cos(az)
  const se = Math.sin(el)
  const ce = Math.cos(el)
  return { right: [ca, 0, -sa], up: [-sa * se, ce, -ca * se], dir: [sa * ce, se, ca * ce] }
}

/** Screen position (CSS px) of a world point. */
export function project(v: View, p: V3): [number, number] {
  const b = basis(v.az, v.el)
  const dx = p[0] - v.target[0]
  const dy = p[1] - v.target[1]
  const dz = p[2] - v.target[2]
  const u = dx * b.right[0] + dy * b.right[1] + dz * b.right[2]
  const w = dx * b.up[0] + dy * b.up[1] + dz * b.up[2]
  return [v.cx + v.scale * u, v.cy - v.scale * w]
}

export function lerpView(a: View, b: View, f: number): View {
  const l = (x: number, y: number) => x + (y - x) * f
  return {
    az: l(a.az, b.az),
    el: l(a.el, b.el),
    target: [l(a.target[0], b.target[0]), l(a.target[1], b.target[1]), l(a.target[2], b.target[2])],
    scale: l(a.scale, b.scale),
    cx: l(a.cx, b.cx),
    cy: l(a.cy, b.cy),
  }
}

export function boxCorners(min: V3, max: V3): V3[] {
  const out: V3[] = []
  for (const x of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const z of [min[2], max[2]]) out.push([x, y, z])
  return out
}

/** Extents (metres) of points in the view's (right, up) plane, relative to the target. */
export function extents(az: number, el: number, target: V3, pts: V3[]): { u0: number; u1: number; v0: number; v1: number } {
  const b = basis(az, el)
  let u0 = Infinity
  let u1 = -Infinity
  let v0 = Infinity
  let v1 = -Infinity
  for (const p of pts) {
    const d: V3 = [p[0] - target[0], p[1] - target[1], p[2] - target[2]]
    const u = d[0] * b.right[0] + d[1] * b.right[1] + d[2] * b.right[2]
    const v = d[0] * b.up[0] + d[1] * b.up[1] + d[2] * b.up[2]
    u0 = Math.min(u0, u)
    u1 = Math.max(u1, u)
    v0 = Math.min(v0, v)
    v1 = Math.max(v1, v)
  }
  return { u0, u1, v0, v1 }
}

/** Fits points into a pixel box (contain), centring them in it. heightCap is a max projected height in px. */
export function fitBox(az: number, el: number, target: V3, pts: V3[], box: Rect, heightCap = Infinity): View {
  const e = extents(az, el, target, pts)
  const wm = Math.max(e.u1 - e.u0, 1e-3)
  const hm = Math.max(e.v1 - e.v0, 1e-3)
  const scale = Math.min(box.w / wm, box.h / hm, heightCap / hm)
  return {
    az,
    el,
    target,
    scale,
    cx: box.x + box.w / 2 - (scale * (e.u0 + e.u1)) / 2,
    cy: box.y + box.h / 2 + (scale * (e.v0 + e.v1)) / 2,
  }
}

function inRect(p: [number, number], r: Rect): boolean {
  return p[0] >= r.x && p[0] <= r.x + r.w && p[1] >= r.y && p[1] <= r.y + r.h
}

function inConvex(p: [number, number], poly: [number, number][]): boolean {
  let sign = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
    if (c !== 0) {
      if (sign === 0) sign = Math.sign(c)
      else if (Math.sign(c) !== sign) return false
    }
  }
  return true
}

function segHit(a: [number, number], b: [number, number], c: [number, number], d: [number, number]): boolean {
  const o = (p: [number, number], q: [number, number], r: [number, number]) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}

/** True when a convex polygon (px) and a rectangle share any area. */
export function polyOverlapsRect(poly: [number, number][], r: Rect): boolean {
  if (poly.some((p) => inRect(p, r))) return true
  const rc: [number, number][] = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]
  if (rc.some((p) => inConvex(p, poly))) return true
  for (let i = 0; i < poly.length; i++) for (let j = 0; j < 4; j++) if (segHit(poly[i], poly[(i + 1) % poly.length], rc[j], rc[(j + 1) % 4])) return true
  return false
}

export interface SlabSpec {
  half: number // slab half side, m
  depth: number // total depth under the sea, m
}

/**
 * World framing: the largest scale at which the 8 slab corners stay inside the viewport margins and the slab top
 * stays clear of `avoid` (the left panel on desk). The slab is centred in x on `cx`, and in y between top and bottom.
 */
export function fitWorld(w: number, h: number, az: number, el: number, slab: SlabSpec, o: { margin: number; top: number; cx: number; avoid?: Rect; bottom?: number; xPts?: V3[] }): View {
  const target: V3 = [0, -slab.depth / 2, 0]
  const all = boxCorners([-slab.half, -slab.depth, -slab.half], [slab.half, 0, slab.half])
  const topFace: V3[] = [[-slab.half, 0, -slab.half], [slab.half, 0, -slab.half], [slab.half, 0, slab.half], [-slab.half, 0, slab.half]]
  const e = extents(az, el, target, all)
  const bot = h - (o.bottom ?? o.margin)
  const xPts = o.xPts ?? all
  const yMid = (o.top + bot) / 2
  // t = 0 centres the slab vertically, t = 1 pushes it down until its lowest corner touches the bottom margin
  const make = (s: number, t: number): View => {
    const cyCentre = yMid + (s * (e.v0 + e.v1)) / 2
    const cyBottom = bot + s * e.v0
    return { az, el, target, scale: s, cx: o.cx, cy: cyCentre + (cyBottom - cyCentre) * t }
  }
  const ok = (s: number, t: number): boolean => {
    const v = make(s, t)
    for (const p of all) {
      const y = project(v, p)[1]
      if (y < o.top - 1e-6 || y > bot + 1e-6) return false
    }
    for (const p of xPts) {
      const x = project(v, p)[0]
      if (x < o.margin - 1e-6 || x > w - o.margin + 1e-6) return false
    }
    if (o.avoid) {
      const poly = topFace.map((p) => project(v, p))
      if (polyOverlapsRect(poly, o.avoid)) return false
    }
    return true
  }
  let lo = 0.5
  let hi = 60
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2
    if (ok(mid, 1)) lo = mid
    else hi = mid
  }
  // the smallest downward push that still clears everything
  let a = 0
  let b = 1
  for (let i = 0; i < 30; i++) {
    const mid = (a + b) / 2
    if (ok(lo, mid)) b = mid
    else a = mid
  }
  return make(lo, b)
}

/** Orthographic frustum (view-space metres) for a View on a W x H canvas. */
export function frustum(v: View, w: number, h: number): { left: number; right: number; top: number; bottom: number } {
  return { left: -v.cx / v.scale, right: (w - v.cx) / v.scale, top: v.cy / v.scale, bottom: -(h - v.cy) / v.scale }
}

/** Slab top polygon in px for the given view (used by the overlap assertion). */
export function slabTopPx(v: View, half: number): [number, number][] {
  return ([[-half, 0, -half], [half, 0, -half], [half, 0, half], [-half, 0, half]] as V3[]).map((p) => project(v, p))
}

/** Local (site-space) point to world: three's rotation.y = yaw about the site root at (x, y0, z). */
export function siteToWorld(site: { x: number; z: number; yaw: number }, y0: number, p: V3): V3 {
  const c = Math.cos(site.yaw)
  const s = Math.sin(site.yaw)
  return [site.x + p[0] * c + p[2] * s, y0 + p[1], site.z - p[0] * s + p[2] * c]
}

/** A world point in the frame of a root at rest at (site.x, y0, site.z) turned by site.yaw: the inverse of siteToWorld. */
export function restLocal(site: { x: number; z: number; yaw: number }, y0: number, p: V3): V3 {
  const c = Math.cos(site.yaw)
  const s = Math.sin(site.yaw)
  const dx = p[0] - site.x
  const dz = p[2] - site.z
  return [dx * c - dz * s, p[1] - y0, dx * s + dz * c]
}

/** True when terrain stands between the camera and the point: marches from the point toward the camera (m steps). */
export function terrainOccludes(heightAt: (x: number, z: number) => number, a: V3, az: number, el: number): boolean {
  const d = basis(az, el).dir
  for (let t = 2; t < 220; t += 2) {
    const y = a[1] + d[1] * t
    if (y > 40) return false
    if (heightAt(a[0] + d[0] * t, a[2] + d[2] * t) > y) return true
  }
  return false
}
