import * as THREE from 'three'
import { clock } from '../core/clock.ts'
import { PALETTE_KEYS, U, ULo } from '../core/palette.ts'
import { SITES } from '../core/sites.ts'
import type { ColorKey } from '../core/palette.ts'
import type { Ground, MaterialKit } from '../core/types.ts'
import { gullyness, LOOKOUT, pathDistance, streamDistance } from './heightfield.ts'
import { hash2, smooth, vnoise } from './noise.ts'
import type { ShoreField } from './shoreField.ts'

const P = (k: ColorKey) => PALETTE_KEYS.indexOf(k)

export const TERRAIN_BOX = { x0: -46, x1: 48, z0: -44, z1: 40, cell: 1.3 }

/** Faceted terrain: non-indexed, every face one palette colour, +-4% value jitter. */
export interface TerrainGrid {
  nx: number
  nz: number
  /** world x, z of grid vertex (i, j) */
  at(i: number, j: number): [number, number]
}

const BOX_GRID = (): TerrainGrid => {
  const { x0, x1, z0, z1, cell } = TERRAIN_BOX
  const nx = Math.ceil((x1 - x0) / cell)
  const nz = Math.ceil((z1 - z0) / cell)
  return {
    nx,
    nz,
    at(i, j) {
      const edge = i === 0 || j === 0 || i === nx || j === nz
      return [x0 + i * cell + (edge ? 0 : (hash2(i, j, 1) - 0.5) * 0.5), z0 + j * cell + (edge ? 0 : (hash2(i, j, 2) - 0.5) * 0.5)]
    },
  }
}

export function buildTerrainGeometry(ground: Ground, grid: TerrainGrid = BOX_GRID()): THREE.BufferGeometry {
  const { nx, nz } = grid
  const vx = new Float32Array((nx + 1) * (nz + 1))
  const vz = new Float32Array((nx + 1) * (nz + 1))
  const vy = new Float32Array((nx + 1) * (nz + 1))
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const k = j * (nx + 1) + i
      ;[vx[k], vz[k]] = grid.at(i, j)
      vy[k] = ground.heightAt(vx[k], vz[k])
    }
  const pos: number[] = []
  const pal: number[] = []
  const shade: number[] = []
  const tri = (a: number, b: number, c: number, seed: number) => {
    const ya = vy[a]
    const yb = vy[b]
    const yc = vy[c]
    if (Math.max(ya, yb, yc) < -0.03) return
    // winding so the face normal points up
    const ax = vx[b] - vx[a]
    const ay = yb - ya
    const az = vz[b] - vz[a]
    const bx = vx[c] - vx[a]
    const by = yc - ya
    const bz = vz[c] - vz[a]
    let nxn = ay * bz - az * by
    let nyn = az * bx - ax * bz
    let nzn = ax * by - ay * bx
    const p = a
    let q = b
    let r = c
    if (nyn < 0) {
      ;[q, r] = [r, q]
      nxn = -nxn
      nyn = -nyn
      nzn = -nzn
    }
    const l = Math.hypot(nxn, nyn, nzn) || 1
    const ny = nyn / l
    const cx = (vx[a] + vx[b] + vx[c]) / 3
    const cz = (vz[a] + vz[b] + vz[c]) / 3
    const cy = (ya + yb + yc) / 3
    const toward = (-nxn * 0.33 + nzn * 0.47) / l // against the key light => rockDark on steep faces
    pal.push(...[faceKey(ground, cx, cz, cy, ny, toward, seed)].map(P).flatMap((v) => [v, v, v]))
    const sh = (hash2(seed, 7, 3) - 0.5) * 0.08
    shade.push(sh, sh, sh)
    for (const v of [p, q, r]) pos.push(vx[v], vy[v], vz[v])
  }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i
      const b = a + 1
      const c = a + nx + 1
      const d = c + 1
      const seed = i * 977 + j * 131
      if (hash2(i, j, 5) < 0.5) {
        tri(a, c, b, seed)
        tri(b, c, d, seed + 1)
      } else {
        tri(a, c, d, seed)
        tri(a, d, b, seed + 1)
      }
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(pal), 1))
  g.setAttribute('aShade', new THREE.BufferAttribute(new Float32Array(shade), 1))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  g.computeBoundingBox()
  return g
}

function faceKey(ground: Ground, x: number, z: number, y: number, ny: number, toward: number, seed: number): ColorKey {
  const rnd = hash2(seed, 11, 9)
  const d = ground.shoreDistance(x, z)
  if (ny < 0.74 || y > 20.5) {
    if (y > 21 && ny > 0.6) return 'rockLight'
    const patch = vnoise(x / 5, z / 5, 77)
    if (ny > 0.4 && y > 1.5 && gullyness(x, z) > 0.45 && patch > 0.2) return 'grassShade' // moss and scrub in the gullies
    if (y < 6 && gullyness(x, z) > 0.55 && patch > 0.5) return 'rockLight' // scree fans at the foot of the ravines
    return toward > 0.4 ? 'rockDark' : ny > 0.5 ? (patch < 0.3 ? 'rock' : patch > 0.8 ? 'rockDark' : 'rockLight') : 'rock'
  }
  if (streamDistance(x, z) < 1.0) return 'rock'
  const pd = pathDistance(x, z)
  if (pd < 1.1) return 'path'
  if (pd < 1.5 && rnd < 0.5) return 'soil'
  if (y > 4) {
    const wet = gullyness(x, z)
    if (y > 20 && ny > 0.9) return 'rockLight'
    if (ny > 0.9) return wet > 0.35 || y < 8 ? (rnd < 0.6 ? 'grass' : 'grassShade') : rnd < 0.45 ? 'soil' : 'grassShade' // ridges are barer
    if (wet > 0.5 && ny > 0.8) return rnd < 0.5 ? 'grass' : 'grassShade' // gullies stay green on moderate slopes
  }
  const dune = Math.hypot(x - SITES.weather.x, z - SITES.weather.z) < SITES.weather.footprint + 3.5
  if (dune && y < 3) return d < 11 ? 'sand' : 'grass'
  if (y < 0.12) return 'sandWet'
  if (y < 0.5) return rnd < 0.9 ? 'sand' : 'grass'
  if (y > 0.8) return rnd < 0.5 ? 'grass' : 'grassShade'
  return rnd < smooth(0.5, 0.8, y) ? (rnd < 0.5 ? 'grass' : 'grassShade') : 'sand'
}

/** Terrain material: palette ramp plus swash (wet sand, foam lace) and cliff strata lines. */
export function terrainMaterial(mats: MaterialKit, shore: ShoreField, toSrc: { value: THREE.Matrix4 } = { value: new THREE.Matrix4() }): THREE.Material {
  const m = mats.toonPal({ swash: true }) as THREE.MeshLambertMaterial
  const base = m.onBeforeCompile
  const baseKey = m.customProgramCacheKey.bind(m)
  m.customProgramCacheKey = () => `${baseKey()}|terrain`
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer)
    shader.uniforms.uShore = { value: shore.texture }
    shader.uniforms.uToSrc = toSrc
    shader.uniforms.uTimeT = clock.uTime
    shader.uniforms.uWetHi = U.sandWet
    shader.uniforms.uWetLo = ULo.sandWet
    shader.uniforms.uFoamC = U.foam
    shader.uniforms.uStrataHi = U.rockDark
    shader.uniforms.uStrataLo = ULo.rockDark
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nuniform mat4 uToSrc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (uToSrc * modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWP;
uniform sampler2D uShore;
uniform float uTimeT;
uniform vec3 uWetHi;
uniform vec3 uWetLo;
uniform vec3 uFoamC;
uniform vec3 uStrataHi;
uniform vec3 uStrataLo;
float tHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float tNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(tHash(i), tHash(i + vec2(1.0, 0.0)), f.x), mix(tHash(i + vec2(0.0, 1.0)), tHash(i + vec2(1.0, 1.0)), f.x), f.y); }`,
      )
      .replace(
        'outgoingLight = mix(lo, hi, smoothstep(0.26, 1.0, lum));',
        `float ramp = smoothstep(0.26, 1.0, lum);
outgoingLight = mix(lo, hi, ramp);
vec3 faceN = normalize(cross(dFdx(vWP), dFdy(vWP)));
if (vWP.y < 0.7) {
  float landD = texture2D(uShore, vWP.xz / 120.0 + 0.5).g * 4.0;
  float q = fract(uTimeT / 7.0 - 0.0637);
  float run = q < 0.5 ? 1.6 * sin(6.2832 * q) : 0.0;
  float wet = max(run, 1.6 * exp(-(q < 0.25 ? q + 0.75 : q - 0.25) * 2.3333));
  float w = (1.0 - smoothstep(wet * 0.8, wet, landD)) * step(0.001, wet);
  float base = 1.0 - smoothstep(0.2, 0.55, landD);
  vec3 wetCol = mix(uWetLo, uWetHi, ramp);
  outgoingLight = mix(outgoingLight, wetCol, max(w * 0.85, base * 0.6));
  float lace = (1.0 - smoothstep(0.0, 1.4 * fwidth(landD) + 0.02, abs(landD - run))) * step(0.15, run) * step(0.35, tNoise(vWP.xz * 1.7 + uTimeT * 0.05));
  outgoingLight = mix(outgoingLight, uFoamC, lace * 0.9);
}
float steep = 1.0 - smoothstep(0.15, 0.4, abs(faceN.y));
float sf = vWP.y / 1.5 + 3.0 * tNoise(vWP.xz * 0.22);
float brk = step(0.62, tNoise(vec2(vWP.x + vWP.z, vWP.y * 0.7) * 0.45 + 7.0));
float sline = 1.0 - smoothstep(0.4, 1.4, abs(fract(sf + 0.5) - 0.5) / max(fwidth(sf), 0.0001));
vec3 strataCol = mix(uStrataLo, uStrataHi, ramp);
outgoingLight = mix(outgoingLight, strataCol, sline * steep * brk * step(1.2, vWP.y) * 0.35);`,
      )
  }
  return m
}

export { LOOKOUT }
