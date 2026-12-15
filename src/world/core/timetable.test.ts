import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ferryAt, formatMmSs, CYCLE } from './timetable.ts'

test('phases tile the 120 s cycle exactly', () => {
  const seconds: Record<string, number> = { docked: 0, leaving: 0, out: 0, returning: 0 }
  const order: string[] = []
  for (let i = 0; i < CYCLE * 4; i++) {
    const p = ferryAt(i / 4 + 1200).phase
    seconds[p] += 0.25
    if (order[order.length - 1] !== p) order.push(p)
  }
  assert.deepEqual(seconds, { docked: 42, leaving: 30, out: 18, returning: 30 })
  assert.deepEqual(order, ['docked', 'leaving', 'out', 'returning'])
})

test('cycle repeats and handles negative t', () => {
  assert.equal(ferryAt(5).phase, ferryAt(5 + CYCLE).phase)
  assert.equal(ferryAt(-1).phase, 'returning')
})

test('nextDepartureIn falls by 1 per second and jumps up only at 42 s', () => {
  let prev = ferryAt(0).nextDepartureIn
  for (let s = 1; s < CYCLE; s++) {
    const cur = ferryAt(s).nextDepartureIn
    if (s === 42) assert.equal(cur, 120)
    else assert.ok(Math.abs(prev - cur - 1) < 1e-9, `s=${s} prev=${prev} cur=${cur}`)
    prev = cur
  }
})

test('boarding is true only in 0-40', () => {
  for (let i = 0; i < CYCLE * 4; i++) {
    const s = i / 4
    assert.equal(ferryAt(s).boarding, s < 40, `s=${s}`)
  }
})

test('formatMmSs', () => {
  assert.equal(formatMmSs(227), '3:47')
  assert.equal(formatMmSs(5.9), '0:05')
  assert.equal(formatMmSs(-3), '0:00')
})
