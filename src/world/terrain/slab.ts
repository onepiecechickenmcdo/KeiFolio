import * as THREE from 'three'
import { SLAB } from '../core/sites.ts'
import { Soup } from './shapes.ts'

/** Soil cut sides: 4 bands of 1 m, alternating soil / soilShade, with thin ink strata lines between them. */
export function soilSides(): { body: THREE.BufferGeometry; lines: THREE.BufferGeometry } {
  const h = SLAB.size / 2
  const body = new Soup()
  const lines = new Soup()
  // a to b runs right to left as seen from outside, like the water sides
  const faces: { a: [number, number]; b: [number, number]; n: [number, number] }[] = [
    { a: [h, h], b: [-h, h], n: [0, 1] },
    { a: [h, -h], b: [h, h], n: [1, 0] },
    { a: [-h, h], b: [-h, -h], n: [-1, 0] },
    { a: [-h, -h], b: [h, -h], n: [0, -1] },
  ]
  const y0 = -SLAB.waterDepth
  for (const f of faces) {
    for (let band = 0; band < SLAB.soilDepth; band++) {
      const ya = y0 - band
      const yb = ya - 1
      const key = band % 2 ? 'soilShade' : 'soil'
      body.quad([f.a[0], ya, f.a[1]], [f.b[0], ya, f.b[1]], [f.b[0], yb, f.b[1]], [f.a[0], yb, f.a[1]], key)
      if (band > 0) {
        const o = 0.012
        const x = (p: [number, number]) => p[0] + f.n[0] * o
        const z = (p: [number, number]) => p[1] + f.n[1] * o
        lines.quad([x(f.a), ya + 0.035, z(f.a)], [x(f.b), ya + 0.035, z(f.b)], [x(f.b), ya - 0.035, z(f.b)], [x(f.a), ya - 0.035, z(f.a)], 'soilShade', -0.1)
      }
    }
  }
  return { body: body.build(), lines: lines.build() }
}
