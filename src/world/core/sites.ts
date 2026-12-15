import type { ShellId, Site, StructureId } from './types.ts'
import { COAST_CENTER, COVE_THETA_DEG } from './ground-stub.ts'

export type Vec2 = readonly [number, number]

/** Yaw that turns local +z toward (tx, tz). */
export function yawToward(x: number, z: number, tx: number, tz: number): number {
  return Math.atan2(tx - x, tz - z)
}

function site(x: number, z: number, tx: number, tz: number, footprint: number): Site {
  return { x, z, yaw: yawToward(x, z, tx, tz), footprint }
}

/** footprint = zone radius r. Spacing rule: centre distance >= rA + rB + 4. */
export const SITES: Record<StructureId, Site> = {
  ferry: site(-9.5, 17, -14, 30, 10),
  lifeguard: site(21, 19, 40, 40, 9),
  stall: site(8, 0, 21, 19, 9),
  weather: site(24, -18, 44, -18, 9),
  firstaid: site(-26, 2, 0, 20, 7),
}

export const SPACING_GAP = 4

/** Owner addition: the figure on the summit clearing (terrain PEAK), facing the default camera at the +x,+z corner. */
export const GIRL_SITE: Site = site(-18.25, -17, -17.25, -16, 3)

/** Owner addition: a message in a bottle on the east beach, clear of zones, props, walkers and the tech-stack logos. */
export const BOTTLE_SITE: Site = site(37, 6.5, 0, 0, 1)

export const SLAB = { size: 120, waterDepth: 5, soilDepth: 4 } as const

export const MOUNTAIN = { x: -20, z: -21, peak: 26, radius: 24 } as const
export const SUMMIT2 = { x: -9, z: -27, peak: 21 } as const

/** Cove: shore pulled in toward the pier. Angles are degrees from COAST_CENTER, theta = atan2(dz, dx). */
export const COVE = { center: COAST_CENTER, thetaDeg: COVE_THETA_DEG, halfWidthDeg: 18 } as const

/** Pier: root on the cove shore, head 14 m out. The ferry berth is computed by the ferry module. */
export const PIER = { root: [-9.5, 17], head: [-14, 30] } as const

/** Worn paths (2.2 m wide): main, branch to the first-aid hut, switchbacks to the lookout. */
export const PATH: readonly (readonly Vec2[])[] = [
  [[-9.5, 17], [-4, 12], [4, 6], [8, 0], [17, -8], [21, -14]],
  [[-4, 12], [-16, 6], [-26, 2]],
  [[-4, 12], [-2, 0], [-3, -9], [-7, -14], [-12, -17]],
]

/** Spring, waterfall top, pool, then west to the shore. */
export const STREAM: readonly Vec2[] = [[-11, -15], [-9, -11], [-8, -8], [-18, -7], [-28, -6], [-41, -8]]

/** Berth (start and end), out around the channel buoy and back. Stays inside the slab. */
export const FERRY_ROUTE: readonly Vec2[] = [[-15, 34], [-28, 50], [-46, 50], [-40, 38], [-15, 34]]

export const SEA_STACKS: readonly Vec2[] = [[-48, -30], [49, 6], [8, -50], [-50, 22], [36, 44]]

/** 14 literals placed by scripts/place-shells.mjs on the stub coastline, in coast order. */
export const SHELLS: readonly { id: ShellId; x: number; z: number }[] = [
  { id: 'python', x: -37.38, z: -30.52 },
  { id: 'typescript', x: -20.75, z: -36.75 },
  { id: 'dotnet', x: -7.48, z: -35.28 },
  { id: 'dart', x: 2.14, z: -31.33 },
  { id: 'flutter', x: 10.86, z: -28.24 },
  { id: 'fastapi', x: 34.95, z: -11.91 },
  { id: 'react', x: 39.52, z: -6.31 },
  { id: 'nextjs', x: 40.72, z: 0.77 },
  { id: 'threejs', x: 32.93, z: 14.02 },
  { id: 'postgresql', x: 12.85, z: 28.56 },
  { id: 'pytest', x: 6.41, z: 30.03 },
  { id: 'git', x: -0.21, z: 30.75 },
  { id: 'githubactions', x: -27.99, z: 18.95 },
  { id: 'blender', x: -34.68, z: 10.53 },
]
