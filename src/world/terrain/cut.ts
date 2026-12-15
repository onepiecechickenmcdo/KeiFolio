import * as THREE from 'three'
import type { EnvironmentHandle, WorldCtx } from '../core/types.ts'
import type { Item, Plan } from './scatter.ts'
import { addRocks, Parts } from './rocks.ts'
import { sharedPlan } from './shared.ts'
import { soilBands } from './slab.ts'
import { buildTerrainGeometry, terrainMaterial } from './terrainMesh.ts'
import { addStaticLife } from './vegetation.ts'
import { bushGeometry, duneGrassGeometry, tuftGeometry } from './shapes.ts'
import { hash2 } from './noise.ts'
import { waterMaterial } from './water.ts'
import { SLAB } from '../core/sites.ts'

const CELL = 0.5

/**
 * A rectangular piece of the real island, centred at world (cx, cz), turned by yaw (local +x is world (cos, -sin) of yaw,
 * the same turn a structure uses). The root's origin is (cx, ground y at the centre, cz). It has the island's colours,
 * water, cut-slab sides and its small ground props. At most 4 draw calls: terrain, sea top, water sides, static.
 */
export function buildCut(ctx: WorldCtx, cx: number, cz: number, halfX: number, halfZ: number, yaw: number): EnvironmentHandle {
  const ground = ctx.ground
  const { plan, shore } = sharedPlan(ctx)
  const yc = ground.heightAt(cx, cz)
  const co = Math.cos(yaw)
  const si = Math.sin(yaw)
  const toWorld = (lx: number, lz: number): [number, number] => [cx + lx * co + lz * si, cz - lx * si + lz * co]
  const inside = (x: number, z: number, m = 0.15) => {
    const dx = x - cx
    const dz = z - cz
    return Math.abs(dx * co - dz * si) <= halfX - m && Math.abs(dx * si + dz * co) <= halfZ - m
  }
  const nx = Math.max(2, Math.ceil((2 * halfX) / CELL))
  const nz = Math.max(2, Math.ceil((2 * halfZ) / CELL))
  const at = (i: number, j: number): [number, number] => {
    const edge = i === 0 || j === 0 || i === nx || j === nz
    const jit = (k: number) => (edge ? 0 : (hash2(i, j, k) - 0.5) * 0.2)
    return toWorld(-halfX + (i / nx) * 2 * halfX + jit(1), -halfZ + (j / nz) * 2 * halfZ + jit(2))
  }

  // world to this frame
  const toLocal = new THREE.Matrix4().makeRotationY(-yaw).multiply(new THREE.Matrix4().makeTranslation(-cx, -yc, -cz))
  const toSrc = { value: new THREE.Matrix4() }
  const src = new THREE.Matrix4().makeTranslation(cx, yc, cz).multiply(new THREE.Matrix4().makeRotationY(yaw))

  const root = new THREE.Group()
  root.name = 'cut'
  const tmp = new THREE.Matrix4()
  const track = (m: THREE.Mesh) => {
    m.onBeforeRender = () => {
      toSrc.value.copy(src).multiply(tmp.copy(root.matrixWorld).invert())
    }
    m.frustumCulled = false
    return m
  }

  const terrainGeo = buildTerrainGeometry(ground, { nx, nz, at }).applyMatrix4(toLocal)
  const terrain = track(new THREE.Mesh(terrainGeo, terrainMaterial(ctx.mats, shore, toSrc)))
  terrain.name = 'cut-terrain'
  terrain.receiveShadow = true
  root.add(terrain)

  // edge profiles: the four sides, a to b seen from outside runs right to left
  const edges: { a: [number, number]; b: [number, number]; n: number }[] = [
    { a: [halfX, halfZ], b: [-halfX, halfZ], n: nx },
    { a: [halfX, -halfZ], b: [halfX, halfZ], n: nz },
    { a: [-halfX, halfZ], b: [-halfX, -halfZ], n: nz },
    { a: [-halfX, -halfZ], b: [halfX, -halfZ], n: nx },
  ]
  const edgeH = (p: [number, number]) => Math.max(ground.heightAt(p[0], p[1]), -SLAB.waterDepth)
  let minH = Infinity
  for (const e of edges)
    for (let i = 0; i <= e.n; i++) minH = Math.min(minH, edgeH(toWorld(e.a[0] + ((e.b[0] - e.a[0]) * i) / e.n, e.a[1] + ((e.b[1] - e.a[1]) * i) / e.n)))
  const FLOOR = Math.floor(minH) - SLAB.soilDepth // one flat floor for every wall
  const soil = soilBands(yc > 8) // the mountain is rock, the lowland is soil
  const wpos: number[] = []
  const wnor: number[] = []
  let anyWater = false
  for (const e of edges) {
    const dl = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])
    const ox = (e.b[1] - e.a[1]) / dl // outward normal in the local frame
    const oz = (e.a[0] - e.b[0]) / dl
    const nxw = ox * co + oz * si
    const nzw = -ox * si + oz * co
    for (let i = 0; i < e.n; i++) {
      const pa = toWorld(e.a[0] + ((e.b[0] - e.a[0]) * i) / e.n, e.a[1] + ((e.b[1] - e.a[1]) * i) / e.n)
      const pb = toWorld(e.a[0] + ((e.b[0] - e.a[0]) * (i + 1)) / e.n, e.a[1] + ((e.b[1] - e.a[1]) * (i + 1)) / e.n)
      const ha = Math.max(ground.heightAt(pa[0], pa[1]), -SLAB.waterDepth)
      const hb = Math.max(ground.heightAt(pb[0], pb[1]), -SLAB.waterDepth)
      soil.column(pa, pb, ha, hb, FLOOR)
      if (ha < 0 || hb < 0) {
        anyWater = true
        const ta = Math.min(ha, 0)
        const tb = Math.min(hb, 0)
        // water from the sea level down to the ground
        wpos.push(pa[0], 0, pa[1], pb[0], 0, pb[1], pb[0], tb, pb[1], pa[0], 0, pa[1], pb[0], tb, pb[1], pa[0], ta, pa[1])
        for (let k = 0; k < 6; k++) wnor.push(nxw, 0, nzw)
      }
    }
  }

  // sea top: a flat rectangle at sea level, only if some ground lies under it
  let low = false
  for (let j = 0; j <= nz && !low; j += 2) for (let i = 0; i <= nx && !low; i += 2) low = ground.heightAt(...at(i, j)) < 0.03
  if (low || anyWater) {
    const c = [toWorld(-halfX, -halfZ), toWorld(halfX, -halfZ), toWorld(halfX, halfZ), toWorld(-halfX, halfZ)]
    const sg = new THREE.BufferGeometry()
    sg.setAttribute('position', new THREE.Float32BufferAttribute([c[0], c[3], c[2], c[0], c[2], c[1]].flatMap(([x, z]) => [x, 0, z]), 3))
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 1, 0]).flat(), 3))
    const sea = track(new THREE.Mesh(sg.applyMatrix4(toLocal), waterMaterial(ctx, shore, 0, 0, 0, 0, toSrc)))
    sea.name = 'cut-sea'
    root.add(sea)
  }
  if (wpos.length) {
    const wg = new THREE.BufferGeometry()
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3))
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(wnor, 3))
    const ws = track(new THREE.Mesh(wg.applyMatrix4(toLocal), waterMaterial(ctx, shore, 1, 0, 0, 0, toSrc)))
    ws.name = 'cut-water-sides'
    root.add(ws)
  }

  // static copies of the small ground props inside the rect, merged with the soil sides
  const keep = (a: Item[]) => a.filter((p) => inside(p.x, p.z, 0.15 + 0.8 * p.s)) // a prop must fit whole inside the plate
  const sub: Plan = {
    ...plan,
    palms: [], palmettos: [], bushes: keep(plan.bushes), trees: keep(plan.trees), bananas: keep(plan.bananas), bamboo: keep(plan.bamboo),
    tufts: keep(plan.tufts), dune: keep(plan.dune), flowers: keep(plan.flowers),
    hedges: plan.hedges.filter((h) => inside(h.x, h.z)),
    pebbles: keep(plan.pebbles), stones: keep(plan.stones), boulders: keep(plan.boulders),
    outcrops: plan.outcrops.map(keep).filter((c) => c.length),
    stacks: plan.stacks.filter((s) => inside(s.x, s.z)).map((s) => ({ ...s, foot: keep(s.foot) })),
    pools: plan.pools.filter((p) => inside(p.x, p.z, p.r)),
    driftwood: plan.driftwood.filter((d) => inside(d.x, d.z, d.len / 2)),
    cairns: keep(plan.cairns), edging: keep(plan.edging),
    cave: plan.cave && inside(plan.cave.x, plan.cave.z, 3) ? plan.cave : null,
    walkers: [], beachPeople: [], goats: [], buoys: [],
  }
  const parts = new Parts()
  addRocks(parts, ground, sub)
  addStaticLife(parts, ctx, ground, sub)
  const bake = (geo: () => THREE.BufferGeometry, items: Item[], k: number) => {
    for (const it of items) parts.add(geo().scale(k * it.s, k * it.s, k * it.s).rotateY(it.yaw).translate(it.x, it.y, it.z))
  }
  bake(bushGeometry, sub.bushes, 1 / 6.2)
  bake(tuftGeometry, sub.tufts, 0.095)
  bake(duneGrassGeometry, sub.dune, 0.15)
  parts.add(soil.build())
  const stat = new THREE.Mesh(parts.build(false).applyMatrix4(toLocal), ctx.mats.toonPal())
  stat.name = 'cut-static'
  stat.castShadow = true
  stat.receiveShadow = true
  root.add(stat)
  root.position.set(cx, yc, cz)

  return {
    root,
    update() {},
    counts: { cutProps: sub.pebbles.length + sub.stones.length + sub.tufts.length + sub.bushes.length },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        if (!m.isMesh) return
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
      })
    },
  }
}
