import * as THREE from 'three'
import { store } from '../core/store.ts'
import type { ShellId, StructureHandle } from '../core/types.ts'
import { boxCorners, DEG, fitBox, lerpView, project } from './frame.ts'
import type { Rect, V3, View } from './frame.ts'
import { createOrbit } from './orbit.ts'
import { INSPECT_LAYER, INSPECT_THIN, MASK_LAYER } from './pipeline.ts'
import { timeline } from './timeline.ts'
import type { TimelineState } from './timeline.ts'

export const ZOOM_MAX = 8 // from the whole plate (1) to a small prop; also capped at MAX_PX_PER_M below
const MAX_PX_PER_M = 160
const KEY_PAN = 90 // px per arrow press
const KEY_TURN = 12 // deg per Q/E press
const KEY_TILT = 6


export interface InspectDeps {
  /** the 5 structures and the summit figure ('girl') */
  handles: Map<string, Omit<StructureHandle, 'id'>>
  baseY: (id: string) => number
  siteYaw: (id: string) => number
  sitePos: (id: string) => V3
  worldView: () => View
  box: () => Rect
  viewportH: () => number
  reduced: () => boolean
  /** called when a close finishes; `external` opens (the résumé flight) leave focus to the caller */
  focusMirror: (id: string, external: boolean) => void
  /** a logo (shell) is inspected: the world places a camera-facing copy and hides the original; null when it cannot */
  shellOpen?: (id: ShellId) => { root: THREE.Object3D; bounds: THREE.Box3 } | null
  shellClose?: (id: ShellId) => void
  /** the environment cut under a target (key: structure id, 'girl' or `shell:<id>`): attaches it and returns world points to frame with the target */
  cutOpen?: (key: string) => V3[]
  cutClose?: (key: string) => void
}

/** inspect always opens from the same 3/4 front view, 20 deg above the horizon, whatever the world pitch is */
export const INSPECT_EL = 20 * DEG
export const SHELL_MAX_H = 0.3 // a flat logo is capped at this share of the viewport height

export function createInspect(d: InspectDeps) {
  let kind: 'open' | 'close' | null = null
  let target: string | null = null // a structure id or 'girl'
  let external = false
  let shell: ShellId | null = null
  let shellRoot: THREE.Object3D | null = null
  let startMs = 0
  let state: TimelineState | null = null
  let pendingClose = false
  let inspectedSent = false
  let base: View | null = null
  // the same damped orbit as the island: free yaw, pitch 10..80 deg, eased drag, inertia and zoom
  let orb = createOrbit({ az: 0, el: INSPECT_EL / DEG }, true)
  let radius = 1 // px: the plate's reach from the view target at the fitted scale; the pan limit grows with zoom
  const saved = new Map<THREE.Object3D, number>()

  const swapLayers = (root: THREE.Object3D, on: boolean) => {
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      if (on) {
        const mask = m.layers.mask
        if (!(mask & 3)) return
        saved.set(m, mask & ~(1 << MASK_LAYER)) // never bring the hover outline back on close: it would stay lit while another is hovered
        m.layers.mask = (mask & 1 ? 1 << INSPECT_LAYER : 0) | (mask & 2 ? 1 << INSPECT_THIN : 0)
      } else if (saved.has(m)) {
        m.layers.mask = saved.get(m)!
        saved.delete(m)
      }
    })
  }

  const withRadius = (v: View, pts: V3[]): View => {
    radius = Math.max(1, ...pts.map((p) => Math.hypot(project(v, p)[0] - v.cx, project(v, p)[1] - v.cy)))
    return v
  }
  /** a pan stays inside the plate: the view target may drift from its fitted spot by the plate's reach at this zoom */
  const clamp = (ox: number, oy: number, z: number): [number, number] => {
    const m = radius * z
    const r = Math.hypot(ox, oy)
    return r > m ? [(ox * m) / r, (oy * m) / r] : [ox, oy]
  }
  const zmax = () => Math.min(ZOOM_MAX, Math.max(1, MAX_PX_PER_M / Math.max(1e-6, base?.scale ?? 1)))

  const computeBase = (id: string): View => {
    const h = d.handles.get(id)!
    const wv = d.worldView()
    const sp = d.sitePos(id)
    const yawS = d.siteYaw(id)
    const c = Math.cos(yawS)
    const s = Math.sin(yawS)
    const y0 = d.baseY(id)
    const pts: V3[] = boxCorners([h.bounds.min.x, h.bounds.min.y, h.bounds.min.z], [h.bounds.max.x, h.bounds.max.y, h.bounds.max.z]).map(
      (p): V3 => [sp[0] + p[0] * c + p[2] * s, y0 + p[1], sp[2] - p[0] * s + p[2] * c],
    )
    // the girl is framed on herself (her faces must read); the block of soil under her may run off the screen
    const cut = d.cutOpen?.(id) ?? [] // also builds the block of land under the subject
    if (id !== 'girl') pts.push(...cut)
    const sum = pts.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]], [0, 0, 0])
    const centre: V3 = [sum[0] / pts.length, sum[1] / pts.length, sum[2] / pts.length]
    const box = d.box()
    return withRadius(fitBox(wv.az + h.inspectView.yaw, INSPECT_EL, centre, pts, box, 0.48 * d.viewportH()), pts)
  }

  const computeShellBase = (root: THREE.Object3D, bounds: THREE.Box3): View => {
    const wv = d.worldView()
    root.updateMatrixWorld(true)
    const pts: V3[] = boxCorners([bounds.min.x, bounds.min.y, bounds.min.z], [bounds.max.x, bounds.max.y, bounds.max.z]).map((p) => {
      const v = new THREE.Vector3(...p).applyMatrix4(root.matrixWorld)
      return [v.x, v.y, v.z] as V3
    })
    pts.push(...(d.cutOpen?.(`shell:${shell}`) ?? []))
    const c = root.getWorldPosition(new THREE.Vector3())
    return withRadius(fitBox(wv.az, INSPECT_EL, [c.x, c.y, c.z], pts, d.box(), SHELL_MAX_H * d.viewportH()), pts)
  }

  const apply = (s: TimelineState) => {
    const prev = state
    state = s
    if (!target && !shell) return
    const h = target ? d.handles.get(target)! : null
    if (kind === 'open') {
      if (s.phase !== prev?.phase) store.set({ phase: s.phase })
      if (s.inspected && !inspectedSent) {
        inspectedSent = true
        h?.setInspected(true, d.reduced())
      }
    } else if (kind === 'close' && s.done) {
      const sid = shell
      swapLayers(h ? h.root : shellRoot!, false)
      const focusId: string = target ?? `shell:${sid}`
      kind = null
      target = null
      shell = null
      shellRoot = null
      base = null
      if (sid) d.shellClose?.(sid)
      d.cutClose?.(focusId)
      const ext = external
      external = false
      store.set({ phase: 'idle', target: null, shell: null, figure: null })
      d.focusMirror(focusId, ext)
    }
  }

  const resetDrag = () => {
    orb = createOrbit({ az: 0, el: INSPECT_EL / DEG }, true)
  }

  return {
    get active() {
      return kind !== null
    },
    get target() {
      return target
    },
    get state() {
      return state
    },
    get dragEnabled() {
      return kind === 'open' && !!state?.dragEnabled
    },
    /** lift (metres) applied on top of the site for this structure */
    liftFor(id: string) {
      return id === target && state ? state.lift : 0
    },
    open(id: string, nowMs: number, ext = false) {
      if (kind !== null || !d.handles.has(id)) return
      external = ext
      kind = 'open'
      target = id
      startMs = nowMs
      pendingClose = false
      inspectedSent = false
      resetDrag()
      base = computeBase(id)
      const h = d.handles.get(id)!
      swapLayers(h.root, true)
      store.set(id === 'girl' || id === 'bottle' ? { phase: 'opening', target: null, shell: null, figure: id, hover: null } : { phase: 'opening', target: id as never, shell: null, figure: null, hover: null })
      apply(timeline('open', 0, d.reduced()))
    },
    openShell(id: ShellId, nowMs: number) {
      if (kind !== null || !d.shellOpen) return
      const p = d.shellOpen(id)
      if (!p) return
      kind = 'open'
      shell = id
      shellRoot = p.root
      startMs = nowMs
      pendingClose = false
      inspectedSent = true // nothing to switch on a logo
      resetDrag()
      base = computeShellBase(p.root, p.bounds)
      swapLayers(p.root, true)
      store.set({ phase: 'opening', target: null, shell: id, hover: null })
      apply(timeline('open', 0, d.reduced()))
    },
    get shellOpened() {
      return shell
    },
    close(nowMs: number) {
      if (kind === 'close' || kind === null || !(target || shell)) return
      if (state && state.phase === 'opening') {
        pendingClose = true
        return
      }
      kind = 'close'
      startMs = nowMs
      const h = target ? d.handles.get(target)! : null
      store.set({ phase: 'closing' })
      h?.setInspected(false, d.reduced())
      apply(timeline('close', 0, d.reduced()))
    },
    update(nowMs: number, dt: number): boolean {
      if (kind === null) return false
      apply(timeline(kind, nowMs - startMs, d.reduced()))
      if (pendingClose && kind === 'open' && state?.phase === 'open') {
        pendingClose = false
        this.close(nowMs)
      }
      orb.step(dt, d.reduced())
      return true
    },
    /** snap the spring-back (reduced motion) */
    snap() {
      orb.step(0, true)
    },
    /** view of the inspect camera for the current frame, or null */
    fgView(): View | null {
      if (!base || !state) return null
      const b: View = {
        ...base,
        az: base.az + orb.az * DEG,
        el: orb.el * DEG,
        scale: base.scale * orb.zoom,
        cx: base.cx + orb.ox,
        cy: base.cy + orb.oy,
      }
      return lerpView(d.worldView(), b, state.flight)
    },
    drag(dx: number, dy: number) {
      if (!this.dragEnabled) return
      orb.drag(dx, dy)
    },
    release() {
      orb.release()
    },
    /** wheel or pinch: zoom about the screen point (px, py); the view centre when none is given */
    zoomBy(ratio: number, px?: number, py?: number) {
      if (!this.dragEnabled || !base) return
      const rx = px === undefined ? 0 : px - base.cx
      const ry = py === undefined ? 0 : py - base.cy
      orb.zoomAt(ratio, rx, ry, clamp, zmax())
    },
    /** right-drag, shift-drag, two-finger drag: the content follows the pointer, held inside the plate */
    pan(dx: number, dy: number) {
      if (!this.dragEnabled) return
      orb.pan(dx, dy, clamp)
    },
    /** back to the opening view (R key or the panel button) */
    resetView() {
      if (!this.dragEnabled) return
      orb.reset()
    },
    /** keys, as in the world: arrows and WASD pan, Q/E turn, PageUp/PageDown tilt, + / - zoom, R resets. Returns true when handled. */
    key(e: { key: string }): boolean {
      if (!this.dragEnabled) return false
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const red = d.reduced()
      switch (k) {
        case 'ArrowLeft': case 'a': this.pan(KEY_PAN, 0); break
        case 'ArrowRight': case 'd': this.pan(-KEY_PAN, 0); break
        case 'ArrowUp': case 'w': this.pan(0, KEY_PAN); break
        case 'ArrowDown': case 's': this.pan(0, -KEY_PAN); break
        case 'q': orb.kick(KEY_TURN, 0, red); break
        case 'e': orb.kick(-KEY_TURN, 0, red); break
        case 'PageUp': orb.kick(0, KEY_TILT, red); break
        case 'PageDown': orb.kick(0, -KEY_TILT, red); break
        case '+': case '=': this.zoomBy(1.15); break
        case '-': case '_': this.zoomBy(1 / 1.15); break
        case 'r': this.resetView(); break
        default: return false
      }
      return true
    },
  }
}
