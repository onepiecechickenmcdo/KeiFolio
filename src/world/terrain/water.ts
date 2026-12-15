import * as THREE from 'three'
import { clock } from '../core/clock.ts'
import { U } from '../core/palette.ts'
import { SLAB } from '../core/sites.ts'
import type { WorldCtx } from '../core/types.ts'
import type { ShoreField } from './shoreField.ts'

const NOISE = `
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y); }
`

const vert = `
varying vec2 vW;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
uniform mat4 uToSrc; // identity on the island; a cut maps its flying frame back to the island so the pattern matches
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vec4 s = uToSrc * w;
  vW = s.xz;
  vP = s.xyz;
  vN = normalize(mat3(uToSrc) * mat3(modelMatrix) * normal);
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * w;
}`

// One program for the sea top, the cut sides and the stream ribbons (uMode picks the branch),
// so the world pays for a single water program.
const frag = `
uniform float uMode;
uniform sampler2D uShore;
uniform float uTime;
uniform vec2 uWind;
uniform vec3 uSea;
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform vec3 uFront;
uniform vec3 uBack;
uniform float uSpeed;
uniform float uFall;
uniform float uAux;
varying vec2 vW;
varying vec3 vP;
varying vec3 vN;
varying vec2 vUv;
${NOISE}
// One stroke per kept cell, scrolled by the wind.
float dashes(vec2 p, float cell, float keep, float len, float seed) {
  vec2 g = p / cell;
  vec2 id = floor(g);
  vec2 f = fract(g);
  float r = wHash(id + seed);
  if (r > keep) return 0.0;
  vec2 c = vec2(0.3 + 0.4 * wHash(id + seed + 1.7), 0.3 + 0.4 * wHash(id + seed + 3.1));
  vec2 q = (f - c) * cell;
  float x = q.x / len;
  float y = q.y - 0.14 * sin(x * 7.0);
  return step(abs(x), 0.5) * (1.0 - smoothstep(0.07, 0.17, abs(y)));
}

vec3 seaColor() {
  vec2 uv = vW / ${SLAB.size.toFixed(1)} + 0.5;
  float s = texture2D(uShore, uv).r * 16.0;
  float n = wNoise(vW * 0.12);
  vec3 col = mix(uShallow, uSea, smoothstep(1.5, 9.0, s + 1.6 * (n - 0.5)));
  float px = max(fwidth(s), 0.02);
  float foam = 0.0;
  for (int k = 0; k < 3; k++) {
    float p = fract(uTime / 7.0 + float(k) / 3.0);
    float f;
    if (p < 0.78) { float x = 1.0 - p / 0.78; f = 9.0 * x * x * x; }
    else f = 1.6 * (p - 0.78) / 0.22;
    f += 0.6 * (wNoise(vW * 0.15 + uTime * 0.05 + float(k) * 9.0) - 0.5) * min(1.0, f * 0.5);
    float wd = px * (0.8 + 1.0 * smoothstep(0.55, 0.78, p));
    float a = 1.0 - smoothstep(wd * 0.6, wd * 1.2, abs(s - f));
    float env = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.8, 1.0, p));
    float gap = step(0.3, wNoise(vW * 0.5 + float(k) * 7.3));
    foam = max(foam, a * env * gap);
  }
  foam = max(foam, 0.55 * (1.0 - smoothstep(0.08, 0.38, s)) * step(0.001, s));
  vec2 wp = vW - uWind * uTime * 0.3;
  float far = smoothstep(4.0, 7.0, s);
  float d = max(dashes(wp, 9.0, 0.24, 1.9, 0.0), dashes(wp + 17.0, 5.0, 0.1, 1.1, 5.0)) * far;
  col = mix(col, uFoam, max(foam, d * 0.9));
  return col;
}
vec3 sideColor() {
  vec3 col = vN.z > 0.5 ? uFront : uBack;
  float along = vP.x + vP.z;
  float line = 0.0;
  for (int i = 0; i < 2; i++) {
    float y = -1.5 - float(i) * 1.7 + 0.25 * sin(along * 0.35 + float(i) * 2.1 + uTime * 0.8);
    float w = max(fwidth(vP.y), 0.001);
    line = max(line, 1.0 - smoothstep(0.6 * w, 1.5 * w, abs(vP.y - y)));
  }
  col = mix(col, uFoam, line * 0.55);
  return col;
}
vec3 riverColor() {
  float u = vUv.x;
  float v = vUv.y - uSpeed * uTime;
  float edge = smoothstep(0.34, 0.5, abs(u - 0.5));
  float cell = floor(v * 1.1 + floor(u * 4.0) * 3.7);
  float streak = step(0.62 - 0.2 * uFall, wHash(vec2(floor(u * 5.0), cell))) * step(0.3, fract(v * 1.1));
  float body = mix(0.0, 0.55, uFall) + streak * 0.8;
  // waterfall: bright vertical streaks with a speed ripple, and a foam skirt where it lands (uAux = s where it starts)
  if (uFall > 0.5) {
    float k = wHash(vec2(floor(u * 9.0), floor(v * 0.7 + floor(u * 9.0) * 1.7)));
    body = 0.3 + 0.55 * step(0.45, k) + 0.15 * step(0.8, wHash(vec2(floor(u * 5.0), floor(v * 2.3))));
    body = max(body, smoothstep(uAux, uAux + 1.3, vUv.y) * (0.75 + 0.25 * step(0.5, wHash(vec2(floor(u * 7.0), floor(uTime * 6.0))))));
  }
  return mix(uShallow, uFoam, clamp(max(edge, body), 0.0, 1.0));
}
void main() {
  vec3 col = uMode < 0.5 ? seaColor() : (uMode < 1.5 ? sideColor() : riverColor());
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`

/** Shared water material factory: mode 0 sea top, 1 cut side, 2 stream ribbon. */
export function waterMaterial(ctx: WorldCtx, shore: ShoreField, mode: number, speed = 0, fall = 0, aux = 0, toSrc: { value: THREE.Matrix4 } = { value: new THREE.Matrix4() }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMode: { value: mode },
      uShore: { value: shore.texture },
      uTime: clock.uTime,
      uWind: { value: ctx.wind.dir },
      uSea: U.sea,
      uShallow: U.seaShallow,
      uFoam: U.foam,
      uFront: U.seaCutFront,
      uBack: U.seaCut,
      uSpeed: { value: speed },
      uFall: { value: fall },
      uAux: { value: aux },
      uToSrc: toSrc,
    },
    vertexShader: vert,
    fragmentShader: frag,
    polygonOffset: mode === 2,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
}

export function buildSea(ctx: WorldCtx, shore: ShoreField): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(SLAB.size, SLAB.size).rotateX(-Math.PI / 2), waterMaterial(ctx, shore, 0))
  mesh.name = 'sea'
  mesh.receiveShadow = false
  return mesh
}

/** Four water-coloured cut sides, y 0 to -waterDepth, two drifting light lines. */
export function buildWaterSides(ctx: WorldCtx, shore: ShoreField): THREE.Mesh {
  const { size, waterDepth } = SLAB
  const h = size / 2
  const g = new THREE.BufferGeometry()
  const pos: number[] = []
  const nor: number[] = []
  const quad = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number) => {
    // a -> b along the face, viewed from outside the face runs right to left
    const v = [
      [ax, 0, az], [bx, 0, bz], [bx, -waterDepth, bz],
      [ax, 0, az], [bx, -waterDepth, bz], [ax, -waterDepth, az],
    ]
    for (const p of v) {
      pos.push(...p)
      nor.push(nx, 0, nz)
    }
  }
  quad(h, h, -h, h, 0, 1) // +z
  quad(h, -h, h, h, 1, 0) // +x
  quad(-h, h, -h, -h, -1, 0) // -x
  quad(-h, -h, h, -h, 0, -1) // -z
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  const mat = waterMaterial(ctx, shore, 1)
  const m = new THREE.Mesh(g, mat)
  m.name = 'water-sides'
  m.frustumCulled = false
  return m
}
