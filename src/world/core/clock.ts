// No three import: the DOM readout reads this too.
export const FROZEN_T = 1220

export const clock = { t: 1200, dt: 0, uTime: { value: 1200 } }

export function advance(dt: number): void {
  clock.dt = dt
  clock.t += dt
  clock.uTime.value = clock.t
}

/** Tide height in metres; drives the tide-pole float and the readout. */
export function tideAt(t: number): number {
  return 0.8 + 0.3 * Math.sin((2 * Math.PI * t) / 90)
}

/** Fixed wind direction: north-east, drift vector on the (x, z) plane. */
export const WIND_VEC = { x: Math.SQRT1_2, z: -Math.SQRT1_2 }

export function windAt(t: number): { knots: number; gust: number; dir: 'NE'; vec: { x: number; z: number } } {
  const gust = 1 + 0.1 * Math.sin((2 * Math.PI * t) / 7)
  return { knots: 11 * gust, gust, dir: 'NE', vec: WIND_VEC }
}
