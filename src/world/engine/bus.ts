// Tiny channel between the engine and the DOM mirror (positions only; state goes through the store).
import type { TargetId } from '../core/types.ts'

export interface PxRect {
  x: number
  y: number
  w: number
  h: number
  /** structures: where the project tag hangs (top centre of the structure) and whether terrain hides it */
  ax?: number
  ay?: number
  hidden?: boolean
}

export const bus = {
  /** projected CSS-px box of a structure or shell under the world camera, or null while loading */
  project: null as ((id: TargetId) => PxRect | null) | null,
  listeners: new Set<() => void>(),
  /** the DOM mirror sets this to learn when the camera moved */
  emit() {
    this.listeners.forEach((fn) => fn())
  },
}
