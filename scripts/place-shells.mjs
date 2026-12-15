// Places the 14 shells on the stub coastline (PLAN section 2 item 13) and prints the literals for core/sites.ts.
// Run: node scripts/place-shells.mjs
import { COAST_CENTER, coastRadius, stubShoreDistance } from '../src/world/core/ground-stub.ts'
import { SITES } from '../src/world/core/sites.ts'

const IDS = ['python', 'typescript', 'dotnet', 'dart', 'flutter', 'fastapi', 'react', 'nextjs', 'threejs', 'postgresql', 'pytest', 'git', 'githubactions', 'blender']
const MIN_APART = 6.5
const ZONE_GAP = 3.5
const D_MIN = 1.8
const D_MAX = 3.5
const rad = (d) => (d * Math.PI) / 180

// Seeded jitter (mulberry32).
let s = 20260101
const rnd = () => {
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

function at(thetaDeg, d) {
  const th = rad(thetaDeg)
  const r = coastRadius(th) - d
  return [Math.round((COAST_CENTER.x + r * Math.cos(th)) * 100) / 100, Math.round((COAST_CENTER.z + r * Math.sin(th)) * 100) / 100]
}

function valid(p, placed) {
  const d = stubShoreDistance(p[0], p[1])
  if (d < D_MIN || d > D_MAX) return false
  if (Math.abs(p[0]) > 56 || Math.abs(p[1]) > 56) return false
  for (const z of Object.values(SITES)) if (Math.hypot(p[0] - z.x, p[1] - z.z) < z.footprint + ZONE_GAP) return false
  for (const q of placed) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < MIN_APART) return false
  return true
}

// Allowed coast angles: [-150, 170] minus the cove sector 108 +/- 18.
const allowed = (t) => t >= -150 && t <= 170 && !(t > 90 && t < 126)
const span = 320 - 36
const out = []
for (let i = 0; i < 14; i++) {
  // Even spacing along the allowed arc, with jitter; then nudge to the nearest valid angle.
  let u = ((i + 0.5) / 14) * span + (rnd() - 0.5) * 6
  let t = -150 + u
  if (t > 90) t += 36
  let found = null
  for (let k = 0; k < 400 && !found; k++) {
    for (const sign of [1, -1]) {
      const tt = t + sign * k * 0.5
      if (!allowed(tt)) continue
      const d = 2.2 + rnd() * 0.8
      const p = at(tt, d)
      if (valid(p, out.map((o) => o.p))) {
        found = { theta: tt, p }
        break
      }
    }
  }
  if (!found) throw new Error('no valid spot for shell ' + i)
  out.push(found)
}
out.sort((a, b) => a.theta - b.theta)
console.log('export const SHELLS: readonly { id: ShellId; x: number; z: number }[] = [')
out.forEach((o, i) => console.log(`  { id: '${IDS[i]}', x: ${o.p[0]}, z: ${o.p[1]} },`))
console.log(']')
