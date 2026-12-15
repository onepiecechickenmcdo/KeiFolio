// World orbit (PLAN.md 2 item 35) and the pointer controller. No three, no React: unit-tested in Node.
import { DEG } from './frame.ts'

export const AZ = { def: 45 } as const // yaw is free: a full turn either way
export const EL = { lo: 6, hi: 85, def: 30, k: 8 } as const
export const AZ_PER_PX = 0.25
export const EL_PER_PX = 0.15
export const CLICK_PX = 5
export const CLICK_MS = 400
export const CLICK_MS_LONG = 350 // touch long press that turns a one-finger drag into a pan
export const INERTIA = 0.92
/** zoom 1 frames the whole slab; Z_MAX shows the seashells (about 20 px each) */
export const Z_MAX = 8
/** zoomed out: the whole slab at about 72% of the default size */
export const Z_MIN = 0.72
const Z_RATE = 10 // 1/s, exponential ease toward the target

/** Keeps x strictly inside (lo, hi), identity in the middle, easing into the limits over k degrees (C1). */
export function softLimit(x: number, lo: number, hi: number, k: number): number {
  if (x < lo + k) return lo + k * Math.exp((x - lo - k) / k)
  if (x > hi - k) return hi - k * Math.exp((hi - k - x) / k)
  return x
}

export function isClick(dxPx: number, dyPx: number, dtMs: number): boolean {
  return Math.hypot(dxPx, dyPx) < CLICK_PX && dtMs < CLICK_MS
}

export interface Orbit {
  /** degrees, wrapped to 0..360 */
  readonly az: number
  /** degrees, always inside 10..80 */
  readonly el: number
  drag(dxPx: number, dyPx: number): void
  release(): void
  /** inertia and band spring-back; returns true while still moving */
  step(dt: number, reduced: boolean): boolean
  reset(): void
  /** move by degrees with no inertia (keyboard) */
  nudge(dAz: number, dEl: number): void
  /** eased zoom factor (1..Z_MAX) and the eased screen offset (px) of the view target */
  readonly zoom: number
  readonly ox: number
  readonly oy: number
  /**
   * Multiply the target zoom by k about the screen point (rx, ry), given relative to the unzoomed target position.
   * `clamp` keeps the slab in view for a proposed offset at a zoom.
   */
  /** ease the zoom and offset to a target at a slower rate (camera flights: the summit, and back) */
  flyTo(z: number, ox: number, oy: number, rate?: number): void
  /** move the view by screen px (the content follows the pointer), eased; `clamp` keeps the slab in view */
  pan(dx: number, dy: number, clamp: (ox: number, oy: number, z: number) => [number, number]): void
  /** a key press: glide by degrees with inertia (instant when `instant`) */
  kick(dAz: number, dEl: number, instant: boolean): void
  /** current targets, to fly back to */
  readonly target: { z: number; ox: number; oy: number }
  zoomAt(k: number, rx: number, ry: number, clamp: (ox: number, oy: number, z: number) => [number, number], zmax?: number): void
}

/** `hardEl`: pitch stops dead at its limits (no soft band, no spring-back): the inspect camera */
export function createOrbit(init: { az: number; el: number } = { az: AZ.def, el: EL.def }, hardEl = false): Orbit {
  let rawAz: number = init.az
  let rawEl: number = init.el
  let vAz = 0
  let vEl = 0
  let down = false
  let z = 1
  let zt = 1
  let ox = 0
  let oy = 0
  let oxt = 0
  let oyt = 0
  let rate: number = Z_RATE
  const win = (x: number, lo: number, hi: number, k: number) => (hardEl ? Math.min(hi, Math.max(lo, x)) : Math.min(hi + 3 * k, Math.max(lo - 3 * k, x)))
  const wrap = (x: number) => ((x % 360) + 360) % 360
  return {
    get az() {
      return wrap(rawAz)
    },
    get el() {
      return hardEl ? Math.min(EL.hi, Math.max(EL.lo, rawEl)) : softLimit(rawEl, EL.lo, EL.hi, EL.k)
    },
    get zoom() {
      return z
    },
    get ox() {
      return ox
    },
    get oy() {
      return oy
    },
    get target() {
      return { z: zt, ox: oxt, oy: oyt }
    },
    pan(dx, dy, clamp) {
      rate = Z_RATE
      ;[oxt, oyt] = clamp(oxt + dx, oyt + dy, zt)
    },
    kick(da, de, instant) {
      if (instant) {
        rawAz += da
        rawEl = win(rawEl + de, EL.lo, EL.hi, EL.k)
        vAz = vEl = 0
      } else {
        vAz += da / 12.5 // inertia 0.92 sums to 12.5 frames of this velocity
        vEl += de / 12.5
      }
    },
    flyTo(zz, x, y, rt = 3.5) {
      zt = Math.min(Z_MAX, Math.max(Z_MIN, zz))
      oxt = x
      oyt = y
      rate = rt
    },
    zoomAt(k, rx, ry, clamp, zmax = Z_MAX) {
      rate = Z_RATE
      const n = Math.min(zmax, Math.max(Z_MIN, zt * k))
      const kk = n / zt
      zt = n
      ;[oxt, oyt] = clamp(rx - (rx - oxt) * kk, ry - (ry - oyt) * kk, n)
    },
    drag(dx, dy) {
      down = true
      const da = -dx * AZ_PER_PX
      const de = dy * EL_PER_PX
      rawAz += da
      rawEl = win(rawEl + de, EL.lo, EL.hi, EL.k)
      vAz = da
      vEl = de
    },
    release() {
      down = false
    },
    step(dt, reduced) {
      let moving = false
      if (z !== zt || ox !== oxt || oy !== oyt) {
        const f = reduced ? 1 : 1 - Math.exp(-rate * dt)
        z += (zt - z) * f
        ox += (oxt - ox) * f
        oy += (oyt - oy) * f
        if (Math.abs(zt - z) < 0.001 && Math.abs(oxt - ox) < 0.1 && Math.abs(oyt - oy) < 0.1) [z, ox, oy] = [zt, oxt, oyt]
        moving = true
      }
      if (down) return moving
      if (reduced) {
        vAz = 0
        vEl = 0
      } else {
        const f = Math.pow(INERTIA, dt * 60)
        vAz *= f
        vEl *= f
        if (Math.abs(vAz) > 0.002 || Math.abs(vEl) > 0.002) {
          rawAz += vAz * dt * 60
          rawEl = win(rawEl + vEl * dt * 60, EL.lo, EL.hi, EL.k)
          moving = true
        } else {
          vAz = 0
          vEl = 0
        }
      }
      // overshoot past the band relaxes back to its edge
      const e = Math.min(EL.hi, Math.max(EL.lo, rawEl))
      if (e !== rawEl) {
        const r = reduced ? 1 : 1 - Math.exp(-8 * dt)
        rawEl += (e - rawEl) * r
        if (Math.abs(e - rawEl) < 0.01) rawEl = e
        moving = true
      }
      return moving
    },
    nudge(da, de) {
      rawAz += da
      rawEl = win(rawEl + de, EL.lo, EL.hi, EL.k)
      vAz = vEl = 0
    },
    reset() {
      rawAz = init.az
      rawEl = init.el
      vAz = vEl = 0
      z = zt = 1
      ox = oy = oxt = oyt = 0
    },
  }
}

export const azRad = (o: Orbit) => o.az * DEG
export const elRad = (o: Orbit) => o.el * DEG

export interface PointerHandlers {
  /** pointer moved with no button down (mouse hover) */
  onHover?(x: number, y: number): void
  onLeave?(): void
  onDown?(x: number, y: number): void
  /** movement in CSS px since the last event, while dragging */
  /** `pan` is true for right-drag, shift+drag, and a touch drag after a 350 ms long press */
  onDrag?(dx: number, dy: number, pan: boolean): void
  onUp?(wasDrag: boolean): void
  /** a press-release under CLICK_PX and CLICK_MS */
  onClick?(x: number, y: number): void
  /** two fingers: distance ratio since the last event, the centre (px) and the centre's movement (px) */
  onPinch?(ratio: number, cx: number, cy: number, dx: number, dy: number): void
}

interface Ev {
  pointerId: number
  clientX: number
  clientY: number
  pointerType?: string
  button?: number
  shiftKey?: boolean
  timeStamp: number
}
interface Target {
  addEventListener(type: string, fn: (e: Ev) => void): void
  removeEventListener(type: string, fn: (e: Ev) => void): void
  setPointerCapture?(id: number): void
  releasePointerCapture?(id: number): void
  getBoundingClientRect?(): { left: number; top: number }
}

/** Registers pointer events only (never wheel). Returns the detach function. */
export function attachPointer(target: EventTarget, h: PointerHandlers): () => void {
  const el = target as unknown as Target
  const pts = new Map<number, { x: number; y: number }>()
  let start: { x: number; y: number; t: number } | null = null
  let moved = 0
  let pinch = 0
  let mid = { x: 0, y: 0 }
  let panMode = false
  let pressTimer: ReturnType<typeof setTimeout> | undefined
  const pos = (e: Ev) => {
    const r = el.getBoundingClientRect?.()
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) }
  }
  const down = (e: Ev) => {
    if (e.button !== undefined && e.button === 1) return
    const p = pos(e)
    pts.set(e.pointerId, p)
    el.setPointerCapture?.(e.pointerId)
    if (pts.size === 1) {
      start = { x: p.x, y: p.y, t: e.timeStamp }
      moved = 0
      panMode = e.button === 2 || !!e.shiftKey
      if (e.pointerType === 'touch') pressTimer = setTimeout(() => (panMode = moved < CLICK_PX), CLICK_MS_LONG)
      h.onDown?.(p.x, p.y)
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()]
      pinch = Math.hypot(a.x - b.x, a.y - b.y)
      mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      moved = 1e9
      clearTimeout(pressTimer)
    }
  }
  const move = (e: Ev) => {
    const p = pos(e)
    const prev = pts.get(e.pointerId)
    if (!prev) {
      if (e.pointerType !== 'touch') h.onHover?.(p.x, p.y)
      return
    }
    pts.set(e.pointerId, p)
    if (pts.size >= 2) {
      const [a, b] = [...pts.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      if (pinch > 0 && d > 0) h.onPinch?.(d / pinch, m.x, m.y, m.x - mid.x, m.y - mid.y)
      pinch = d
      mid = m
      return
    }
    const dx = p.x - prev.x
    const dy = p.y - prev.y
    moved += Math.hypot(dx, dy)
    if (start && !isClick(p.x - start.x, p.y - start.y, 0)) {
      if (e.pointerType === 'touch' && !panMode) clearTimeout(pressTimer)
      h.onDrag?.(dx, dy, panMode)
    }
  }
  const up = (e: Ev) => {
    const p = pos(e)
    if (!pts.has(e.pointerId)) return
    pts.delete(e.pointerId)
    clearTimeout(pressTimer)
    el.releasePointerCapture?.(e.pointerId)
    if (pts.size === 0 && start) {
      const click = isClick(p.x - start.x, p.y - start.y, e.timeStamp - start.t) && moved < CLICK_PX * 4
      h.onUp?.(!click)
      if (click) h.onClick?.(p.x, p.y)
      start = null
    }
  }
  const cancel = (e: Ev) => {
    pts.delete(e.pointerId)
    if (pts.size === 0 && start) {
      h.onUp?.(true)
      start = null
    }
  }
  const leave = () => h.onLeave?.()
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', cancel)
  el.addEventListener('pointerleave', leave)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', cancel)
    el.removeEventListener('pointerleave', leave)
  }
}
