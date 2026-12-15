import test from 'node:test'
import assert from 'node:assert/strict'
import { attachPointer, AZ, EL, createOrbit, isClick, softLimit, Z_MAX, Z_MIN } from './orbit.ts'

test('yaw turns freely and wraps; pitch stays inside 6..85', () => {
  const o = createOrbit()
  assert.equal(o.az, AZ.def)
  assert.equal(o.el, EL.def)
  for (let i = 0; i < 200; i++) o.drag(-100, 1000)
  assert.ok(o.az >= 0 && o.az < 360)
  assert.ok(o.el <= 85 && o.el > 75, `el ${o.el}`)
  for (let i = 0; i < 200; i++) o.drag(100, -1000)
  assert.ok(o.el >= 6 && o.el < 16, `el ${o.el}`)
  const o2 = createOrbit()
  o2.drag(-4 * 360, 0) // 360 deg at 0.25 deg/px: one full turn
  assert.ok(Math.abs(o2.az - 45) < 1e-6 || Math.abs(o2.az - 45) > 359.999)
  o2.drag(-100, 0)
  assert.ok(Math.abs(o2.az - 70) < 1e-6)
})

test('soft band is identity in the middle and continuous', () => {
  assert.equal(softLimit(45, 10, 80, 8), 45)
  const a = softLimit(80 - 8 - 1e-6, 10, 80, 8)
  const b = softLimit(80 - 8 + 1e-6, 10, 80, 8)
  assert.ok(Math.abs(a - b) < 1e-4)
  assert.ok(softLimit(500, 10, 80, 8) <= 80)
})

test('pitch overshoot relaxes back to the band edge after release; reduced motion has no inertia', () => {
  const o = createOrbit()
  for (let i = 0; i < 40; i++) o.drag(0, 100)
  o.release()
  for (let i = 0; i < 200; i++) o.step(1 / 60, false)
  assert.ok(o.el <= 85 && o.el > 76.9)
  const r = createOrbit()
  r.drag(-50, 0)
  r.release()
  const before = r.az
  assert.equal(r.step(1 / 60, true), false)
  assert.equal(r.az, before)
})

test('click vs drag threshold: under 5 px and under 400 ms', () => {
  assert.equal(isClick(2, 2, 100), true)
  assert.equal(isClick(5, 0, 100), false)
  assert.equal(isClick(1, 1, 400), false)
  assert.equal(isClick(0, 0, 399), true)
})

test('the pointer controller registers pointer events only (the engine adds the wheel listener itself)', () => {
  const types: string[] = []
  const el = {
    addEventListener: (t: string) => types.push(t),
    removeEventListener: () => {},
  }
  attachPointer(el as unknown as EventTarget, {})
  assert.ok(types.length > 0)
  assert.ok(!types.includes('wheel'))
})

test('zoom eases smoothly toward its target, stays inside 1..Z_MAX, and the offset follows the clamp', () => {
  const o = createOrbit()
  const id = (x: number, y: number): [number, number] => [x, y]
  o.zoomAt(100, 50, 20, id)
  assert.equal(o.zoom, 1) // eased, not stepped
  let prev = 1
  for (let i = 0; i < 300; i++) {
    o.step(1 / 60, false)
    assert.ok(o.zoom >= prev - 1e-9 && o.zoom <= Z_MAX + 1e-9, `z ${o.zoom}`)
    assert.ok(o.zoom - prev < 1.2, 'no jump') // first frame moves 15% of the way
    prev = o.zoom
  }
  assert.ok(Math.abs(o.zoom - Z_MAX) < 1e-3)
  assert.ok(o.ox < 0 && o.oy < 0, 'zooming into a point right/below the target shifts the view left/up')
  o.zoomAt(1 / 100, 0, 0, id)
  for (let i = 0; i < 400; i++) o.step(1 / 60, false)
  assert.ok(Math.abs(o.zoom - Z_MIN) < 1e-3, `zoomed out to ${o.zoom}`) // the min zoom shows the slab smaller than the default
  const r = createOrbit()
  r.zoomAt(2, 0, 0, (x, y) => [Math.max(-10, Math.min(10, x)), y])
  r.zoomAt(2, 500, 0, (x, y) => [Math.max(-10, Math.min(10, x)), y])
  r.step(1 / 60, true) // reduced motion snaps
  assert.ok(r.ox >= -10 && r.ox <= 10 && r.zoom === 4)
})

test('pan moves the view target by screen px, eased, and the clamp holds it', () => {
  const o = createOrbit()
  const clamp = (x: number, y: number): [number, number] => [Math.max(-100, Math.min(100, x)), Math.max(-50, Math.min(50, y))]
  o.pan(60, 20, clamp)
  assert.equal(o.ox, 0) // eased, not stepped
  for (let i = 0; i < 200; i++) o.step(1 / 60, false)
  assert.ok(Math.abs(o.ox - 60) < 0.2 && Math.abs(o.oy - 20) < 0.2)
  for (let i = 0; i < 50; i++) o.pan(500, -500, clamp)
  for (let i = 0; i < 300; i++) o.step(1 / 60, false)
  assert.ok(Math.abs(o.ox - 100) < 0.2 && Math.abs(o.oy + 50) < 0.2, `clamped at ${o.ox}, ${o.oy}`)
})

test('zoom is about the pointer: the world point under the cursor does not move on screen', () => {
  const o = createOrbit()
  const id = (x: number, y: number): [number, number] => [x, y]
  // a point a = (120, -40) px from the unzoomed target sits at ox + z * a on screen
  const a = [120, -40]
  const screen = () => [o.ox + o.zoom * a[0], o.oy + o.zoom * a[1]]
  o.zoomAt(1, a[0], a[1], id) // no-op
  const before = screen()
  o.zoomAt(3, a[0], a[1], id)
  for (let i = 0; i < 400; i++) o.step(1 / 60, false)
  const after = screen()
  assert.ok(Math.abs(after[0] - before[0]) < 0.5 && Math.abs(after[1] - before[1]) < 0.5, `${before} -> ${after}`)
  assert.ok(o.zoom > 2.9)
})

test('keys: kick turns with inertia (instant when reduced), pitch stays in range', () => {
  const o = createOrbit()
  o.kick(12, 0, false)
  assert.equal(o.az, 45)
  for (let i = 0; i < 200; i++) o.step(1 / 60, false)
  assert.ok(Math.abs(o.az - 57) < 1.2, `az ${o.az}`)
  const r = createOrbit()
  r.kick(0, 500, true)
  assert.ok(r.el <= 85)
})

test('pointer: right button and shift pan, a long press makes a touch drag pan, middle button is ignored', async () => {
  const handlers: Record<string, (e: never) => void> = {}
  const el = { addEventListener: (t: string, fn: (e: never) => void) => (handlers[t] = fn), removeEventListener: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) }
  const modes: boolean[] = []
  attachPointer(el as unknown as EventTarget, { onDrag: (_dx, _dy, pan) => modes.push(pan) })
  const ev = (o: object) => ({ pointerId: 1, clientX: 0, clientY: 0, timeStamp: 0, ...o }) as never
  const drag = (down: object) => {
    handlers.pointerdown(ev({ ...down }))
    handlers.pointermove(ev({ clientX: 30, clientY: 0 }))
    handlers.pointerup(ev({ clientX: 30, clientY: 0, timeStamp: 900 }))
  }
  drag({ button: 0 })
  drag({ button: 2 })
  drag({ button: 0, shiftKey: true })
  drag({ button: 1 })
  assert.deepEqual(modes, [false, true, true])
  modes.length = 0
  handlers.pointerdown(ev({ pointerType: 'touch', button: 0 }))
  await new Promise((r) => setTimeout(r, 400))
  handlers.pointermove(ev({ pointerType: 'touch', clientX: 30 }))
  handlers.pointerup(ev({ pointerType: 'touch', clientX: 30, timeStamp: 900 }))
  assert.deepEqual(modes, [true])
})
