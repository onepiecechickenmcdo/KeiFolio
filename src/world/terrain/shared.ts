import type { Ground, WorldCtx } from '../core/types.ts'
import { buildPlan } from './scatter.ts'
import type { Plan } from './scatter.ts'
import { buildShoreField } from './shoreField.ts'
import type { LandStamp, ShoreField } from './shoreField.ts'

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

const cache = new WeakMap<Ground, { plan: Plan; shore: ShoreField }>()

/** The placement plan and shore field of the island, built once per ground and shared with every cut. */
export function sharedPlan(ctx: WorldCtx): { plan: Plan; shore: ShoreField } {
  let c = cache.get(ctx.ground)
  if (!c) {
    const plan = buildPlan(ctx.ground, ctx.rng)
    c = { plan, shore: buildShoreField(ctx.ground, stamps(plan)) }
    cache.set(ctx.ground, c)
  }
  return c
}
