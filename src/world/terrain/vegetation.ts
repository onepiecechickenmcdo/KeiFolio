import * as THREE from 'three'
import { PALETTE_KEYS } from '../core/palette.ts'
import type { ColorKey } from '../core/palette.ts'
import { NO_OUTLINE } from '../core/layers.ts'
import { createPerson } from '../core/people.ts'
import type { Ground, WorldCtx } from '../core/types.ts'
import { bakeStatic } from '../core/materials.ts'
import { hash2 } from './noise.ts'
import type { Item, Plan } from './scatter.ts'
import { boxPart, Parts, rockGeometry } from './rocks.ts'
import { bushGeometry, duneGrassGeometry, ico, palmettoGeometry, palmGeometry, Soup, tuftGeometry } from './shapes.ts'

const P = (k: ColorKey) => PALETTE_KEYS.indexOf(k)
const FLOWER_KEYS: ColorKey[] = ['canvasWhite', 'mustard', 'shellB', 'red']

interface Inst {
  mesh: THREE.InstancedMesh
}

/** Instanced, wind-swaying mesh: yaw + uniform scale per item, `aPhase` makes the sway a travelling front. */
function instanced(ctx: WorldCtx, geo: THREE.BufferGeometry, items: Item[], scaleOf: (i: Item) => number, opts: { shadow: boolean; thin?: boolean; name: string }): Inst {
  const mat = ctx.mats.toonPal({ wind: true })
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length))
  mesh.count = items.length
  const phase = new Float32Array(items.length)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const wx = ctx.wind.dir.x
  const wz = ctx.wind.dir.y
  items.forEach((it, i) => {
    const s = scaleOf(it)
    m.compose(new THREE.Vector3(it.x, it.y, it.z), q.setFromAxisAngle(up, it.yaw), new THREE.Vector3(s, s, s))
    mesh.setMatrixAt(i, m)
    phase[i] = -(it.x * wx + it.z * wz) * 0.32 + hash2(i, 3, 3) * 0.5
  })
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1))
  mesh.instanceMatrix.needsUpdate = true
  mesh.frustumCulled = false
  mesh.name = opts.name
  mesh.castShadow = opts.shadow
  mesh.receiveShadow = false
  mesh.userData.normalMat = ctx.mats.normalTwin(mat)
  if (opts.thin) mesh.layers.set(NO_OUTLINE)
  return { mesh }
}

export function buildWindVegetation(ctx: WorldCtx, plan: Plan): THREE.Group {
  const g = new THREE.Group()
  g.name = 'wind-vegetation'
  const palms0 = plan.palms.filter((p) => p.v === 0)
  const palms1 = plan.palms.filter((p) => p.v === 1)
  // two palm shapes, merged into ONE instanced mesh by using one geometry with both is not possible,
  // so the second shape is only used when the first has none; the variants differ by instance scale and yaw.
  const palms = [...palms0, ...palms1]
  g.add(instanced(ctx, palmGeometry(0), palms, (p) => p.s, { shadow: true, name: 'palms' }).mesh)
  g.add(instanced(ctx, palmettoGeometry(), plan.palmettos, (p) => 0.3 * p.s, { shadow: false, name: 'palmettos' }).mesh)
  g.add(instanced(ctx, bushGeometry(), plan.bushes, (p) => p.s / 6.2, { shadow: true, name: 'bushes' }).mesh)
  g.add(instanced(ctx, tuftGeometry(), plan.tufts, (p) => 0.095 * p.s, { shadow: false, thin: true, name: 'tufts' }).mesh)
  g.add(instanced(ctx, duneGrassGeometry(), plan.dune, (p) => 0.15 * p.s, { shadow: false, thin: true, name: 'dune-grass' }).mesh)
  return g
}

function cone(s: Soup, x: number, y: number, z: number, r: number, h: number, key: ColorKey, keyTop: ColorKey, n = 7): void {
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * 6.283
    const a1 = ((k + 1) / n) * 6.283
    s.tri([x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x, y + h, z], key, (k % 2) * 0.04 - 0.02, key, keyTop)
    s.tri([x, y, z], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], key)
  }
}

function cyl(s: Soup, x: number, y: number, z: number, r: number, h: number, key: ColorKey, n = 6): void {
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * 6.283
    const a1 = ((k + 1) / n) * 6.283
    const p0: [number, number, number] = [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r]
    const p1: [number, number, number] = [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r]
    s.quad(p1, p0, [p0[0], y + h, p0[2]], [p1[0], y + h, p1[2]], key)
  }
}

/** Everything static: trees, flowers, hedges, driftwood, tide pools, beach scenes. Returns parts for one merged mesh. */
export function addStaticLife(parts: Parts, ctx: WorldCtx, ground: Ground, plan: Plan): void {
  const rot = (g: THREE.BufferGeometry, x: number, y: number, z: number, yaw: number) => g.rotateY(yaw).translate(x, y, z)
  // canopy trees (talisay, narra): a straight trunk, a few big limbs and a wide flat-topped crown
  {
    plan.trees.forEach((t, i) => {
      const s = new Soup()
      const k = t.s * (t.v ? 1.15 : 1)
      cyl(s, 0, 0, 0, 0.17 * k, 1.9 * k, 'trunk', 6)
      cyl(s, 0, 0, 0, 0.24 * k, 0.35 * k, 'trunk', 6) // buttress flare
      const lean = t.v ? 0.5 : 0.35
      for (let j = 0; j < 3; j++) {
        const a = (j / 3) * 6.283 + i
        s.quad(
          [Math.cos(a) * 0.09 * k, 1.6 * k, Math.sin(a) * 0.09 * k], [Math.cos(a) * 0.09 * k + 0.02, 1.62 * k, Math.sin(a) * 0.09 * k],
          [Math.cos(a) * lean * k, 2.1 * k, Math.sin(a) * lean * k], [Math.cos(a) * lean * k - 0.02, 2.1 * k, Math.sin(a) * lean * k], 'trunk',
        )
      }
      ico(s, [0, 2.05 * k, 0], 1.45 * k, 'leaf', 0.5)
      ico(s, [0.7 * k, 2.2 * k, 0.3 * k], 1.05 * k, 'leafLight', 0.5)
      ico(s, [-0.6 * k, 2.15 * k, -0.4 * k], 1.0 * k, 'leaf', 0.5)
      ico(s, [0.1 * k, 2.55 * k, -0.1 * k], 0.9 * k, 'leafLight', 0.5)
      const geo = s.build()
      rot(geo, t.x, ground.heightAt(t.x, t.z) - 0.05, t.z, t.yaw + i)
      parts.add(geo)
    })
  }
  // banana clumps: several pseudostems, long drooping leaves, a hanging bunch
  plan.bananas.forEach((b, i) => {
    const s = new Soup()
    const k = b.s
    for (let j = 0; j < 4; j++) {
      const a = (j / 4) * 6.283 + i
      const bx = Math.cos(a) * 0.35 * k
      const bz = Math.sin(a) * 0.35 * k
      const h = (1.2 + 0.5 * hash2(i, j, 31)) * k
      cyl(s, bx, 0, bz, 0.07 * k, h, 'grass', 5)
      for (let l = 0; l < 5; l++) {
        const la = (l / 5) * 6.283 + j
        const dx = Math.cos(la)
        const dz = Math.sin(la)
        const px = -dz * 0.14 * k
        const pz = dx * 0.14 * k
        s.card([bx + px, bx * 0 + h, bz + pz], [bx - px, h, bz - pz], [bx + dx * 1.25 * k, h - 0.35 * k, bz + dz * 1.25 * k], l % 2 ? 'leafLight' : 'leaf', 0.02)
      }
      if (j === 0) ico(s, [bx + 0.1 * k, h - 0.22 * k, bz], 0.1 * k, 'mustard', 1.5)
    }
    const geo = s.build()
    rot(geo, b.x, ground.heightAt(b.x, b.z) - 0.03, b.z, b.yaw)
    parts.add(geo)
  })
  // bamboo stands: a ring of tall slim culms with feathery tops
  plan.bamboo.forEach((b, i) => {
    const s = new Soup()
    const k = b.s
    for (let j = 0; j < 9; j++) {
      const a = (j / 9) * 6.283 + hash2(i, j, 41)
      const rr = (0.15 + 0.5 * hash2(i, j, 42)) * k
      const bx = Math.cos(a) * rr
      const bz = Math.sin(a) * rr
      const h = (2.6 + 1.1 * hash2(i, j, 43)) * k
      const lx = Math.cos(a) * 0.35 * k
      const lz = Math.sin(a) * 0.35 * k
      s.quad([bx - 0.03 * k, 0, bz], [bx + 0.03 * k, 0, bz], [bx + lx + 0.03 * k, h, bz + lz], [bx + lx - 0.03 * k, h, bz + lz], 'leafLight')
      s.quad([bx, 0, bz - 0.03 * k], [bx, 0, bz + 0.03 * k], [bx + lx, h, bz + lz + 0.03 * k], [bx + lx, h, bz + lz - 0.03 * k], 'leafLight')
      ico(s, [bx + lx, h - 0.15 * k, bz + lz], 0.38 * k, j % 2 ? 'leaf' : 'leafLight', 0.5)
    }
    const geo = s.build()
    rot(geo, b.x, ground.heightAt(b.x, b.z) - 0.03, b.z, b.yaw)
    parts.add(geo)
  })
  // flowers: stem + head
  {
    const s = new Soup()
    plan.flowers.forEach((f) => {
      const y = ground.heightAt(f.x, f.z)
      const h = 0.24 * f.s
      cyl(s, f.x, y, f.z, 0.012, h, 'leaf', 3)
      ico(s, [f.x, y + h + 0.02, f.z], 0.075 * f.s, FLOWER_KEYS[f.v % 4], 0.7)
    })
    parts.add(s.build())
  }
  // hedges: blocks with a lighter top
  plan.hedges.forEach((hd) => {
    const n = Math.max(3, Math.round(hd.len / 0.9))
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5
      const x = hd.x + Math.sin(hd.yaw) * u * hd.len
      const z = hd.z + Math.cos(hd.yaw) * u * hd.len
      const y = ground.heightAt(x, z)
      const hh = 0.8 + 0.08 * hash2(i, Math.round(hd.x), 9)
      boxPart(parts, 'bush', 0.85, hh, 0.85, x, y + hh / 2 - 0.05, z, hd.yaw)
      boxPart(parts, 'leafLight', 0.72, 0.14, 0.72, x, y + hh - 0.02, z, hd.yaw + 0.2)
    }
  })
  // driftwood
  plan.driftwood.forEach((d, i) => {
    const r = 0.1 + 0.04 * hash2(i, 1, 21)
    const g = new THREE.CylinderGeometry(r, r * 0.8, d.len, 6, 1).toNonIndexed().rotateZ(Math.PI / 2)
    const pos = g.getAttribute('position')
    const pal = new Float32Array(pos.count)
    for (let t = 0; t < pos.count; t += 3) {
      const cap = Math.abs(pos.getX(t) - pos.getX(t + 1)) < 1e-4 && Math.abs(Math.abs(pos.getX(t)) - d.len / 2) < 1e-3
      for (let k = 0; k < 3; k++) pal[t + k] = P(cap ? 'woodLight' : 'trunk')
    }
    g.setAttribute('aPal', new THREE.BufferAttribute(pal, 1))
    g.computeVertexNormals()
    rot(g, d.x, d.y + r * 0.7, d.z, d.yaw)
    parts.add(g)
    boxPart(parts, 'trunk', 0.5, 0.09, 0.09, d.x + Math.cos(d.yaw) * 0.2, d.y + r + 0.12, d.z - Math.sin(d.yaw) * 0.2, d.yaw + 0.5, 0.5)
  })
  // tide pools: a rock shelf, an irregular pool of shallow water, a ring of rim rocks, starfish and anemones
  plan.pools.forEach((tp, pi) => {
    parts.add(rockGeometry({ x: tp.x, y: tp.y - 0.34, z: tp.z, rx: tp.r * 2.0, ry: 0.22, rz: tp.r * 1.7, yaw: pi, detail: 1, seed: 3300 + pi, sink: 0.3, jitter: 0.08, key: 'rock' }))
    const disc = new THREE.CylinderGeometry(tp.r, tp.r, 0.06, 9).toNonIndexed()
    const dp = disc.getAttribute('position')
    for (let i = 0; i < dp.count; i++) {
      const th = Math.atan2(dp.getZ(i), dp.getX(i))
      const f = 1 + 0.3 * Math.sin(3 * th + pi) + 0.15 * Math.sin(5 * th + 2 * pi)
      dp.setX(i, dp.getX(i) * f)
      dp.setZ(i, dp.getZ(i) * f)
    }
    disc.translate(tp.x, tp.y - 0.03, tp.z)
    disc.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(dp.count).fill(P('seaShallow')), 1))
    disc.computeVertexNormals()
    parts.add(disc)
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * 6.283 + hash2(pi, k, 5) * 0.4
      const rr = tp.r * (1.15 + 0.3 * Math.sin(3 * a + pi))
      parts.add(rockGeometry({ x: tp.x + Math.cos(a) * rr, y: tp.y - 0.12, z: tp.z + Math.sin(a) * rr, rx: 0.2 + 0.12 * hash2(pi, k, 6), ry: 0.16 + 0.08 * hash2(pi, k, 8), rz: 0.2 + 0.1 * hash2(pi, k, 9), yaw: a, detail: 0, seed: 3000 + pi * 20 + k, sink: 0.2 }))
    }
    tp.dots.forEach((dt, k) => {
      const s = new Soup()
      if (dt.kind === 'star') {
        const R = 0.125
        for (let a = 0; a < 5; a++) {
          const a0 = (a / 5) * 6.283 + k
          const am = a0 + 0.628
          const a1 = a0 + 1.257
          s.tri([dt.x, tp.y + 0.03, dt.z], [dt.x + Math.cos(am) * R * 0.38, tp.y + 0.03, dt.z + Math.sin(am) * R * 0.38], [dt.x + Math.cos(a0) * R, tp.y + 0.03, dt.z + Math.sin(a0) * R], 'starfish')
          s.tri([dt.x, tp.y + 0.03, dt.z], [dt.x + Math.cos(a1) * R, tp.y + 0.03, dt.z + Math.sin(a1) * R], [dt.x + Math.cos(am) * R * 0.38, tp.y + 0.03, dt.z + Math.sin(am) * R * 0.38], 'starfish')
        }
      } else ico(s, [dt.x, tp.y + 0.03, dt.z], 0.07, 'red', 0.6)
      parts.add(s.build())
    })
  })
  // beach scene: people, towels, sandcastle, fishing rod
  const people = new THREE.Group()
  const towelKeys: ColorKey[] = ['red', 'teal', 'mustard']
  plan.beachPeople.forEach((b, i) => {
    const shirt = (['red', 'sea', 'mustard', 'canvasWhite', 'teal', 'ink'] as const)[(i * 5 + b.v) % 6]
    const skin = (['skinA', 'skinB', 'skinC'] as const)[(i + b.v) % 3]
    const place = (grp: THREE.Group, x: number, y: number, z: number, yaw: number) => {
      grp.position.set(x, y, z)
      grp.rotation.y = yaw
      people.add(grp)
    }
    switch (b.kind) {
      case 'sunbather': {
        boxPart(parts, towelKeys[b.v % 3], 1.0, 0.04, 2.05, b.x, b.y + 0.03, b.z, b.yaw)
        boxPart(parts, 'canvasWhite', 0.26, 0.045, 2.0, b.x + Math.cos(b.yaw) * 0.25, b.y + 0.032, b.z - Math.sin(b.yaw) * 0.25, b.yaw)
        place(createPerson(ctx.mats, { pose: 'lie', shirt, skin, name: 'sunbather' }), b.x, b.y + 0.05, b.z, b.yaw + Math.PI)
        break
      }
      case 'sitter':
        place(createPerson(ctx.mats, { pose: 'sit', shirt, skin, name: 'sitter' }), b.x, b.y + 0.4, b.z, b.yaw)
        boxPart(parts, 'canvasWhite', 1.2, 0.03, 1.2, b.x, b.y + 0.025, b.z, b.yaw)
        break
      case 'kid': {
        place(createPerson(ctx.mats, { pose: 'sit', shirt, skin, name: 'kid' }), b.x + 0.7, b.y + 0.3, b.z, b.yaw + 2)
        const s = new Soup()
        const cx = b.x - 0.2
        const cz = b.z
        cone(s, cx, b.y, cz, 0.42, 0.34, 'sandWet', 'sand', 8)
        cone(s, cx - 0.35, b.y, cz + 0.2, 0.2, 0.3, 'sandWet', 'sand', 6)
        cone(s, cx + 0.3, b.y, cz - 0.2, 0.2, 0.3, 'sandWet', 'sand', 6)
        cone(s, cx, b.y + 0.3, cz, 0.22, 0.24, 'sand', 'sand', 6)
        parts.add(s.build())
        break
      }
      case 'swimmer':
        break // instanced and bobbing, see life.ts
      case 'fisher': {
        place(createPerson(ctx.mats, { pose: 'stand', shirt, skin, name: 'jetty fisher' }), b.x, b.y, b.z, b.yaw)
        const rod = new THREE.CylinderGeometry(0.02, 0.012, 2.6, 4).toNonIndexed().rotateX(1.0).rotateY(b.yaw).translate(b.x + Math.sin(b.yaw) * 0.9, b.y + 1.9, b.z + Math.cos(b.yaw) * 0.9)
        rod.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(rod.getAttribute('position').count).fill(P('ink')), 1))
        rod.computeVertexNormals()
        parts.thin.push({ geo: rod })
        break
      }
      default:
        place(createPerson(ctx.mats, { pose: i % 2 ? 'armUp' : 'stand', shirt, skin, name: 'beachcomber' }), b.x, b.y, b.z, b.yaw)
    }
  })
  bakeStatic(people)
  for (const c of people.children) if ((c as THREE.Mesh).isMesh && c.userData.baked) parts.add((c as THREE.Mesh).geometry)
}

export type { Item }
