import { test } from 'node:test'
import assert from 'node:assert/strict'
import { layoutFor, inspectBox, panelRects } from './layout.ts'
import type { Box } from './layout.ts'

const overlap = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

test('layoutFor', () => {
  assert.equal(layoutFor(1100, 700), 'desk')
  assert.equal(layoutFor(1099, 900), 'phone')
  assert.equal(layoutFor(1440, 599), 'phone')
  assert.equal(layoutFor(390, 844), 'phone')
})

test('inspect box is positive and avoids the panels, strip and sheet', () => {
  for (const [w, h] of [[1100, 700], [1280, 720], [1440, 900], [1920, 1080], [390, 844]]) {
    const layout = layoutFor(w, h)
    const box = inspectBox(w, h, layout)
    assert.ok(box.w > 0 && box.h > 0, `${w}x${h} size`)
    assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.w <= w && box.y + box.h <= h, `${w}x${h} inside viewport`)
    for (const r of panelRects(w, h, layout)) assert.ok(!overlap(box, r), `${w}x${h} overlaps a panel`)
  }
})
