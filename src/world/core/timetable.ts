export const CYCLE = 120
// Phase edges inside one cycle: boarding 0-40, gangway up 40-42, leaving 42-72, out 72-90, returning 90-120.
export const BOARDING_END = 40
export const DEPART_AT = 42
const OUT_AT = 72
const RETURN_AT = 90

export type FerryPhase = 'docked' | 'leaving' | 'out' | 'returning'

export interface FerryState {
  phase: FerryPhase
  boarding: boolean
  /** progress 0-1 inside the current phase */
  u: number
  /** seconds until the next departure; falls by 1 per second, jumps up only at 42 s */
  nextDepartureIn: number
}

export function ferryAt(t: number): FerryState {
  const s = ((t % CYCLE) + CYCLE) % CYCLE
  let phase: FerryPhase
  let u: number
  if (s < DEPART_AT) {
    phase = 'docked'
    u = s / DEPART_AT
  } else if (s < OUT_AT) {
    phase = 'leaving'
    u = (s - DEPART_AT) / (OUT_AT - DEPART_AT)
  } else if (s < RETURN_AT) {
    phase = 'out'
    u = (s - OUT_AT) / (RETURN_AT - OUT_AT)
  } else {
    phase = 'returning'
    u = (s - RETURN_AT) / (CYCLE - RETURN_AT)
  }
  const nextDepartureIn = s < DEPART_AT ? DEPART_AT - s : CYCLE - s + DEPART_AT
  return { phase, boarding: s < BOARDING_END, u, nextDepartureIn }
}

/** 227 -> "3:47" */
export function formatMmSs(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s < 10 ? '0' : ''}${s}`
}
