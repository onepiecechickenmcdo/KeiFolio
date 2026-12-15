import { Color } from 'three'

// The only file (besides globals.css and generated content/shells.ts) allowed to hold colour literals.
export const DAY = {
  ground: '#dde7eb',
  ink: '#1d2730',
  inkMid: '#4f5d67',
  inkSoft: '#6f7c85',
  accent: '#ff5a36',
  sea: '#3d9bd6',
  seaShallow: '#62b3e3',
  seaCutFront: '#3b7ca7',
  seaCut: '#356d93',
  foam: '#ffffff',
  sand: '#ebd8a1',
  sandWet: '#cdb98a',
  path: '#d9c38f',
  grass: '#a7c36e',
  grassShade: '#98b863',
  soil: '#a2764f',
  soilShade: '#725640',
  rock: '#9c8a72',
  rockLight: '#b5a48a',
  rockDark: '#7d6e5b',
  trunk: '#7c5a3a',
  wood: '#a0784f',
  woodLight: '#c49a6c',
  leaf: '#3f7a3a',
  leafLight: '#5a9a48',
  bush: '#4f8a3f',
  red: '#b63f36',
  hull: '#f2f2ee',
  cabinShade: '#c9cfd3',
  canvasWhite: '#f4efe4',
  sail: '#efe6d2',
  boatGreen: '#2d5b3f',
  metal: '#8d979e',
  mustard: '#e2b13c',
  teal: '#2f8f8a',
  concrete: '#d6d3cb',
  starfish: '#e07a4f',
  shellA: '#f4e9e1',
  shellB: '#f2c9b8',
  shellC: '#e9d6c4',
  skinA: '#e8b894',
  skinB: '#c68e64',
  skinC: '#8d5a3c',
  shadow: '#8796a0',
  smoke: '#eef1f2',
  lamp: '#ffb347',
  // summit figure (owner addition); appended so existing aPal indices stay stable
  skinD: '#d9a582',
  hair: '#6b1d2a',
  hairShade: '#4e1420',
  tee: '#f6f3ec',
  denim: '#a9c4dc',
  denimShade: '#8fadc9',
  shoe: '#f7f7f4',
  flagRed: '#c8323b',
  check: '#b8222e',
  checkLine: '#fff0f0',
} as const

export type ColorKey = keyof typeof DAY
export type PaletteMap = Record<ColorKey, string>

/** Stable order: the index of a key is its `aPal` vertex attribute value. */
export const PALETTE_KEYS = Object.keys(DAY) as ColorKey[]
export const PALETTE_SIZE = 64
/** Shadow tone = hi tone times this (two-tone toon ramp). */
export const LO_FACTOR = 0.62

if (PALETTE_KEYS.length > PALETTE_SIZE) throw new Error('palette exceeds 64 entries')

const hiArr: Color[] = []
const loArr: Color[] = []
for (let i = 0; i < PALETTE_SIZE; i++) {
  const hex = DAY[PALETTE_KEYS[i] ?? 'ground']
  hiArr.push(new Color(hex))
  loArr.push(new Color(hex).multiplyScalar(LO_FACTOR))
}

/** Shared per-key uniforms (hi tone). Same Color instances as `uPalHi.value`. */
export const U = {} as Record<ColorKey, { value: Color }>
/** Shared per-key uniforms (lo tone). */
export const ULo = {} as Record<ColorKey, { value: Color }>
PALETTE_KEYS.forEach((k, i) => {
  U[k] = { value: hiArr[i] }
  ULo[k] = { value: loArr[i] }
})

/** 64-entry uniform arrays read by `toonPal` materials. */
export const uPalHi = { value: hiArr }
export const uPalLo = { value: loArr }

const tmp = new Color()

/** Lerp every colour toward `p` by `t` (1 = jump). Night mode later passes a second map. */
export function setPalette(p: Partial<PaletteMap>, t = 1): void {
  for (const k of PALETTE_KEYS) {
    const target = p[k]
    if (target === undefined) continue
    U[k].value.lerp(tmp.set(target), t)
    ULo[k].value.copy(U[k].value).multiplyScalar(LO_FACTOR)
  }
}
