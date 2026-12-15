import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SITES } from '../core/sites.ts'
import type { StructureId } from '../core/types.ts'
import { STRUCTURES } from '../structures/index.ts'
import { stubCtx } from '../structures/manifest.test.ts'
import { TAG_ANCHOR } from './tagAnchors.ts'

for (const id of Object.keys(TAG_ANCHOR) as StructureId[]) {
  test(`${id}: tag anchor sits inside the structure bounds`, () => {
    const h = STRUCTURES.find((m) => m.id === id)!.build(stubCtx(), { ...SITES[id], x: 0, z: 0, yaw: 0 })
    const a = TAG_ANCHOR[id]!
    const { min, max } = h.bounds
    assert.ok(a[0] >= min.x && a[0] <= max.x && a[1] >= min.y && a[1] <= max.y && a[2] >= min.z && a[2] <= max.z, `${id} ${a} outside ${min.toArray()} ${max.toArray()}`)
  })
}
