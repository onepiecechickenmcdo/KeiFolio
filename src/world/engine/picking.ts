import * as THREE from 'three'
import { PICK } from '../core/layers.ts'
import type { TargetId } from '../core/types.ts'

export interface PickEntry {
  object: THREE.Object3D
  id: TargetId
}

/** Raycast over invisible hit proxies (layer PICK only; the render cameras never enable it). */
export function createPicker(entries: PickEntry[]) {
  const byObject = new Map<THREE.Object3D, TargetId>()
  const objects: THREE.Object3D[] = []
  for (const e of entries) {
    e.object.traverse((o) => o.layers.set(PICK))
    byObject.set(e.object, e.id)
    objects.push(e.object)
  }
  const ray = new THREE.Raycaster()
  ray.layers.set(PICK)
  const ndc = new THREE.Vector2()
  const owner = (o: THREE.Object3D | null): TargetId | null => {
    for (let n = o; n; n = n.parent) {
      const id = byObject.get(n)
      if (id) return id
    }
    return null
  }
  return {
    /** px are CSS px from the canvas top-left */
    pick(x: number, y: number, w: number, h: number, cam: THREE.Camera, only?: TargetId): TargetId | null {
      ndc.set((x / w) * 2 - 1, -(y / h) * 2 + 1)
      ray.setFromCamera(ndc, cam)
      const list = only ? objects.filter((o) => byObject.get(o) === only) : objects
      const hits = ray.intersectObjects(list, true)
      return hits.length ? owner(hits[0].object) : null
    },
  }
}
