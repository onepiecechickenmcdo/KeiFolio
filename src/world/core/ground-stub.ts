import type { Ground } from './types.ts'

/** Coast centre C. */
export const COAST_CENTER = { x: -3, z: -3 }
/** Cove direction (degrees, theta = atan2(dz, dx) from C), toward the pier. */
export const COVE_THETA_DEG = 108

const COVE_THETA = (COVE_THETA_DEG * Math.PI) / 180

function fbm(theta: number): number {
  return 0.5 * Math.sin(7 * theta + 1.3) + 0.25 * Math.sin(13 * theta + 0.4) + 0.125 * Math.sin(23 * theta + 2.2)
}

function wrapPi(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

/** Coast radius from C at angle theta (radians). The cove pulls the shore in to about 23 m. */
export function coastRadius(theta: number): number {
  const dc = wrapPi(theta - COVE_THETA)
  return (
    38 *
    (1 +
      0.14 * Math.sin(2 * theta + 0.7) +
      0.08 * Math.sin(3 * theta + 2) +
      0.04 * Math.sin(5 * theta + 1) +
      fbm(theta) * 0.03 -
      0.3 * Math.exp(-(dc * dc) / 0.05))
  )
}

/** Signed distance inland from the stub coastline (+ land, - sea), radial approximation. */
export function stubShoreDistance(x: number, z: number): number {
  const dx = x - COAST_CENTER.x
  const dz = z - COAST_CENTER.z
  return coastRadius(Math.atan2(dz, dx)) - Math.hypot(dx, dz)
}

/** Ground used until the real terrain lands: real coastline, gentle beach, flat inland, no mountain. */
export function createStubGround(): Ground {
  return {
    size: 120,
    shoreDistance: stubShoreDistance,
    heightAt(x, z) {
      const d = stubShoreDistance(x, z)
      if (d < 0) return -0.4 + 0.18 * d
      if (d < 9) return 0.07 * d
      return 0.63 + 0.05 * (d - 9)
    },
  }
}

/** Flat ground for ?solo (land everywhere). */
export function createFlatGround(): Ground {
  return { size: 120, heightAt: () => 0, shoreDistance: () => 20 }
}
