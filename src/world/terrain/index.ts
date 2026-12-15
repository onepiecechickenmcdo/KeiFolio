import * as THREE from 'three'
import { NO_OUTLINE } from '../core/layers.ts'
import type { EnvironmentHandle, Tick, WorldCtx } from '../core/types.ts'
import { buildBoats, buildCrab, buildGoats, buildGulls, buildWalkers } from './life.ts'
import { buildPlan } from './scatter.ts'
import type { Plan } from './scatter.ts'
import { addRocks, Parts } from './rocks.ts'
import { buildShoreField } from './shoreField.ts'
import type { LandStamp } from './shoreField.ts'
import { soilSides } from './slab.ts'
import { buildStream } from './stream.ts'
import { buildTerrainGeometry, terrainMaterial } from './terrainMesh.ts'
import { addStaticLife, buildWindVegetation } from './vegetation.ts'
import { buildSea, buildWaterSides } from './water.ts'

export interface EnvironmentStats {
  drawCalls: number
  triangles: number
  buildMs: number
}

export type TerrainEnvironment = EnvironmentHandle & { stats: EnvironmentStats; plan: Plan }

function stamps(plan: Plan): LandStamp[] {
  const out: LandStamp[] = []
  for (const s of plan.stacks) {
    if (s.arch) {
      out.push({ x: s.x - 2.1, z: s.z, r: 1.9 }, { x: s.x + 2.1, z: s.z, r: 1.9 }, { x: s.x, z: s.z, r: 1.4 })
    } else out.push({ x: s.x, z: s.z, r: 1.9 + s.h * 0.1 + 0.3 })
    for (const f of s.foot) out.push({ x: f.x, z: f.z, r: f.s * 0.95 })
  }
  for (const cl of plan.outcrops) for (const r of cl) out.push({ x: r.x, z: r.z, r: r.s * 0.95 })
  for (const j of plan.stones.filter((s) => s.v >= 100)) out.push({ x: j.x, z: j.z, r: j.s * 0.5 })
  return out
}

/** Terrain, sea, waves, slab sides, rocks, vegetation, stream and ambient life. */
export function buildEnvironment(ctx: WorldCtx): TerrainEnvironment {
  const t0 = performance.now()
  const root = new THREE.Group()
  root.name = 'environment'
  const plan = buildPlan(ctx.ground, ctx.rng)
  const shore = buildShoreField(ctx.ground, stamps(plan))

  // sea and cut sides
  root.add(buildSea(ctx, shore), buildWaterSides(ctx, shore))

  // terrain
  const terrain = new THREE.Mesh(buildTerrainGeometry(ctx.ground), terrainMaterial(ctx.mats, shore))
  terrain.name = 'terrain'
  terrain.castShadow = true
  terrain.receiveShadow = true
  root.add(terrain)

  // one merged static mesh: rocks, trees, flowers, hedges, driftwood, tide pools, beach scenes, soil sides
  const parts = new Parts()
  addRocks(parts, ctx.ground, plan)
  addStaticLife(parts, ctx, ctx.ground, plan)
  const soil = soilSides()
  parts.add(soil.body)
  parts.thin.push({ geo: soil.lines })
  const staticMesh = new THREE.Mesh(parts.build(false), ctx.mats.toonPal())
  staticMesh.name = 'static'
  staticMesh.castShadow = true
  staticMesh.receiveShadow = true
  const thinMesh = new THREE.Mesh(parts.build(true), ctx.mats.toonPal())
  thinMesh.name = 'static-thin'
  thinMesh.layers.set(NO_OUTLINE)
  root.add(staticMesh, thinMesh)

  root.add(buildWindVegetation(ctx, plan))
  const stream = buildStream(ctx, shore)
  root.add(stream.group)
  const gulls = buildGulls(ctx)
  const walkers = buildWalkers(ctx, plan)
  const goats = buildGoats(ctx, plan)
  const crab = buildCrab(ctx, plan)
  const boats = buildBoats(ctx, plan)
  root.add(gulls.group, walkers.root, goats.root, boats.root)
  if (crab) root.add(crab.root)

  const ticks: Tick[] = [stream.update, gulls.update, walkers.update, goats.update, boats.update]
  if (crab) ticks.push(crab.update)
  const update: Tick = (t, dt) => {
    for (const fn of ticks) fn(t, dt)
  }

  // statistics: draw calls and triangles of this part
  let drawCalls = 0
  let triangles = 0
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    drawCalls++
    const g = m.geometry
    const n = g.index ? g.index.count : g.getAttribute('position').count
    triangles += ((m as THREE.InstancedMesh).isInstancedMesh ? (m as THREE.InstancedMesh).count : 1) * (n / 3)
  })

  const c = plan.counts
  const counts: Record<string, number> = {
    palms: c.palms,
    palmettos: c.palmettos,
    bushes: c.bushes,
    hardyTrees: c.trees, // canopy trees (talisay and narra); key kept for the count floors
    canopyTrees: c.trees,
    bananaClumps: c.bananas,
    bambooStands: c.bamboo,
    tufts: c.tufts,
    duneGrass: c.dune,
    flowers: c.flowers,
    hedgeRuns: c.hedges,
    pebbles: c.pebbles,
    stones: c.stones,
    boulders: c.boulders,
    outcropRocks: c.outcropRocks,
    outcropClusters: c.outcropClusters,
    seaStacks: c.stacks,
    stackArches: c.stackArches,
    stackCaps: c.stackCaps,
    stackNests: c.stackNests,
    tidePools: c.tidePools,
    tidePoolDots: c.tidePoolDots,
    crabs: crab ? 1 : 0,
    driftwood: c.driftwood,
    cairns: c.cairns,
    cave: c.cave,
    flyingGulls: gulls.count,
    walkers: c.walkers,
    beachPeople: c.beachPeople,
    swimmers: c.swimmers,
    jettyFishers: c.jettyFisher,
    goats: goats.count,
    sailboats: boats.count.sailboat,
    bangkas: boats.count.bangka,
    bangkaFishers: boats.count.bangkaFishers,
    kayaks: boats.count.kayaks,
    laneBuoys: c.laneBuoys,
    mooringBuoys: c.mooringBuoys,
    sprayPuffs: stream.puffs,
    edgingStones: c.edging,
  }

  return {
    root,
    update,
    counts,
    plan,
    stats: { drawCalls, triangles, buildMs: performance.now() - t0 },
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
      })
      shore.texture.dispose()
      walkers.dispose()
    },
  }
}
