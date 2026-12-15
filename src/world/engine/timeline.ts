// Pure inspect timeline (PLAN.md 5.4). No three, no DOM: unit-tested in Node.
export type TimelinePhase = 'idle' | 'opening' | 'open' | 'closing'
export interface TimelineState {
  phase: TimelinePhase
  /** metres the structure is lifted */
  lift: number
  /** 0 = in place under the world camera, 1 = in the inspect box */
  flight: number
  blur: number
  dim: number
  /** value for StructureHandle.setInspected */
  inspected: boolean
  /** drag-to-tilt enabled */
  dragEnabled: boolean
  /** timeline finished (open: flight landed, close: idle) */
  done: boolean
}

export const LIFT_M = 1.5
export const DIM_MAX = 0.4
export const OPEN_PHASE_MS = 380
export const OPEN_INSPECT_MS = 600
export const OPEN_END_MS = 900
export const CLOSE_END_MS = 730

/** cubic-bezier(x1, y1, x2, y2) easing, solved with Newton + bisection. */
export function bezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const sy = (t: number) => ((ay * t + by) * t + cy) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 6; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-6) return sy(t)
      const d = dx(t)
      if (Math.abs(d) < 1e-6) break
      t -= e / d
    }
    let lo = 0
    let hi = 1
    t = x
    for (let i = 0; i < 40; i++) {
      const e = sx(t) - x
      if (Math.abs(e) < 1e-6) break
      if (e > 0) hi = t
      else lo = t
      t = (lo + hi) / 2
    }
    return sy(t)
  }
}

export const easeOut = bezier(0.2, 0.8, 0.2, 1)
export const easeInOut = bezier(0.45, 0, 0.2, 1)

const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)))

export function openAt(ms: number, reduced: boolean): TimelineState {
  const t = reduced ? OPEN_END_MS : ms
  const blur = easeOut(seg(t, 0, 600))
  return {
    phase: t >= OPEN_PHASE_MS ? 'open' : 'opening',
    lift: LIFT_M * easeOut(seg(t, 0, 220)),
    flight: easeOut(seg(t, 120, 900)),
    blur,
    dim: DIM_MAX * blur,
    inspected: t >= OPEN_INSPECT_MS,
    dragEnabled: t >= OPEN_END_MS,
    done: t >= OPEN_END_MS,
  }
}

export function closeAt(ms: number, reduced: boolean): TimelineState {
  const t = reduced ? CLOSE_END_MS : ms
  const flight = 1 - easeInOut(seg(t, 80, 730))
  const blur = 1 - easeInOut(seg(t, 150, 650))
  const done = t >= CLOSE_END_MS
  return {
    phase: done ? 'idle' : 'closing',
    lift: LIFT_M * flight,
    flight,
    blur,
    dim: DIM_MAX * blur,
    inspected: false,
    dragEnabled: false,
    done,
  }
}

export function timeline(kind: 'open' | 'close', ms: number, reduced: boolean): TimelineState {
  return kind === 'open' ? openAt(ms, reduced) : closeAt(ms, reduced)
}
