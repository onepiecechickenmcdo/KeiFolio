import * as THREE from 'three'
import type { FigureHandle, Site, WorldCtx } from '../core/types.ts'
import { Kit, makeHandle } from './kit.ts'

// Toy-world scale: about twice a real bottle, so it reads from the world view.
const L = 0.9

/** A message in a bottle washed up on the dry sand: opens the contact panel. */
export function buildBottle(ctx: WorldCtx, site: Site): FigureHandle {
  void site
  const k = new Kit(ctx)
  const rock = k.dyn('rock')
  // lying along local x, half sunk in the sand
  k.cyl('glass', 'leafLight', 0.13 * L, 0.13 * L, 0.62 * L, 0, 0.11 * L, 0, 10, { rot: [0, 0, Math.PI / 2] })
  k.cyl('shoulder', 'leafLight', 0.06 * L, 0.13 * L, 0.12 * L, 0.37 * L, 0.11 * L, 0, 10, { rot: [0, 0, -Math.PI / 2] })
  k.cyl('neck', 'leafLight', 0.05 * L, 0.055 * L, 0.18 * L, 0.52 * L, 0.11 * L, 0, 8, { rot: [0, 0, -Math.PI / 2] })
  k.cyl('cork', 'trunk', 0.045 * L, 0.05 * L, 0.07 * L, 0.64 * L, 0.11 * L, 0, 8, { rot: [0, 0, -Math.PI / 2] })
  k.cyl('note', 'canvasWhite', 0.07 * L, 0.07 * L, 0.42 * L, -0.03 * L, 0.11 * L, 0, 8, { rot: [0, 0, Math.PI / 2] })
  k.box('note string', 'red', 0.03 * L, 0.15 * L, 0.15 * L, 0.05 * L, 0.11 * L, 0)
  k.end()
  k.finish()

  const still = ctx.reducedMotion
  const update = (t: number): void => {
    // the tide nudges it: a slow rock and a small roll
    rock.rotation.x = still ? 0 : Math.sin(t * 0.9) * 0.12
    rock.rotation.y = still ? 0 : Math.sin(t * 0.37) * 0.05
  }
  update(0)
  const h = makeHandle(k, {
    id: 'bottle' as never,
    update,
    setInspected: () => {},
    inspectView: { yaw: 0.5, pitch: 0.3 },
    extra: new THREE.Box3(new THREE.Vector3(-0.8, 0, -0.8), new THREE.Vector3(0.8, 0.9, 0.8)), // a bigger target than the bottle itself
  })
  return h as unknown as FigureHandle
}
