import * as THREE from 'three'
import { clock } from '../core/clock.ts'
import { mats } from '../core/materials.ts'
import type { WorldCtx } from '../core/types.ts'
import { createGround } from './heightfield.ts'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Node-side world context for tests. */
export function fakeCtx(): WorldCtx {
  return {
    ground: createGround(),
    mats,
    uTime: clock.uTime,
    wind: { dir: new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2), speed: 0.3 },
    reducedMotion: false,
    mode: 'world',
    onTick() {},
    rng: mulberry32,
  }
}
