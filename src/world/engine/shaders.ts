export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

/**
 * Ink outline from the colour pass depth texture alone (no normal pass): silhouettes from the depth Laplacian,
 * creases from the angle between forward- and backward-difference surface normals.
 */
export const OUTLINE_FRAG = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform vec3 uInk;
uniform float uInkA;
uniform float uNear;
uniform float uFar;
uniform float uStepM; // metres covered by one texel step in the view plane
uniform float uDepthThr;
uniform sampler2D tMask; // hovered or focused structure, white on black
uniform float uMaskOn;
uniform float uMaskPx; // ring radius in texels
uniform vec3 uHi;
varying vec2 vUv;
float lin(vec2 uv) { return uNear + texture2D(tDepth, uv).x * (uFar - uNear); }
void main() {
  vec4 c = texture2D(tColor, vUv);
  float d0 = lin(vUv);
  float dR = lin(vUv + vec2(uTexel.x, 0.0));
  float dL = lin(vUv - vec2(uTexel.x, 0.0));
  float dU = lin(vUv + vec2(0.0, uTexel.y));
  float dD = lin(vUv - vec2(0.0, uTexel.y));
  float lap = dR + dL + dU + dD - 4.0 * d0;
  float crease = 0.0;
  float T = uStepM * 4.0;
  if (abs(dR - d0) < T && abs(d0 - dL) < T && abs(dU - d0) < T && abs(d0 - dD) < T) {
    vec3 nF = normalize(vec3(-(dR - d0) / uStepM, -(dU - d0) / uStepM, -1.0));
    vec3 nB = normalize(vec3(-(d0 - dL) / uStepM, -(d0 - dD) / uStepM, -1.0));
    crease = smoothstep(0.55, 0.3, dot(nF, nB));
  }
  float e = max(smoothstep(uDepthThr, uDepthThr * 1.6, lap), crease) * uInkA;
  vec3 rgb = mix(c.rgb, uInk, e);
  if (uMaskOn > 0.5) {
    float m0 = texture2D(tMask, vUv).r;
    float ring = 0.0;
    for (int i = 0; i < 12; i++) {
      float a = float(i) * 0.5235988;
      vec2 o = vec2(cos(a), sin(a)) * uTexel * uMaskPx;
      ring = max(ring, texture2D(tMask, vUv + o).r);
      ring = max(ring, texture2D(tMask, vUv + o * 0.5).r);
    }
    rgb = mix(rgb, uHi, ring * (1.0 - m0));
    e = max(e, ring * (1.0 - m0));
  }
  gl_FragColor = vec4(rgb, max(c.a, e));
  #include <colorspace_fragment>
}`

export const BLUR_FRAG = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec4 s = texture2D(tSrc, vUv) * 0.2270270;
  s += (texture2D(tSrc, vUv + uStep) + texture2D(tSrc, vUv - uStep)) * 0.1945946;
  s += (texture2D(tSrc, vUv + uStep * 2.0) + texture2D(tSrc, vUv - uStep * 2.0)) * 0.1216216;
  s += (texture2D(tSrc, vUv + uStep * 3.0) + texture2D(tSrc, vUv - uStep * 3.0)) * 0.0540541;
  s += (texture2D(tSrc, vUv + uStep * 4.0) + texture2D(tSrc, vUv - uStep * 4.0)) * 0.0162162;
  gl_FragColor = s;
  #include <colorspace_fragment>
}`

/** bg = dim(mix(world, blurred world)); the inspected structure sits on top. */
export const FINAL_FRAG = /* glsl */ `
uniform sampler2D tWorld;
uniform sampler2D tBlur;
uniform sampler2D tFg;
uniform vec3 uGround;
uniform float uBlur;
uniform float uDim;
varying vec2 vUv;
void main() {
  vec3 bg = mix(texture2D(tWorld, vUv).rgb, texture2D(tBlur, vUv).rgb, uBlur);
  bg = mix(bg, uGround, uDim);
  vec4 f = texture2D(tFg, vUv);
  gl_FragColor = vec4(f.rgb + bg * (1.0 - f.a), 1.0);
  #include <colorspace_fragment>
}`
