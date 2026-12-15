import * as THREE from 'three'
import { NO_OUTLINE } from '../core/layers.ts'
import { U } from '../core/palette.ts'
import type { FigureHandle, Site, WorldCtx } from '../core/types.ts'
import { Kit, makeHandle } from './kit.ts'

// Toy-world scale: about twice a real bottle, so it reads from the world view.
const L = 0.9
const AXIS = 0.13 * L // height of the bottle's centre line; it rests on the sand

/** A clear message in a bottle washed up on the sand, a rolled note tied with red string inside: opens the contact panel. */
export function buildBottle(ctx: WorldCtx, site: Site): FigureHandle {
  void site
  const k = new Kit(ctx)
  // a dark patch of wet sand under it, where the last wave reached
  k.cyl('wet sand', 'sandWet', 0.42 * L, 0.46 * L, 0.01, 0.1 * L, 0, 0.04 * L, 12, { thin: true, scale: [1.5, 1, 0.8] })
  const rock = k.dyn('rock')
  // the rolled note, sitting low inside the glass and poking out towards the neck
  k.cyl('note', 'canvasWhite', 0.075 * L, 0.075 * L, 0.5 * L, -0.24 * L, AXIS - 0.035 * L, 0, 10, { rot: [0, 0, -Math.PI / 2] })
  k.ring('note string', 'red', 0.078 * L, 0.012 * L, 0.02 * L, AXIS - 0.035 * L, 0, 0, Math.PI * 2, { rot: [0, Math.PI / 2, 0], thin: true })
  // cork and the thick glass lip under it
  k.cyl('cork', 'trunk', 0.052 * L, 0.048 * L, 0.1 * L, 0.6 * L, AXIS, 0, 8, { rot: [0, 0, -Math.PI / 2] })
  k.ring('lip', 'cabinShade', 0.056 * L, 0.012 * L, 0.6 * L, AXIS, 0, 0, Math.PI * 2, { rot: [0, Math.PI / 2, 0], thin: true })
  // sand stuck to the glass
  for (const [x, z] of [[-0.2, 0.11], [0.05, 0.12], [0.18, -0.1], [-0.05, -0.12], [0.3, 0.06], [0.45, 0.03]] as const)
    k.ball('sand grain', 'sandWet', 0.012 * L, x * L, AXIS + 0.09 * L, z * L, 0, { thin: true })
  k.end()
  k.finish()

  // Clear glass: one see-through lathe, added after the bake so it keeps its own material.
  const profile = [[0, 0], [0.12, 0.004], [0.135, 0.03], [0.135, 0.5], [0.11, 0.59], [0.065, 0.66], [0.055, 0.8], [0.06, 0.84], [0, 0.84]].map(
    ([r, y]) => new THREE.Vector2(r * L, y * L),
  )
  const geo = new THREE.LatheGeometry(profile, 16).translate(0, -0.3 * L, 0).rotateZ(-Math.PI / 2)
  const glassMat = new THREE.MeshBasicMaterial({ color: U.seaShallow.value, transparent: true, opacity: 0.28, depthWrite: false })
  const glass = new THREE.Mesh(geo, glassMat)
  glass.position.y = AXIS
  glass.layers.set(NO_OUTLINE)
  glass.renderOrder = 2
  // the bright streak of light along the top of the glass
  const shine = new THREE.Mesh(
    new THREE.BoxGeometry(0.46 * L, 0.012 * L, 0.03 * L),
    new THREE.MeshBasicMaterial({ color: U.foam.value, transparent: true, opacity: 0.85, depthWrite: false }),
  )
  shine.position.set(-0.02 * L, AXIS + 0.128 * L, -0.045 * L)
  shine.layers.set(NO_OUTLINE)
  shine.renderOrder = 3
  rock.add(glass, shine)

  const still = ctx.reducedMotion
  const update = (t: number): void => {
    // the tide nudges it: a slow roll and a small turn
    rock.rotation.x = still ? 0 : Math.sin(t * 0.9) * 0.1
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
