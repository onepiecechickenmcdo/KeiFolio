// Pure helpers shared by the terrain files (no three import).

export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 2147483647)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h = h ^ (h >>> 16)
  return (h >>> 0) / 4294967296
}

export function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

/** Value noise in [0, 1]. */
export function vnoise(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const a = hash2(ix, iy, seed)
  const b = hash2(ix + 1, iy, seed)
  const c = hash2(ix, iy + 1, seed)
  const d = hash2(ix + 1, iy + 1, seed)
  return mix(mix(a, b, sx), mix(c, d, sx), sy)
}

/** Fractal noise, roughly in [-0.5, 0.5]. */
export function fbm2(x: number, y: number, seed = 0, oct = 3): number {
  let s = 0
  let a = 0.5
  let f = 1
  for (let i = 0; i < oct; i++) {
    s += a * (vnoise(x * f, y * f, seed + i * 17) - 0.5)
    a *= 0.5
    f *= 2.03
  }
  return s * 1.6
}

/** Ridged noise in [0, 1]. */
export function ridged(x: number, y: number, seed = 0): number {
  const n = Math.abs(vnoise(x, y, seed) * 2 - 1) * 0.65 + Math.abs(vnoise(x * 2.1, y * 2.1, seed + 3) * 2 - 1) * 0.35
  return 1 - n
}

/** Distance from p to segment ab, plus the parameter along it (0..1). */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): { d: number; u: number } {
  const dx = bx - ax
  const dz = bz - az
  const l2 = dx * dx + dz * dz
  const u = l2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / l2))
  return { d: Math.hypot(px - (ax + dx * u), pz - (az + dz * u)), u }
}

export interface PolyHit {
  d: number
  /** arc length from the start of the polyline */
  s: number
  /** segment index */
  i: number
}

/** Nearest point on a polyline. */
export function polyDist(px: number, pz: number, line: readonly (readonly number[])[]): PolyHit {
  let bd = Infinity
  let bs = 0
  let bi = 0
  let acc = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const ax = line[i][0]
    const az = line[i][1]
    const dx = line[i + 1][0] - ax
    const dz = line[i + 1][1] - az
    const l2 = dx * dx + dz * dz
    const len = Math.sqrt(l2)
    let u = l2 === 0 ? 0 : ((px - ax) * dx + (pz - az) * dz) / l2
    u = u < 0 ? 0 : u > 1 ? 1 : u
    const ex = px - (ax + dx * u)
    const ez = pz - (az + dz * u)
    const d2 = ex * ex + ez * ez
    if (d2 < bd) {
      bd = d2
      bs = acc + u * len
      bi = i
    }
    acc += len
  }
  return { d: Math.sqrt(bd), s: bs, i: bi }
}

export function polyLength(line: readonly (readonly number[])[]): number {
  let l = 0
  for (let i = 0; i + 1 < line.length; i++) l += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1])
  return l
}

/** Point and unit direction at arc length s along a polyline. */
export function polyAt(line: readonly (readonly number[])[], s: number): { x: number; z: number; dx: number; dz: number } {
  let acc = 0
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, az] = line[i]
    const [bx, bz] = line[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    if (s <= acc + len || i + 2 === line.length) {
      const u = len === 0 ? 0 : Math.min(1, Math.max(0, (s - acc) / len))
      return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, dx: (bx - ax) / (len || 1), dz: (bz - az) / (len || 1) }
    }
    acc += len
  }
  const [x, z] = line[line.length - 1]
  return { x, z, dx: 1, dz: 0 }
}
