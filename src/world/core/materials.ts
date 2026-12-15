import * as THREE from 'three'
import { PALETTE_KEYS, U, ULo, uPalHi, uPalLo } from './palette.ts'
import type { ColorKey } from './palette.ts'
import { clock, WIND_VEC } from './clock.ts'
import { NO_OUTLINE } from './layers.ts'
import type { MaterialKit, WindOpts } from './types.ts'

// Lighting contract with the engine: no AmbientLight. Key light intensity = PI * 0.70, fill = PI * 0.20,
// so `uAmbient + directDiffuse` is the lum the ramp reads. The ramp: mix(lo, hi, smoothstep(0.26, 1.0, lum)).
export const uAmbient = { value: 0.34 }
export const uWindDir = { value: new THREE.Vector2(WIND_VEC.x, WIND_VEC.z) }
const uTime = clock.uTime

/** Wind used by palette-indexed meshes (palms, bushes, flags baked via bakeStatic). */
export const PAL_WIND: WindOpts = { amp: 0.18, freq: 1.1, height: 4 }

const windKey = (w?: WindOpts) => (w ? `w${w.amp}/${w.freq}/${w.height}` : '')

function windCode(w: WindOpts): string {
  const h = (n: number) => n.toFixed(4)
  return `{
  float wk = clamp(position.y / ${h(w.height)}, 0.0, 1.0);
  transformed.xz += uWindDir * (${h(w.amp)} * wk * wk * sin(uTime * ${h(w.freq)} + aPhase));
}`
}

interface Cfg {
  pal: boolean
  wind?: WindOpts
}

function patchVertex(shader: { vertexShader: string }, cfg: Cfg): void {
  const attrs = (cfg.pal ? 'attribute float aPal;\nattribute float aShade;\nvarying float vPal;\nvarying float vShade;\n' : '') +
    (cfg.wind ? 'attribute float aPhase;\nuniform float uTime;\nuniform vec2 uWindDir;\n' : '')
  const body = (cfg.pal ? 'vPal = aPal;\nvShade = aShade;\n' : '') + (cfg.wind ? windCode(cfg.wind) : '')
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${attrs}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`)
}

function patchFragment(shader: { fragmentShader: string }, cfg: Cfg): void {
  const decl = cfg.pal
    ? 'uniform vec3 uPalHi[64];\nuniform vec3 uPalLo[64];\nvarying float vPal;\nvarying float vShade;\n'
    : 'uniform vec3 uHi;\nuniform vec3 uLo;\nuniform float uEmis;\n'
  const pick = cfg.pal
    ? 'int pi = int(vPal + 0.5);\nvec3 hi = uPalHi[pi] * (1.0 + vShade);\nvec3 lo = uPalLo[pi] * (1.0 + vShade);\n'
    : 'vec3 hi = uHi;\nvec3 lo = uLo;\n'
  const ramp =
    `{\n${pick}float lum = uAmbient + (reflectedLight.directDiffuse.r + reflectedLight.directDiffuse.g + reflectedLight.directDiffuse.b) / 3.0;\n` +
    `outgoingLight = mix(lo, hi, smoothstep(0.26, 1.0, lum));\n${cfg.pal ? '' : 'outgoingLight = mix(outgoingLight, hi, uEmis);\n'}}\n`
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uAmbient;\n${decl}`)
    .replace('#include <opaque_fragment>', `${ramp}#include <opaque_fragment>`)
}

function make(cfg: Cfg, cacheKey: string, userData: Record<string, unknown>, side: THREE.Side | undefined, setUniforms: (u: Record<string, THREE.IUniform>) => void): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ flatShading: true, side: side ?? THREE.FrontSide })
  m.userData = userData
  m.customProgramCacheKey = () => cacheKey
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uAmbient = uAmbient
    if (cfg.wind) {
      shader.uniforms.uTime = uTime
      shader.uniforms.uWindDir = uWindDir
    }
    setUniforms(shader.uniforms)
    patchVertex(shader, cfg)
    patchFragment(shader, cfg)
  }
  return m
}

const toonCache = new Map<string, THREE.Material>()
const palCache = new Map<string, THREE.Material>()
const twinCache = new Map<string, THREE.Material>()

export function toon(key: ColorKey, opts: { side?: THREE.Side; wind?: WindOpts; emissive?: number } = {}): THREE.Material {
  const emissive = opts.emissive ?? 0
  const id = `${key}|${opts.side ?? 0}|${windKey(opts.wind)}|${emissive}`
  let m = toonCache.get(id)
  if (!m) {
    const cfg: Cfg = { pal: false, wind: opts.wind }
    m = make(cfg, `toon${windKey(opts.wind)}`, { kind: 'toon', key, wind: opts.wind }, opts.side, (u) => {
      u.uHi = U[key]
      u.uLo = ULo[key]
      u.uEmis = { value: emissive }
    })
    toonCache.set(id, m)
  }
  return m
}

/**
 * Palette-indexed ramp. Geometry needs an `aPal` attribute (index into PALETTE_KEYS); `aShade` (additive
 * brightness, about +-0.04) and `aPhase` (wind) are optional and default to 0.
 * `swash: true` returns a fresh, uncached material with its own program, so the terrain can wrap
 * `onBeforeCompile` (and `customProgramCacheKey`) without leaking into shared materials.
 */
export function toonPal(opts: { wind?: boolean; swash?: boolean } = {}): THREE.Material {
  const wind = opts.wind ? PAL_WIND : undefined
  const swash = opts.swash === true
  const id = `${windKey(wind)}${swash ? 's' : ''}`
  let m = swash ? undefined : palCache.get(id)
  if (!m) {
    m = make({ pal: true, wind }, `pal${windKey(wind)}${swash ? '|swash' : ''}`, { kind: 'pal', wind }, THREE.FrontSide, (u) => {
      u.uPalHi = uPalHi
      u.uPalLo = uPalLo
    })
    if (!swash) palCache.set(id, m)
  }
  return m
}

const plainNormal = new THREE.MeshNormalMaterial({ flatShading: true })

/** Material for the outline normal pass; follows the same vertex motion as `m`. */
export function normalTwin(m: THREE.Material): THREE.Material {
  const wind = m.userData.wind as WindOpts | undefined
  if (!wind) return plainNormal
  const id = windKey(wind)
  let t = twinCache.get(id)
  if (!t) {
    const mat = new THREE.MeshNormalMaterial({ flatShading: true })
    mat.customProgramCacheKey = () => `normal${id}`
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime
      shader.uniforms.uWindDir = uWindDir
      patchVertex(shader, { pal: false, wind })
    }
    t = mat
    twinCache.set(id, t)
  }
  return t
}

export const mats: MaterialKit = { toon, toonPal, normalTwin }

/** Adds an `aPal` attribute painting the whole geometry with one palette key. */
export function paintGeometry(geo: THREE.BufferGeometry, key: ColorKey): THREE.BufferGeometry {
  const n = geo.getAttribute('position').count
  geo.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(n).fill(PALETTE_KEYS.indexOf(key)), 1))
  return geo
}

/** Concatenates geometries (already in the target space) into one non-indexed geometry with aPal/aShade/aPhase. */
export function concatGeometries(parts: { geo: THREE.BufferGeometry; pal?: number }[]): THREE.BufferGeometry {
  const flat = parts.map((p) => {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    return { g, pal: p.pal ?? 0 }
  })
  const total = flat.reduce((s, p) => s + p.g.getAttribute('position').count, 0)
  const pos = new Float32Array(total * 3)
  const nor = new Float32Array(total * 3)
  const pal = new Float32Array(total)
  const shade = new Float32Array(total)
  const phase = new Float32Array(total)
  let o = 0
  for (const { g, pal: pi } of flat) {
    const n = g.getAttribute('position').count
    pos.set(g.getAttribute('position').array, o * 3)
    nor.set(g.getAttribute('normal').array, o * 3)
    const ap = g.getAttribute('aPal')
    const as = g.getAttribute('aShade')
    const ah = g.getAttribute('aPhase')
    if (ap) pal.set(ap.array, o)
    else pal.fill(pi, o, o + n)
    if (as) shade.set(as.array, o)
    if (ah) phase.set(ah.array, o)
    o += n
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  out.setAttribute('aPal', new THREE.BufferAttribute(pal, 1))
  out.setAttribute('aShade', new THREE.BufferAttribute(shade, 1))
  out.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  out.computeBoundingSphere()
  out.computeBoundingBox()
  return out
}

/**
 * Bakes a group's static toon meshes into at most 4 palette-indexed meshes
 * (wind or not) x (outline layer or NO_OUTLINE), in the group's local space.
 * Before merging it records every `userData.part` / `userData.prop` name in `root.userData.manifest`.
 * Skipped: userData.dynamic (and its subtree), instanced meshes, meshes whose material is not a toon material.
 */
export function bakeStatic(root: THREE.Group): void {
  root.updateMatrixWorld(true)
  const parts = new Set<string>(root.userData.manifest?.parts ?? [])
  const props = new Set<string>(root.userData.manifest?.props ?? [])
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const buckets = new Map<string, { wind: boolean; noOutline: boolean; items: { geo: THREE.BufferGeometry; pal: number }[] }>()
  const sources: THREE.Mesh[] = []

  const visit = (o: THREE.Object3D, dynamic: boolean): void => {
    if (typeof o.userData.part === 'string') parts.add(o.userData.part)
    if (typeof o.userData.prop === 'string') props.add(o.userData.prop)
    const dyn = dynamic || o.userData.dynamic === true
    const mesh = o as THREE.Mesh
    if (mesh.isMesh && !dyn && !(mesh as THREE.InstancedMesh).isInstancedMesh && !Array.isArray(mesh.material)) {
      const ud = mesh.material.userData
      if (ud.kind === 'toon' || ud.kind === 'pal') {
        const wind = !!ud.wind
        const noOutline = mesh.layers.isEnabled(NO_OUTLINE)
        const id = `${wind}|${noOutline}`
        let b = buckets.get(id)
        if (!b) buckets.set(id, (b = { wind, noOutline, items: [] }))
        const geo = mesh.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld))
        b.items.push({ geo, pal: ud.kind === 'toon' ? PALETTE_KEYS.indexOf(ud.key as ColorKey) : 0 })
        sources.push(mesh)
      }
    }
    for (const c of o.children) visit(c, dyn)
  }
  visit(root, false)

  for (const m of sources) m.removeFromParent()
  for (const b of buckets.values()) {
    const mesh = new THREE.Mesh(concatGeometries(b.items), toonPal({ wind: b.wind }))
    mesh.name = `baked${b.wind ? '-wind' : ''}${b.noOutline ? '-thin' : ''}`
    if (b.noOutline) mesh.layers.set(NO_OUTLINE)
    else mesh.castShadow = true
    mesh.receiveShadow = true
    if (b.wind) mesh.userData.normalMat = normalTwin(mesh.material as THREE.Material)
    mesh.userData.baked = true
    root.add(mesh)
  }
  root.userData.manifest = { parts: [...parts], props: [...props] }
}
