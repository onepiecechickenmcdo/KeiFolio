import type * as THREE from 'three'
import type { ColorKey } from './palette.ts'

export type StructureId = 'ferry' | 'lifeguard' | 'stall' | 'weather' | 'firstaid'
/** Coast order (see content/shells.ts). */
export type ShellId =
  | 'python' | 'typescript' | 'dotnet' | 'dart' | 'flutter' | 'fastapi' | 'react'
  | 'nextjs' | 'threejs' | 'git' | 'githubactions' | 'blender'
export type TargetId = StructureId | FigureId | `shell:${ShellId}`
/** Values accepted by ?solo= */
export type SoloId = StructureId | 'shells' | 'girl'
/** Owner addition: the figure on the summit, inspectable like a structure but not a project. */
export type FigureId = 'girl' | 'bottle'

export interface Ground {
  size: number // slab side, 120
  heightAt(x: number, z: number): number // terrain surface y (may be < 0 under the sea)
  shoreDistance(x: number, z: number): number // signed metres, + inland, - at sea
}

export interface Tick {
  (t: number, dt: number): void
}

export interface WindOpts {
  amp: number
  freq: number
  height: number
}

export interface MaterialKit {
  toon(key: ColorKey, opts?: { side?: THREE.Side; wind?: WindOpts; emissive?: number }): THREE.Material
  /** Palette-indexed ramp: geometry carries `aPal` (+ optional `aShade`, `aPhase`). */
  toonPal(opts?: { wind?: boolean; swash?: boolean }): THREE.Material
  normalTwin(m: THREE.Material): THREE.Material
}

export interface WorldCtx {
  ground: Ground
  mats: MaterialKit
  uTime: { value: number }
  wind: { dir: THREE.Vector2; speed: number } // m/s, updated by the clock each frame
  reducedMotion: boolean
  mode: 'world' | 'solo'
  onTick(fn: Tick): void
  rng(seed: number): () => number // seeded mulberry32; no Math.random in builders
}

/** `footprint` is the zone radius r that holds the structure and all its props. */
export interface Site {
  x: number
  z: number
  yaw: number
  footprint: number
}

export interface StructureHandle {
  id: StructureId
  root: THREE.Group // origin = ground contact at the site centre, local +z = front; placed by the engine
  hitbox: THREE.Object3D // invisible proxy, local to root; engine moves it to Layers.PICK
  height: number // bounding height in metres
  bounds: THREE.Box3 // local, docked pose; inspect fit and solo framing use it, never live geometry
  inspectView: { yaw: number; pitch: number } // preferred 3/4 pose in radians relative to camera
  update: Tick // per-frame motion
  setInspected(on: boolean, instant?: boolean): void
  dispose(): void
}

/** Same contract as StructureHandle, for the summit figure. */
export type FigureHandle = Omit<StructureHandle, 'id'> & {
  id: FigureId
  /** clicked again while in close-up: the girl plays one of her reactions */
  poke?(): void
}

export interface StructureModule {
  id: StructureId
  build(ctx: WorldCtx, site: Site): StructureHandle
}

export interface ShellsHandle {
  root: THREE.Group // world space
  items: { id: ShellId; label: string; position: THREE.Vector3; hitbox: THREE.Object3D }[]
  update: Tick
  setActive(id: ShellId | null): void
  /** Owner change: logos are inspectable. A standalone copy of one logo (local origin at its centre) for the engine to fly, with its local bounds. */
  inspectPiece(id: ShellId): { root: THREE.Group; bounds: THREE.Box3 }
  /** Hide or show that logo in the merged beach mesh while its copy is out. */
  setHidden(id: ShellId, hidden: boolean): void
  dispose(): void
}

export interface EnvironmentHandle {
  root: THREE.Group // terrain, slab, sea, rocks, stream, vegetation, life
  update: Tick
  counts: Record<string, number>
  dispose(): void
}

export interface WorldApi {
  open(id: StructureId): void
  close(): void
  dispose(): void
}
