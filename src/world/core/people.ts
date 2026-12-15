import * as THREE from 'three'
import { PALETTE_KEYS } from './palette.ts'
import type { ColorKey } from './palette.ts'
import { concatGeometries } from './materials.ts'
import type { MaterialKit } from './types.ts'

export type Pose = 'stand' | 'sit' | 'lie' | 'walk' | 'armUp'
export type ShirtKey = 'red' | 'sea' | 'mustard' | 'canvasWhite' | 'teal' | 'ink'
export type SkinKey = 'skinA' | 'skinB' | 'skinC'
export const SHIRTS: readonly ShirtKey[] = ['red', 'sea', 'mustard', 'canvasWhite', 'teal', 'ink']
export const SKINS: readonly SkinKey[] = ['skinA', 'skinB', 'skinC']
const TROUSERS: ColorKey = 'inkMid'

/** Standing height in metres. */
export const PERSON_HEIGHT = 1.7
const HIP_Y = 0.8
const LEG_LEN = 0.8
const ARM_LEN = 0.56
const SHOULDER_Y = 1.42

// Shared geometries (about 108 tris per person).
const bodyGeo = new THREE.CylinderGeometry(0.2, 0.17, 0.64, 6).translate(0, HIP_Y + 0.32, 0)
const headGeo = new THREE.IcosahedronGeometry(0.135, 0).translate(0, 1.565, 0)
const legGeo = new THREE.CylinderGeometry(0.075, 0.06, LEG_LEN, 4).translate(0, -LEG_LEN / 2, 0) // pivot at the hip
const armGeo = new THREE.CylinderGeometry(0.052, 0.045, ARM_LEN, 4).translate(0, -ARM_LEN / 2, 0) // pivot at the shoulder

export interface PersonOpts {
  pose?: Pose
  shirt?: ShirtKey
  skin?: SkinKey
  /** walk pose: leg swing in radians (arms swing the other way) */
  swing?: number
  /** name for the manifest; default 'person' */
  name?: string
}

/**
 * One low-poly person facing local +z, feet at y = 0 (seat contact for `sit`, floor for `lie`).
 * Meshes use toon materials and are tagged, so `bakeStatic` merges them.
 */
export function createPerson(mats: MaterialKit, opts: PersonOpts = {}): THREE.Group {
  const { pose = 'stand', shirt = 'red', skin = 'skinA', swing = 0.35, name = 'person' } = opts
  const g = new THREE.Group()
  g.userData.prop = name
  const hip = new THREE.Group()
  g.add(hip)
  const add = (geo: THREE.BufferGeometry, key: ColorKey, parent: THREE.Object3D, x = 0, y = 0): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mats.toon(key))
    m.position.set(x, y, 0)
    m.castShadow = false
    parent.add(m)
    return m
  }
  // In 'sit' the hips drop to seat height and the legs go forward; in 'lie' the whole body rotates onto its back.
  add(bodyGeo, shirt, hip)
  add(headGeo, skin, hip)
  const legL = new THREE.Group()
  const legR = new THREE.Group()
  legL.position.set(-0.1, HIP_Y, 0)
  legR.position.set(0.1, HIP_Y, 0)
  add(legGeo, TROUSERS, legL)
  add(legGeo, TROUSERS, legR)
  const armL = new THREE.Group()
  const armR = new THREE.Group()
  armL.position.set(-0.27, SHOULDER_Y, 0)
  armR.position.set(0.27, SHOULDER_Y, 0)
  add(armGeo, skin, armL)
  add(armGeo, skin, armR)
  hip.add(legL, legR, armL, armR)
  armL.rotation.z = -0.1
  armR.rotation.z = 0.1

  switch (pose) {
    case 'walk':
      legL.rotation.x = swing
      legR.rotation.x = -swing
      armL.rotation.x = -swing * 0.8
      armR.rotation.x = swing * 0.8
      break
    case 'armUp':
      armR.rotation.z = 2.8
      break
    case 'sit':
      hip.position.y = -0.36
      legL.rotation.x = legR.rotation.x = -Math.PI / 2
      armL.rotation.x = armR.rotation.x = -0.5
      break
    case 'lie':
      hip.position.y = 0.19 // body radius above the floor
      hip.rotation.x = -Math.PI / 2 // head toward -z, face up
      break
    default:
      break
  }
  return g
}

export interface PersonSpec {
  x: number
  y: number
  z: number
  yaw: number
  shirt: ShirtKey
  skin: SkinKey
}

export interface PeopleInstanced {
  root: THREE.Group
  count: number
  /** move person i; `swing` is the leg angle in radians */
  set(i: number, x: number, y: number, z: number, yaw: number, swing?: number): void
  /** call once per frame after set() */
  commit(): void
  dispose(): void
}

/**
 * Walkers: one InstancedMesh per distinct shirt x skin (torso: body, head, arms) plus one for all legs.
 * Draw calls = distinct combos + 1, so keep the combos few.
 */
export function peopleInstanced(mats: MaterialKit, list: PersonSpec[]): PeopleInstanced {
  const root = new THREE.Group()
  const mat = mats.toonPal()
  const pal = (k: ColorKey) => PALETTE_KEYS.indexOf(k)
  const groups = new Map<string, { shirt: ShirtKey; skin: SkinKey; people: number[] }>()
  list.forEach((p, i) => {
    const id = `${p.shirt}|${p.skin}`
    const g = groups.get(id) ?? { shirt: p.shirt, skin: p.skin, people: [] }
    g.people.push(i)
    groups.set(id, g)
  })
  const armsPose = (sign: number) => new THREE.Matrix4().makeTranslation(sign * 0.27, SHOULDER_Y, 0).multiply(new THREE.Matrix4().makeRotationZ(sign * 0.1))
  const torsoOf = (shirt: ShirtKey, skin: SkinKey) =>
    concatGeometries([
      { geo: bodyGeo.clone(), pal: pal(shirt) },
      { geo: headGeo.clone(), pal: pal(skin) },
      { geo: armGeo.clone().applyMatrix4(armsPose(-1)), pal: pal(skin) },
      { geo: armGeo.clone().applyMatrix4(armsPose(1)), pal: pal(skin) },
    ])
  const legsMesh = new THREE.InstancedMesh(concatGeometries([{ geo: legGeo.clone(), pal: pal(TROUSERS) }]), mat, list.length * 2)
  legsMesh.frustumCulled = false
  root.add(legsMesh)
  const slot: { mesh: THREE.InstancedMesh; index: number }[] = new Array(list.length)
  for (const g of groups.values()) {
    const mesh = new THREE.InstancedMesh(torsoOf(g.shirt, g.skin), mat, g.people.length)
    mesh.frustumCulled = false
    root.add(mesh)
    g.people.forEach((p, index) => (slot[p] = { mesh, index }))
  }

  const base = new THREE.Matrix4()
  const m = new THREE.Matrix4()
  const rx = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const one = new THREE.Vector3(1, 1, 1)
  const pos = new THREE.Vector3()
  const api: PeopleInstanced = {
    root,
    count: list.length,
    set(i, x, y, z, yaw, swing = 0) {
      base.compose(pos.set(x, y, z), q.setFromAxisAngle(up, yaw), one)
      slot[i].mesh.setMatrixAt(slot[i].index, base)
      for (const side of [-1, 1]) {
        rx.makeRotationX(side * swing)
        m.copy(base).multiply(new THREE.Matrix4().makeTranslation(side * 0.1, HIP_Y, 0)).multiply(rx)
        legsMesh.setMatrixAt(i * 2 + (side < 0 ? 0 : 1), m)
      }
    },
    commit() {
      legsMesh.instanceMatrix.needsUpdate = true
      for (const g of groups.values()) slot[g.people[0]].mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      root.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
    },
  }
  list.forEach((p, i) => api.set(i, p.x, p.y, p.z, p.yaw))
  api.commit()
  return api
}
