import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edt } from './shoreField.ts'

test('EDT of a single land texel gives exact Euclidean distances (within 0.5 texel)', () => {
  const n = 64
  const m = new Uint8Array(n * n)
  m[20 * n + 30] = 1
  const d = edt(m, n, n)
  let worst = 0
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(d[j * n + i] - Math.hypot(i - 30, j - 20)))
  assert.ok(worst <= 0.5, `worst ${worst}`)
  assert.equal(d[20 * n + 30], 0)
})
