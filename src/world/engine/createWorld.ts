import * as THREE from 'three'
import { advance, clock, FROZEN_T, windAt, WIND_VEC } from '../core/clock.ts'
import { NO_OUTLINE, PICK, WORLD } from '../core/layers.ts'
import { leftPanelBox, STRIP_H, inspectBox } from '../core/layout.ts'
import { mats, uWindDir } from '../core/materials.ts'
import { U } from '../core/palette.ts'
import { BOTTLE_SITE, GIRL_SITE, SITES, SLAB } from '../core/sites.ts'
import { buildBottle } from '../structures/bottle.ts'
import { createFlatGround } from '../core/ground-stub.ts'
import { store } from '../core/store.ts'
import type { EnvironmentHandle, FigureHandle, FigureId, Site, ShellsHandle, StructureHandle, ShellId, StructureId, TargetId, Tick, WorldApi, WorldCtx } from '../core/types.ts'
import { createGround } from '../terrain/heightfield.ts'
import { buildCut, buildEnvironment } from '../terrain/index.ts'
import * as structuresMod from '../structures/index.ts'
import { STRUCTURES, buildFurniture, buildShells } from '../structures/index.ts'

// the summit figure is built by structures/girl.ts; code against FigureHandle until it is exported
const buildGirl = (structuresMod as unknown as { buildGirl?: (ctx: WorldCtx, site: Site) => FigureHandle }).buildGirl
// A's environment cut (terrain, water and slab sides of one rectangle); guarded until terrain/index.ts exports it
const LOGO_K = 2.2 // an inspected logo is drawn this much bigger so it reads on its sand tile
const siteOf = (id: string): Site => (id === 'girl' ? GIRL_SITE : id === 'bottle' ? BOTTLE_SITE : SITES[id as StructureId])
import { bus } from './bus.ts'
import type { PxRect } from './bus.ts'
import { basis, boxCorners, DEG, extents, fitWorld, frustum, project, restLocal, siteToWorld, terrainOccludes } from './frame.ts'
import type { V3, View } from './frame.ts'
import { createInspect, INSPECT_EL } from './inspect.ts'
import { createOrbit, attachPointer, Z_MAX } from './orbit.ts'
import { createPicker } from './picking.ts'
import { TAG_ANCHOR } from './tagAnchors.ts'
import { createPipeline, INSPECT_LAYER, MASK_LAYER } from './pipeline.ts'

const PIXEL_CAP = 3.7e6
const MAX_PX_PER_M = 32
const ISLAND_HALF = 46 // the island spans about 84 x 78 m inside the 120 m slab
const SLAB_DEPTH = SLAB.waterDepth + SLAB.soilDepth
const SLAB_TARGET: V3 = [0, -SLAB_DEPTH / 2, 0] // the same target fitWorld uses
const SLAB_CORNERS = boxCorners([-SLAB.size / 2, -SLAB_DEPTH, -SLAB.size / 2], [SLAB.size / 2, 0, SLAB.size / 2])
const SOLO_EL = 30 * DEG
const SOLO_TURN_S = 40

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pause = () => new Promise<void>((r) => setTimeout(r, 0))

function applyView(cam: THREE.OrthographicCamera, v: View, w: number, h: number): void {
  const sa = Math.sin(v.az)
  const ca = Math.cos(v.az)
  const se = Math.sin(v.el)
  const ce = Math.cos(v.el)
  cam.position.set(v.target[0] + sa * ce * 250, v.target[1] + se * 250, v.target[2] + ca * ce * 250)
  cam.lookAt(v.target[0], v.target[1], v.target[2])
  const f = frustum(v, w, h)
  cam.left = f.left
  cam.right = f.right
  cam.top = f.top
  cam.bottom = f.bottom
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld(true)
}

export function createWorld(canvas: HTMLCanvasElement): WorldApi {
  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  } catch {
    store.set({ failed: true })
    return { open() {}, close() {}, dispose() {} }
  }
  const ui0 = store.get()
  const solo = ui0.solo
  const wantStats = typeof location !== 'undefined' && new URLSearchParams(location.search).has('stats')
  let disposed = false
  let reduced = ui0.reducedMotion
  let lossCount = 0
  let lost = false

  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.setClearColor(U.ground.value)

  const scene = new THREE.Scene()
  const key = new THREE.DirectionalLight(0xffffff, Math.PI * 0.7)
  const ka = -35 * DEG
  const ke = 55 * DEG
  key.position.set(Math.sin(ka) * Math.cos(ke) * 120, Math.sin(ke) * 120, Math.cos(ka) * Math.cos(ke) * 120)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.25
  key.shadow.bias = -0.0005
  const fill = new THREE.DirectionalLight(0xffffff, Math.PI * 0.2)
  fill.position.set(-Math.sin(ka) * 60, 36, -Math.cos(ka) * 60)
  scene.add(key, key.target, fill)
  const setShadowExtent = (r: number) => {
    const c = key.shadow.camera
    c.left = -r
    c.right = r
    c.top = r
    c.bottom = -r
    c.near = 1
    c.far = 300
    c.updateProjectionMatrix()
  }
  setShadowExtent(64)

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600)
  const fgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600)
  const pipeline = createPipeline(renderer, scene, () => store.get().layout === 'phone')
  const orbit = createOrbit()

  const ticks: Tick[] = []
  const tickSet = new Set<Tick>()
  const addTick = (fn: Tick) => {
    if (!tickSet.has(fn)) {
      tickSet.add(fn)
      ticks.push(fn)
    }
  }
  const disposers: (() => void)[] = []
  const handles = new Map<string, StructureHandle | FigureHandle>() // the 5 structures and 'girl'
  let shells: ShellsHandle | null = null
  let envCounts: Record<string, number> = {}
  const buildMs: Record<string, number> = {}

  // ---------------------------------------------------------------- sizing and views
  let cssW = 1
  let cssH = 1
  let scaleCap = 2
  let scale = 1
  let fit: { scale: number; cx: number; yMid: number; dy: number } | null = null
  let soloFit: { scale: number; cx: number; v0: number; v1: number; target: V3; el: number; az0: number | null } | null = null
  let soloAz = 45 * DEG
  let shellAz = 12 * DEG // set from the row's long axis
  let lastSig = ''
  let zoomFade = -1
  let compassDeg = NaN

  /** the unzoomed world view (fit at the current angles) and the slab extents it was made from */
  const baseWorld = () => {
    const az = orbit.az * DEG
    const el = orbit.el * DEG
    const f = fit ?? { scale: 4, cx: cssW / 2, yMid: cssH / 2, dy: 0 }
    const e = extents(az, el, SLAB_TARGET, SLAB_CORNERS)
    // the default fit holds at the default view; other angles shrink only as far as the whole slab needs to stay in the margins
    const phone = store.get().layout === 'phone'
    const m = phone ? 16 : 32
    const halfW = Math.min(f.cx, cssW - f.cx) - m
    const availH = cssH - (phone ? STRIP_H + 16 : 32) - (phone ? 48 : 32) - 2 * Math.abs(f.dy)
    const sH = availH / Math.max(1e-6, e.v1 - e.v0)
    const sW = phone ? Infinity : halfW / Math.max(1e-6, Math.max(-e.u0, e.u1))
    const sc = Math.min(f.scale, sH, sW)
    const v: View = { az, el, target: SLAB_TARGET, scale: sc, cx: f.cx, cy: f.yMid + f.dy + (sc * (e.v0 + e.v1)) / 2 }
    return { v, e }
  }
  /** keeps the zoomed slab covering the viewport (or centred when it is smaller): the offset of the view target in px */
  const clampOffset = (b: ReturnType<typeof baseWorld>, ox: number, oy: number, z: number): [number, number] => {
    const s = b.v.scale * z
    const fit1 = (o: number, lo: number, hi: number) => (lo <= hi ? Math.min(hi, Math.max(lo, o)) : Math.min(lo, Math.max(hi, o))) // zoomed in: cover the viewport; zoomed out: keep the whole slab in view
    return [
      fit1(ox, cssW - (b.v.cx + s * b.e.u1), -(b.v.cx + s * b.e.u0)),
      fit1(oy, cssH - (b.v.cy - s * b.e.v0), -(b.v.cy - s * b.e.v1)),
    ]
  }
  const worldView = (): View => {
    if (soloFit) {
      return { az: soloAz, el: soloFit.el, target: soloFit.target, scale: soloFit.scale, cx: soloFit.cx, cy: cssH / 2 + (soloFit.scale * (soloFit.v0 + soloFit.v1)) / 2 }
    }
    const b = baseWorld()
    const z = orbit.zoom
    if (z === 1 && orbit.ox === 0 && orbit.oy === 0) return b.v
    const [ox, oy] = clampOffset(b, orbit.ox, orbit.oy, z)
    return { ...b.v, scale: b.v.scale * z, cx: b.v.cx + ox, cy: b.v.cy + oy }
  }
  const panWorld = (dx: number, dy: number) => {
    const b = baseWorld()
    orbit.pan(dx, dy, (ox, oy, z) => clampOffset(b, ox, oy, z))
  }
  const zoomWorld = (k: number, px: number, py: number) => {
    const b = baseWorld()
    // far enough in that a 0.8 m token spans about 26 px (32 px per metre), no further
    orbit.zoomAt(k, px - b.v.cx, py - b.v.cy, (ox, oy, z) => clampOffset(b, ox, oy, z), Math.min(Z_MAX, Math.max(1, MAX_PX_PER_M / b.v.scale)))
  }

  const computeFit = () => {
    if (solo) return
    const phone = store.get().layout === 'phone'
    const v = fitWorld(cssW, cssH, 45 * DEG, 30 * DEG, { half: SLAB.size / 2, depth: SLAB_DEPTH }, {
      margin: phone ? 16 : 32,
      top: phone ? STRIP_H + 16 : 32,
      cx: phone ? cssW / 2 : cssW / 2 + 0.06 * cssW,
      avoid: phone ? undefined : leftPanelBox(cssW, cssH),
      bottom: phone ? 48 : 32, // the hint line sits at the bottom on phones
      // phone: fit the island, not the whole slab, to the width; the empty sea corners may crop
      xPts: phone ? boxCorners([-ISLAND_HALF, -SLAB_DEPTH, -ISLAND_HALF], [ISLAND_HALF, 0, ISLAND_HALF]) : undefined,
    })
    const yMid = ((phone ? STRIP_H + 16 : 32) + (cssH - (phone ? 48 : 32))) / 2
    const e = extents(45 * DEG, 30 * DEG, SLAB_TARGET, SLAB_CORNERS)
    fit = { scale: v.scale, cx: v.cx, yMid, dy: v.cy - (yMid + (v.scale * (e.v0 + e.v1)) / 2) }
  }

  const plateExtent: V3[] = []
  const computeSoloFit = () => {
    if (!solo || !plateExtent.length) return
    const bb = new THREE.Box3().setFromPoints(plateExtent.map((p) => new THREE.Vector3(...p)))
    const c = bb.getCenter(new THREE.Vector3())
    const target: V3 = [c.x, c.y, c.z]
    const shellsSolo = solo === 'shells'
    const el = shellsSolo ? 35 * DEG : SOLO_EL
    let U_ = 0
    let v0 = Infinity
    let v1 = -Infinity
    const azs = shellsSolo ? [shellAz] : Array.from({ length: 24 }, (_, i) => (i / 24) * Math.PI * 2)
    for (const a of azs) {
      const e = extents(a, el, target, plateExtent)
      U_ = Math.max(U_, -e.u0, e.u1)
      v0 = Math.min(v0, e.v0)
      v1 = Math.max(v1, e.v1)
    }
    const fillK = shellsSolo ? 0.94 : 0.9 // structures: 10% margin
    const s = Math.min((cssW * fillK) / (2 * U_), (cssH * fillK) / (v1 - v0))
    soloFit = { scale: s, cx: cssW / 2, v0, v1, target, el, az0: shellsSolo ? shellAz : null }
    if (shellsSolo) soloAz = shellAz
  }

  const effectiveScale = () => Math.min(scaleCap, Math.sqrt(PIXEL_CAP / Math.max(1, cssW * cssH)))

  const resize = () => {
    cssW = Math.max(1, canvas.clientWidth || window.innerWidth)
    cssH = Math.max(1, canvas.clientHeight || window.innerHeight)
    const phone = store.get().layout === 'phone'
    scaleCap = Math.min(scaleCap, phone ? 1.5 : 2, Math.max(1, window.devicePixelRatio))
    scale = effectiveScale()
    renderer.setPixelRatio(scale)
    renderer.setSize(cssW, cssH, false)
    pipeline.setSize(cssW, cssH, scale)
    computeFit()
    computeSoloFit()
    lastSig = ''
    requestRender()
  }

  // ---------------------------------------------------------------- render
  let raf = 0
  let onDemand = 0
  let ready = false
  const frameTimes: number[] = []
  let windowStart = 0
  let fps = 0
  let frames = 0
  let frameMs = 0

  const renderNow = () => {
    if (!ready || lost || disposed) return
    frames++
    const wv = worldView()
    applyView(cam, wv, cssW, cssH)
    const fv = inspect?.active ? inspect.fgView() : null
    pipeline.setHalf(!!fv)
    if (fv) applyView(fgCam, fv, cssW, cssH)
    const st = inspect?.state
    pipeline.render({
      camera: cam,
      fgCamera: fv ? fgCam : undefined,
      blur: fv && st ? st.blur : 0,
      dim: fv && st ? st.dim : 0,
      worldScale: wv.scale,
      mask: maskId !== null,
      fgScale: fv ? fv.scale : wv.scale,
    })
  }
  function requestRender() {
    if (!reduced || onDemand || disposed) return
    onDemand = requestAnimationFrame(() => {
      onDemand = 0
      renderNow()
    })
  }

  // ---------------------------------------------------------------- picking and hover
  let picker: ReturnType<typeof createPicker> | null = null
  const hoverLift = new Map<string, number>()
  const HOVER_LIFT = 1.0 // m up and HOVER_FWD m toward the camera on hover or focus
  const HOVER_FWD = 1.6
  let maskId: string | null = null
  /** the hovered or focused structure joins MASK_LAYER so the pipeline outlines it in accent */
  const setMask = (id: string | null) => {
    if (id === maskId) return
    const toggle = (sid: string | null, on: boolean) => {
      handles.get(sid as string)?.root.traverse((o) => {
        if (on && !(o.layers.mask & 3)) return
        if (on) o.layers.enable(MASK_LAYER)
        else o.layers.disable(MASK_LAYER)
      })
    }
    toggle(maskId, false)
    maskId = id
    toggle(id, true)
  }
  const placeStructure = (id: string, f: number) => {
    const hd = handles.get(id)
    if (!hd) return
    const site = siteOf(id)
    const az = worldView().az
    hd.root.position.set(site.x + Math.sin(az) * HOVER_FWD * f, (fy.get(id) ?? 0) + HOVER_LIFT * f + (inspect?.liftFor(id) ?? 0), site.z + Math.cos(az) * HOVER_FWD * f)
  }
  const tight = new Map<StructureId, THREE.Box3>() // world box of the drawn meshes at rest
  const anchors = new Map<StructureId, V3>() // the highest drawn point of each structure: tags hang from it
  const rings = new Map<StructureId, THREE.Mesh>() // quiet accent ring at each project structure's base
  let pointer: { x: number; y: number } | null = null
  let pointerDirty = false
  let shownShell: string | null = null

  const setHover = (id: TargetId | null) => {
    if (store.get().hover !== id) store.set({ hover: id })
  }
  const resolveHover = () => {
    pointerDirty = false
    if (!picker || store.get().phase !== 'idle') return
    if (!pointer) return setHover(null)
    applyView(cam, worldView(), cssW, cssH)
    setHover(picker.pick(pointer.x, pointer.y, cssW, cssH, cam))
  }

  let returnTo: { z: number; ox: number; oy: number } | null = null
  let flightAt = 0 // performance.now() when the résumé flight hands over to the inspect
  const cuts = new Map<string, EnvironmentHandle>() // built on first open, cached per target
  const shellPieces = new Map<string, THREE.Object3D>()
  const baseY = (id: string) => (solo ? 0 : fy.get(id) ?? 0)
  const fy = new Map<string, number>()
  const inspect = solo
    ? null
    : createInspect({
        handles,
        baseY,
        siteYaw: (id) => siteOf(id).yaw,
        sitePos: (id) => [siteOf(id).x, fy.get(id) ?? 0, siteOf(id).z],
        worldView,
        box: () => inspectBox(cssW, cssH, store.get().layout),
        viewportH: () => cssH,
        reduced: () => reduced,
        // after React commits `phase: idle`, which lifts `inert` from the mirror
        shellOpen: (id) => {
          const it = shells?.items.find((i) => i.id === id)
          if (!shells || !it || !ready) return null
          const piece = shells.inspectPiece(id)
          const wv = worldView()
          const dir = basis(wv.az, INSPECT_EL).dir
          // stands upright on the sand, turned to face the camera, its base on the surface
          const sand = Math.max(it.position.y, ctxRef.ground.heightAt(it.position.x, it.position.z))
          piece.root.scale.setScalar(LOGO_K)
          piece.root.position.set(it.position.x, sand + ((piece.bounds.max.y - piece.bounds.min.y) * LOGO_K) / 2 + 0.05, it.position.z)
          piece.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dir[0], dir[2]))
          piece.root.updateMatrixWorld(true)
          scene.add(piece.root)
          shells.setHidden(id, true)
          shellPieces.set(id, piece.root)
          return piece
        },
        shellClose: (id) => {
          const root = shellPieces.get(id)
          if (root) scene.remove(root)
          shellPieces.delete(id)
          shells?.setHidden(id, false)
        },
        cutOpen: (key) => {
          // rectangle in world xz: structures use their tight bounds + 1.5 m, the girl 2.5 m, a logo 2.5 m or more
          let cx = 0
          let cz = 0
          let hx = 0
          let hz = 0
          let parent: THREE.Object3D | null = null
          if (key.startsWith('shell:')) {
            const it = shells?.items.find((i) => `shell:${i.id}` === key)
            if (!it) return []
            const sz = shells!.inspectPiece(it.id).bounds.getSize(new THREE.Vector3())
            const half = Math.max(2.5, (sz.x * LOGO_K) / 2 + 1.2)
            ;[cx, cz, hx, hz] = [it.position.x, it.position.z, half, half]
          } else if (key === 'girl' || key === 'bottle') {
            const fs = siteOf(key)
            ;[cx, cz, hx, hz] = key === 'girl' ? [fs.x, fs.z, 2.3, 2.3] : [fs.x, fs.z, 2.2, 2.2] // the summit is flat out to 2.4 m: a short slab, not a pillar
            parent = handles.get(key)?.root ?? null
          } else {
            const tb = tight.get(key as StructureId)
            if (!tb) return []
            const c0 = tb.getCenter(new THREE.Vector3())
            ;[cx, cz, hx, hz] = [c0.x, c0.z, (tb.max.x - tb.min.x) / 2 + 1.5, (tb.max.z - tb.min.z) / 2 + 1.5]
            parent = handles.get(key)?.root ?? null
          }
          let cut = cuts.get(key)
          if (!cut) {
            cut = buildCut(ctxRef, cx, cz, hx, hz, 0)
            cut.root.traverse((o) => o.layers.set(INSPECT_LAYER)) // drawn in the foreground pass only: the world is untouched
            cuts.set(key, cut)
            disposers.push(cut.dispose)
          }
          const y = ctxRef.ground.heightAt(cx, cz)
          // a structure or the girl carries its cut: the cut sits in the target root's own frame at the REST offset, worked out
          // from the site and rest height (never from where the root happens to be: hover and inspect lift move it); a logo's cut stays in the world
          if (parent) {
            const site = siteOf(key)
            const l = restLocal(site, fy.get(key) ?? 0, [cx, y, cz])
            cut.root.position.set(l[0], l[1], l[2])
            cut.root.rotation.set(0, -site.yaw, 0)
            cut.root.scale.set(1, 1, 1)
            parent.add(cut.root)
          } else {
            cut.root.position.set(cx, y, cz)
            cut.root.rotation.set(0, 0, 0)
            scene.add(cut.root)
          }
          return [[cx - hx, y + 1, cz - hz], [cx + hx, y + 1, cz - hz], [cx - hx, y + 1, cz + hz], [cx + hx, y + 1, cz + hz], [cx - hx, y - 3, cz - hz], [cx + hx, y - 3, cz + hz]] as V3[]
        },
        cutClose: (key) => {
          const cut = cuts.get(key)
          cut?.root.parent?.remove(cut.root)
        },
        focusMirror: (id, ext) => {
          if (ext) {
            // résumé flight: the caller owns focus; the camera eases back to where it was
            if (returnTo) orbit.flyTo(returnTo.z, returnTo.ox, returnTo.oy, 3.5)
            returnTo = null
            if (reduced) {
              orbit.step(0, true)
              requestRender()
            }
            return
          }
          // keyboard users land back on the building; on touch screens that would leave it boxed and named in the hint
          if (!window.matchMedia('(hover: none)').matches) window.setTimeout(() => document.querySelector<HTMLElement>(`[data-mirror="${id}"]`)?.focus({ preventScroll: true }), 0)
        },
      })

  // ---------------------------------------------------------------- stats
  let shellsVisible = 0
  const countShellsVisible = (): number => {
    if (!shells) return 0
    const wv = worldView()
    applyView(cam, wv, cssW, cssH)
    const occluders: THREE.Object3D[] = []
    scene.children.forEach((c) => {
      if (c !== shells!.root && !(c as THREE.Light).isLight) occluders.push(c)
    })
    const ray = new THREE.Raycaster()
    ray.layers.set(WORLD)
    const toCam = cam.position.clone().sub(new THREE.Vector3(...wv.target)).normalize()
    let n = 0
    for (const it of shells.items) {
      const p = it.position.clone()
      const ndc = p.clone().project(cam)
      if (Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) continue
      ray.set(p.clone().addScaledVector(toCam, 0.3), toCam)
      const hit = ray.intersectObjects(occluders, true).find((h) => {
        const m = (h.object as THREE.Mesh).material as THREE.Material | undefined
        return m && !m.transparent
      })
      if (!hit) n++
    }
    return n
  }
  const getStats = () => {
    const s = pipeline.stats
    const c = s.colour ?? { calls: 0, triangles: 0 }
    const noShadow = pipeline.measureNoShadow(cam)
    shellsVisible = countShellsVisible()
    return {
      frames,
      fps: Math.round(fps),
      frameMs: Math.round(frameMs * 10) / 10,
      scale,
      pixelRatio: renderer.getPixelRatio(),
      size: [cssW, cssH],
      programs: renderer.info.programs?.length ?? 0,
      programNames: (renderer.info.programs ?? []).map((p) => `${p.name}:${String(p.cacheKey).slice(0, 60)}`),
      calls: { colour: noShadow.calls, normal: 0, shadow: Math.max(0, c.calls - noShadow.calls), colourWithShadow: c.calls },
      triangles: { colour: noShadow.triangles, normal: 0, shadow: Math.max(0, c.triangles - noShadow.triangles) },
      shellsVisible,
      zoom: orbit.zoom,
      anchorsPx: Object.fromEntries([...anchors].map(([id, a]) => [id, { site: project(worldView(), [siteOf(id).x, fy.get(id) ?? 0, siteOf(id).z]).map(Math.round), anchor: project(worldView(), a).map(Math.round), top: a }])),
      tight: Object.fromEntries([...tight].map(([id, b]) => [id, [b.min.toArray(), b.max.toArray()]])),
      fgView: inspect?.fgView() ?? null,
      bounds: Object.fromEntries([...handles].map(([id, h]) => [id, [h.bounds.min.toArray(), h.bounds.max.toArray(), siteOf(id).x, siteOf(id).z, siteOf(id).yaw]])),
      worldViewNow: worldView(),
      buildMs,
      counts: envCounts,
    }
  }
  let overlay: HTMLDivElement | null = null
  let overlayAt = 0
  if (wantStats) {
    overlay = document.createElement('div')
    overlay.setAttribute('aria-hidden', 'true')
    overlay.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:50;font:11px/1.4 var(--mono);color:var(--ink);background:var(--ground);border:1px solid var(--ink-soft);padding:6px 8px;white-space:pre;pointer-events:none'
    document.body.appendChild(overlay)
  }
  const w = window as unknown as { __island?: { stats: typeof getStats } }
  w.__island = { stats: getStats }

  // ---------------------------------------------------------------- the frame
  let last = 0
  let visible = true
  const hostIO = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => (visible = es[es.length - 1].isIntersecting)) : null
  hostIO?.observe(canvas)

  const step = (now: number, dt: number) => {
    if (!reduced) {
      advance(dt)
      const wd = windAt(clock.t)
      ctxRef.wind.speed = 0.3 * wd.gust
    }
    for (const fn of ticks) fn(clock.t, dt)
    for (const cut of cuts.values()) if (cut.root.parent) cut.update(clock.t, dt) // water of an open inspect plate
    if (solo) {
      if (!reduced && soloFit && soloFit.az0 === null) soloAz = 45 * DEG + ((clock.t % SOLO_TURN_S) / SOLO_TURN_S) * Math.PI * 2
      if (solo === 'shells' && shells) {
        const idx = Math.floor((clock.t / 2) % shells.items.length)
        shells.setActive(reduced ? null : shells.items[idx].id)
      }
      return
    }
    if (orbit.step(dt, reduced)) lastSig = ''
    if (flightAt && now >= flightAt) {
      flightAt = 0
      open('girl', true)
    }
    // the intro panel fades as the camera zooms in: 1 at zoom 1, 0 once 60% of the way to the max zoom
    const zmax = Math.min(Z_MAX, Math.max(1.0001, MAX_PX_PER_M / baseWorld().v.scale))
    const tz = Math.min(1, Math.max(0, (orbit.zoom - 1) / (0.6 * (zmax - 1))))
    const fade = Math.round((1 - tz * tz * (3 - 2 * tz)) * 1000) / 1000
    const root = document.documentElement
    if (fade !== zoomFade) {
      zoomFade = fade
      root.style.setProperty('--zoom-fade', String(fade))
    }
    // the compass needle: where world north (-z) points on screen, clockwise from straight up
    const caz = orbit.az * DEG
    const north = Math.round((Math.atan2(Math.sin(caz), Math.cos(caz) * Math.sin(orbit.el * DEG)) * 180) / Math.PI)
    if (north !== compassDeg) {
      compassDeg = north
      root.style.setProperty('--compass', `${north}deg`)
    }
    if (fade < 0.05) root.dataset.zoomed = '1'
    else if (fade > 0.15) delete root.dataset.zoomed
    if (pointerDirty) resolveHover()
    const h = store.get().hover
    if (shownShell !== (h && h.startsWith('shell:') ? h : null)) {
      shownShell = h && h.startsWith('shell:') ? h : null
      shells?.setActive(shownShell ? (shownShell.slice(6) as never) : null)
    }
    canvas.style.cursor = h ? 'pointer' : ''
    setMask(h && !h.startsWith('shell:') && store.get().phase === 'idle' ? (h as StructureId) : null)
    inspect!.update(now, dt)
    for (const id of handles.keys()) {
      const goal = h === id && store.get().phase === 'idle' ? 1 : 0
      const cur = hoverLift.get(id) ?? 0
      const next = reduced ? goal : cur + (goal - cur) * (1 - Math.exp(-dt / 0.07)) // about 200 ms to settle
      hoverLift.set(id, Math.abs(goal - next) < 0.002 ? goal : next)
      placeStructure(id, hoverLift.get(id) ?? 0)
      const ring = rings.get(id as StructureId)
      if (ring) {
        const on = store.get().phase === 'idle'
        const pulse = reduced ? 0 : Math.sin(clock.t * 2.2)
        const near = Math.min(1, Math.max(0, 2 - orbit.zoom)) // fades out between zoom 1 and 2
        ring.visible = on && near > 0
        ;(ring.material as THREE.MeshBasicMaterial).opacity = (h === id ? 0.7 : 0.2 + 0.07 * pulse) * near
        ring.scale.setScalar(1 + 0.02 * pulse)
      }
    }
    const wv = worldView()
    const sig = `${wv.az.toFixed(4)}|${wv.el.toFixed(4)}|${cssW}|${cssH}|${wv.scale.toFixed(3)}`
    if (sig !== lastSig) {
      lastSig = sig
      bus.emit()
    }
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    if (document.hidden || !visible || lost) {
      last = now
      return
    }
    const raw = now - last
    const dt = Math.min(raw / 1000, 0.05)
    last = now
    step(now, dt)
    renderNow()
    // adaptive resolution: mean raw frame time over 2 s; steps 2 -> 1.5 -> 1, never back up
    frameTimes.push(Math.min(raw, 1000)) // hidden-tab gaps never reach here (last is reset)
    if (frameTimes.length > 1) {
      frameMs = frameMs * 0.9 + raw * 0.1
    }
    if (now - windowStart > 2000) {
      const mean = frameTimes.reduce((a, b) => a + b, 0) / Math.max(1, frameTimes.length)
      fps = mean > 0 ? 1000 / mean : 0
      if (windowStart > 0 && frameTimes.length >= 2 && mean > 22 && scaleCap > 1) {
        scaleCap = scaleCap > 1.5 ? 1.5 : 1
        resize()
      }
      frameTimes.length = 0
      windowStart = now
    }
    if (overlay && now - overlayAt > 500) {
      overlayAt = now
      const s = pipeline.stats
      overlay.textContent = `${Math.round(fps)} fps  ${frameMs.toFixed(1)} ms  x${scale.toFixed(2)}\ncolour ${s.colour?.calls} calls ${s.colour?.triangles} tris\nprograms ${renderer.info.programs?.length}`
    }
  }
  const startLoop = () => {
    if (raf || reduced || disposed) return
    last = performance.now()
    windowStart = 0
    raf = requestAnimationFrame(frame)
  }
  const stopLoop = () => {
    cancelAnimationFrame(raf)
    raf = 0
  }

  // ---------------------------------------------------------------- the context handed to builders
  uWindDir.value.set(WIND_VEC.x, WIND_VEC.z)
  const ctxRef: WorldCtx = {
    ground: solo ? createFlatGround() : createGround(),
    mats,
    uTime: clock.uTime,
    wind: { dir: new THREE.Vector2(WIND_VEC.x, WIND_VEC.z), speed: 0.3 },
    reducedMotion: reduced,
    mode: solo ? 'solo' : 'world',
    onTick: addTick,
    rng: mulberry32,
  }

  const timed = <T,>(name: string, fn: () => T): T => {
    const t0 = performance.now()
    const r = fn()
    buildMs[name] = Math.round((performance.now() - t0) * 10) / 10
    return r
  }

  const makePlate = (cx: number, cz: number, sx: number, sz: number) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.3, sz).translate(cx, -0.15, cz), mats.toon('soil'))
    const top = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(cx, 0.002, cz), mats.toon('sand'))
    slab.receiveShadow = top.receiveShadow = true
    scene.add(slab, top)
    disposers.push(() => {
      slab.geometry.dispose()
      top.geometry.dispose()
    })
  }

  const build = async () => {
    try {
      store.set({ progress: 0.05 })
      await pause()
      if (disposed) return
      if (solo && solo !== 'shells') {
        const build1 = solo === 'girl' ? buildGirl : STRUCTURES.find((m) => m.id === solo)!.build
        if (!build1) throw new Error('structures/girl.ts does not export buildGirl yet')
        const site = { ...siteOf(solo), x: 0, z: 0, yaw: 0 }
        const h = timed(solo, () => build1(ctxRef, site))
        scene.add(h.root)
        addTick(h.update)
        disposers.push(h.dispose)
        h.hitbox.traverse((o) => o.layers.set(PICK)) // no picking in solo, but the proxy must not draw
        // centred on the bounds so the whole structure (ferry hull, pier head) stands on it
        const bb = h.bounds
        const side = Math.max(site.footprint * 2 + 4, bb.max.x - bb.min.x + 4, bb.max.z - bb.min.z + 4)
        makePlate((bb.min.x + bb.max.x) / 2, (bb.min.z + bb.max.z) / 2, side, side)
        // frame the geometry that is actually drawn: `bounds` is a loose zone box, so the structure would float small in it
        const tight = new THREE.Box3()
        h.root.updateMatrixWorld(true)
        h.root.traverse((o) => {
          const m = o as THREE.Mesh
          if (m.isMesh && (m.layers.mask & 3) && m.geometry) tight.union(new THREE.Box3().setFromObject(m))
        })
        const fb = tight.isEmpty() ? h.bounds : tight
        plateExtent.push(...boxCorners([fb.min.x, fb.min.y, fb.min.z], [fb.max.x, fb.max.y, fb.max.z]))
        setShadowExtent(Math.max(side, 12) * 0.8)
      } else if (solo === 'shells') {
        shells = timed('shells', () => buildShells(ctxRef))
        scene.add(shells.root)
        addTick(shells.update)
        disposers.push(shells.dispose)
        shells.items.forEach((i) => i.hitbox.traverse((o) => o.layers.set(PICK)))
        const ps = shells.items.map((i) => i.position)
        const bb = new THREE.Box3().setFromPoints(ps)
        const c = bb.getCenter(new THREE.Vector3())
        const sz = bb.getSize(new THREE.Vector3())
        makePlate(c.x, c.z, sz.x + 4, sz.z + 4)
        for (const p of ps) plateExtent.push([p.x - 0.3, p.y, p.z - 0.3], [p.x + 0.3, p.y + 0.5, p.z + 0.3])
        shellAz = (sz.x >= sz.z ? 12 : 102) * DEG
        setShadowExtent(Math.max(sz.x, sz.z, 8))
      } else {
        const env = timed('environment', () => buildEnvironment(ctxRef))
        scene.add(env.root)
        addTick(env.update)
        envCounts = env.counts
        disposers.push(env.dispose)
        store.set({ progress: 0.4 })
        await pause()
        if (disposed) return
        const furniture = timed('furniture', () => buildFurniture(ctxRef))
        scene.add(furniture.root)
        addTick(furniture.update)
        disposers.push(furniture.dispose)
        shells = timed('shells', () => buildShells(ctxRef))
        scene.add(shells.root)
        addTick(shells.update)
        disposers.push(shells.dispose)
        store.set({ progress: 0.55 })
        let k = 0
        for (const mod of STRUCTURES) {
          await pause()
          if (disposed) return
          const site = SITES[mod.id]
          const h = timed(mod.id, () => mod.build(ctxRef, site))
          const y = ctxRef.ground.heightAt(site.x, site.z)
          fy.set(mod.id, y)
          h.root.position.set(site.x, y, site.z)
          h.root.rotation.y = site.yaw
          scene.add(h.root)
          addTick(h.update)
          disposers.push(h.dispose)
          handles.set(mod.id, h)
          k++
          store.set({ progress: 0.55 + (0.4 * k) / STRUCTURES.length })
        }
        if (buildGirl) {
          const gh = timed('girl', () => buildGirl(ctxRef, GIRL_SITE))
          const gy = ctxRef.ground.heightAt(GIRL_SITE.x, GIRL_SITE.z)
          fy.set('girl', gy)
          gh.root.position.set(GIRL_SITE.x, gy, GIRL_SITE.z)
          gh.root.rotation.y = GIRL_SITE.yaw
          scene.add(gh.root)
          addTick(gh.update)
          disposers.push(gh.dispose)
          handles.set('girl', gh)
        }
        {
          const bh = timed('bottle', () => buildBottle(ctxRef, BOTTLE_SITE))
          const by = ctxRef.ground.heightAt(BOTTLE_SITE.x, BOTTLE_SITE.z)
          fy.set('bottle', by)
          bh.root.position.set(BOTTLE_SITE.x, by, BOTTLE_SITE.z)
          bh.root.rotation.y = BOTTLE_SITE.yaw
          scene.add(bh.root)
          addTick(bh.update)
          disposers.push(bh.dispose)
          handles.set('bottle', bh)
        }
        // tight bounds of what is actually drawn (the declared `bounds` is a loose zone box)
        scene.updateMatrixWorld(true)
        for (const [id, h] of handles) {
          if (id === 'girl' || id === 'bottle') continue // no project tag, no ring
          const tb = new THREE.Box3()
          const parts: { b: THREE.Box3; v: number }[] = []
          h.root.traverse((o) => {
            const m = o as THREE.Mesh
            const mat = m.material as THREE.Material | undefined
            if (m.isMesh && m.layers.mask & 3 && mat && !mat.transparent && m.geometry) {
              const mb = new THREE.Box3().setFromObject(m)
              tb.union(mb)
              const s0 = mb.getSize(new THREE.Vector3())
              if (s0.x > 1 && s0.z > 1) parts.push({ b: mb, v: s0.x * s0.y * s0.z })
            }
          })
          // the tag hangs from the structure's mass: the volume-weighted centre, at the top of the solid pieces within 3 m of it
          // (so a lamp post, a mast or a crane does not drag it away from the roof)
          let peak: THREE.Box3 | null = null
          if (parts.length) {
            let sx = 0
            let sz = 0
            let sv = 0
            for (const p of parts) {
              const pc = p.b.getCenter(new THREE.Vector3())
              sx += pc.x * p.v
              sz += pc.z * p.v
              sv += p.v
            }
            const mx = sx / sv
            const mz = sz / sv
            let top = -Infinity
            for (const p of parts) {
              const pc = p.b.getCenter(new THREE.Vector3())
              if (Math.hypot(pc.x - mx, pc.z - mz) < 3) top = Math.max(top, p.b.max.y)
            }
            if (top === -Infinity) top = Math.max(...parts.map((p) => p.b.max.y))
            peak = new THREE.Box3(new THREE.Vector3(mx, top, mz), new THREE.Vector3(mx, top, mz))
          }
          if (tb.isEmpty()) continue
          tight.set(id as StructureId, tb)
          if (peak) {
            const pc = (peak as THREE.Box3).getCenter(new THREE.Vector3())
            anchors.set(id as StructureId, [pc.x, (peak as THREE.Box3).max.y, pc.z])
          }
          const fixed = TAG_ANCHOR[id as StructureId]
          if (fixed) anchors.set(id as StructureId, siteToWorld(siteOf(id), fy.get(id) ?? 0, fixed))
          const c = tb.getCenter(new THREE.Vector3())
          const sz = tb.getSize(new THREE.Vector3())
          const rx = sz.x / 2 + 1
          const rz = sz.z / 2 + 1
          const y = fy.get(id) ?? 0
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(1 - 0.3 / ((rx + rz) / 2), 1, 48).rotateX(-Math.PI / 2).scale(rx, 1, rz),
            new THREE.MeshBasicMaterial({ color: U.accent.value, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
          )
          ring.position.set(c.x, y + 0.08, c.z)
          ring.layers.set(NO_OUTLINE)
          scene.add(ring)
          rings.set(id as StructureId, ring)
          disposers.push(() => {
            ring.geometry.dispose()
            ;(ring.material as THREE.Material).dispose()
          })
        }
        const entries = [...handles].map(([id, h]) => ({ object: h.hitbox, id: id as TargetId }))
        for (const it of shells.items) entries.push({ object: it.hitbox, id: `shell:${it.id}` as TargetId })
        picker = createPicker(entries)
      }
      if (disposed) return
      scene.updateMatrixWorld(true)
      if (reduced) {
        clock.t = FROZEN_T
        clock.uTime.value = FROZEN_T
        for (const fn of ticks) fn(clock.t, 0)
      }
      bus.project = (id) => projectTarget(id)
      resize()
      ready = true
      renderNow()
      store.set({ ready: true, progress: 1 })
      bus.emit()
      startLoop()
    } catch (e) {
      console.error(e)
      store.set({ failed: true })
    }
  }

  const projectTarget = (id: TargetId): PxRect | null => {
    const wv = worldView()
    if (id.startsWith('shell:')) {
      const it = shells?.items.find((i) => `shell:${i.id}` === id)
      if (!it) return null
      const [x, y] = project(wv, [it.position.x, it.position.y, it.position.z])
      return { x: x - 14, y: y - 14, w: 28, h: 28 }
    }
    const h = handles.get(id)
    if (!h) return null
    const site = siteOf(id)
    const y0 = fy.get(id) ?? 0
    let x0 = Infinity
    let y1 = Infinity
    let x1 = -Infinity
    let y2 = -Infinity
    for (const p of boxCorners([h.bounds.min.x, h.bounds.min.y, h.bounds.min.z], [h.bounds.max.x, h.bounds.max.y, h.bounds.max.z])) {
      const [px, py] = project(wv, siteToWorld(site, y0, p))
      x0 = Math.min(x0, px)
      x1 = Math.max(x1, px)
      y1 = Math.min(y1, py)
      y2 = Math.max(y2, py)
    }
    // the tag hangs over the middle of the structure, at its top
    const top: V3 = anchors.get(id as StructureId) ?? siteToWorld(site, y0, [(h.bounds.min.x + h.bounds.max.x) / 2, h.bounds.max.y, (h.bounds.min.z + h.bounds.max.z) / 2])
    const [ax, ay] = project(wv, top)
    const hidden = terrainOccludes((x, z) => ctxRef.ground.heightAt(x, z), top, wv.az, wv.el)
    return { x: x0, y: y1, w: x1 - x0, h: y2 - y1, ax, ay, hidden }
  }

  // ---------------------------------------------------------------- events
  const open = (id: string, external = false) => {
    if (solo || !inspect || !ready) return
    inspect.open(id, performance.now(), external)
    if (reduced) {
      inspect.update(performance.now(), 0)
      renderNow()
    }
  }
  /** requestOpenFigure: from the résumé button fly up to the summit first; from her own mirror button just open */
  const openFigure = (id: FigureId) => {
    if (solo || !inspect || !ready || !handles.has(id) || inspect.active || flightAt) return
    if (id !== 'girl' || document.activeElement?.getAttribute('data-mirror') === id) return open(id)
    const b = baseWorld()
    returnTo = { ...orbit.target }
    const [p1x, p1y] = project(b.v, [GIRL_SITE.x, (fy.get(id) ?? 0) + 1.5, GIRL_SITE.z])
    const z = Math.min(5, Math.min(Z_MAX, Math.max(1, MAX_PX_PER_M / b.v.scale)))
    // put her at the middle of the view: target screen position = centre, so offset = centre - T0 - z * (P1 - T0)
    const [ox, oy] = clampOffset(b, b.v.cx - b.v.cx - z * (p1x - b.v.cx), cssH * 0.45 - b.v.cy - z * (p1y - b.v.cy), z)
    orbit.flyTo(z, ox, oy, 3.5)
    if (reduced) {
      orbit.step(0, true)
      open(id, true)
    } else flightAt = performance.now() + 900
    requestRender()
  }
  const openShell = (id: ShellId) => {
    if (solo || !inspect || !ready) return
    inspect.openShell(id, performance.now())
    if (reduced) {
      inspect.update(performance.now(), 0)
      renderNow()
    }
  }
  const close = () => {
    if (!inspect) return
    inspect.close(performance.now())
    if (reduced) {
      inspect.update(performance.now(), 0)
      for (const id of handles.keys()) placeStructure(id, 0)
      renderNow()
    }
  }

  // Trackpad two-finger scroll pans; a mouse wheel zooms. Heuristic: line/page deltas are a mouse; in pixel mode a
  // horizontal delta, a fractional delta, or Chromium's legacy wheelDeltaY that is not a multiple of 120 means a trackpad.
  // shortcut: a trackpad flick that happens to look like a notched wheel zooms instead of pans; ctrl+wheel always zooms.
  const isTrackpad = (e: WheelEvent) => {
    if (e.ctrlKey || e.deltaMode !== 0) return false
    const wd = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY
    return e.deltaX !== 0 || !Number.isInteger(e.deltaY) || (wd !== undefined && wd % 120 !== 0)
  }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    if (isTrackpad(e)) {
      if (inspect!.active) inspect!.pan(-e.deltaX, -e.deltaY)
      else panWorld(-e.deltaX, -e.deltaY)
      requestRender()
      return
    }
    // pixels whatever the device (lines x16, pages x600), capped so one mouse tick and a trackpad pinch feel alike
    const dy = Math.max(-100, Math.min(100, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 600 : 1)))
    const k = Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)) // ctrl = trackpad pinch
    const r = canvas.getBoundingClientRect()
    if (inspect!.active) inspect!.zoomBy(k, e.clientX - r.left, e.clientY - r.top)
    else zoomWorld(k, e.clientX - r.left, e.clientY - r.top)
    requestRender()
  }
  const onContext = (e: Event) => e.preventDefault() // right-drag pans
  const onDbl = (e: MouseEvent) => {
    // double-click on empty ground glides it to the centre of the view
    if (!picker || store.get().phase !== 'idle') return
    const r = canvas.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    applyView(cam, worldView(), cssW, cssH)
    if (picker.pick(x, y, cssW, cssH, cam)) return
    const b = baseWorld()
    panWorld(b.v.cx - x, cssH / 2 - y)
    requestRender()
  }
  if (!solo) {
    canvas.addEventListener('wheel', onWheel, { passive: false })
    canvas.addEventListener('contextmenu', onContext)
    canvas.addEventListener('dblclick', onDbl)
  }

  const detachPointer = solo
    ? () => {}
    : attachPointer(canvas, {
        onHover(x, y) {
          pointer = { x, y }
          pointerDirty = true
          if (reduced) resolveHover()
        },
        onLeave() {
          pointer = null
          pointerDirty = true
          if (reduced) resolveHover()
        },
        onDrag(dx, dy, pan) {
          if (inspect!.active) {
            if (pan) inspect!.pan(dx, dy)
            else inspect!.drag(dx, dy)
          } else if (pan) {
            panWorld(dx, dy)
            setHover(null)
          } else {
            orbit.drag(dx, dy)
            lastSig = ''
            setHover(null)
          }
          requestRender()
        },
        onUp() {
          orbit.release()
          inspect!.release()
          pointer = null
          requestRender()
        },
        onPinch(r, mx, my, dx, dy) {
          if (inspect!.active) {
            inspect!.zoomBy(r, mx, my)
            inspect!.pan(dx, dy)
          } else {
            zoomWorld(r, mx, my)
            panWorld(dx, dy)
          }
          requestRender()
        },
        onClick(x, y) {
          if (!picker) return
          const phase = store.get().phase
          if (phase === 'idle') {
            applyView(cam, worldView(), cssW, cssH)
            const id = picker.pick(x, y, cssW, cssH, cam)
            if (!id) return
            if (id.startsWith('shell:')) openShell(id.slice(6) as ShellId)
            else open(id)
          } else if (phase === 'open') {
            const t = inspect!.target
            const fv = inspect!.fgView()
            if (fv && t) {
              applyView(fgCam, fv, cssW, cssH)
              if (picker.pick(x, y, cssW, cssH, fgCam, t as TargetId)) {
                ;(handles.get(t) as FigureHandle | undefined)?.poke?.()
                requestRender()
                return
              }
            } else if (fv && inspect!.shellOpened) {
              const root = shellPieces.get(inspect!.shellOpened)
              if (root) {
                const [px, py] = project(fv, [root.position.x, root.position.y, root.position.z])
                if (Math.hypot(x - px, y - py) < 0.2 * cssH) return // on the logo itself
              }
            }
            close()
          }
        },
      })

  const onKey = (e: KeyboardEvent) => {
    if (!inspect) return
    if (e.key === 'Escape') {
      const p = store.get().phase
      if (p === 'open' || p === 'opening') close()
    } else if (!e.ctrlKey && !e.metaKey && !e.altKey && inspect.key(e)) {
      e.preventDefault()
      requestRender()
    } else if (!inspect.active && store.get().phase === 'idle' && !solo && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // world keys: arrows and WASD pan; Q/E turn; PageUp/PageDown tilt; + / - zoom; R resets
      const t = e.target as HTMLElement | null
      if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return
      const P = 90
      const turn = 12
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const pan = k === 'ArrowLeft' || k === 'a' ? [P, 0] : k === 'ArrowRight' || k === 'd' ? [-P, 0] : k === 'ArrowUp' || k === 'w' ? [0, P] : k === 'ArrowDown' || k === 's' ? [0, -P] : null
      if (pan) panWorld(pan[0], pan[1])
      else if (k === 'q') orbit.kick(turn, 0, reduced)
      else if (k === 'e') orbit.kick(-turn, 0, reduced)
      else if (k === 'PageUp') orbit.kick(0, 6, reduced)
      else if (k === 'PageDown') orbit.kick(0, -6, reduced)
      else if (k === '+' || k === '=' || k === '-' || k === '_') {
        const v = baseWorld().v
        zoomWorld(k === '+' || k === '=' ? 1.15 : 1 / 1.15, v.cx, v.cy)
      } else if (k === 'r') orbit.reset()
      else return
      e.preventDefault()
      lastSig = ''
      requestRender()
    }
  }
  window.addEventListener('keydown', onKey)
  const onReset = () => {
    inspect?.resetView()
    requestRender()
  }
  window.addEventListener('island:reset-view', onReset) // the panel's reset-view button
  const onResetWorld = () => {
    if (store.get().phase !== 'idle') return
    orbit.reset()
    lastSig = ''
    requestRender()
  }
  window.addEventListener('island:reset-world', onResetWorld) // the compass

  const offRequest = store.onRequest((r) => (r.type === 'open' ? open(r.id) : r.type === 'openShell' ? openShell(r.id) : r.type === 'openFigure' ? openFigure(r.id) : close()))
  const offStore = store.subscribe(() => {
    const s = store.get()
    if (s.reducedMotion !== reduced) {
      reduced = s.reducedMotion
      if (reduced) {
        stopLoop()
        clock.t = FROZEN_T
        clock.uTime.value = FROZEN_T
        for (const fn of ticks) fn(clock.t, 0)
        inspect?.snap()
        requestRender()
      } else startLoop()
    }
    if (reduced && ready) {
      const h = s.hover
      const sh = h && h.startsWith('shell:') ? h : null
      if (sh !== shownShell) {
        shownShell = sh
        shells?.setActive(sh ? (sh.slice(6) as never) : null)
      }
      for (const id of handles.keys()) placeStructure(id, h === id && s.phase === 'idle' ? 1 : 0)
      requestRender()
    }
    if (s.layout !== lastLayout) {
      lastLayout = s.layout
      if (ready) resize()
    }
  })
  let lastLayout = store.get().layout

  const ro = new ResizeObserver(() => ready && resize())
  ro.observe(canvas)
  const onVis = () => {
    last = performance.now()
  }
  document.addEventListener('visibilitychange', onVis)
  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    lossCount++
    if (lossCount >= 2) {
      stopLoop()
      store.set({ failed: true })
    }
  }
  const onRestored = () => {
    lost = false
    pipeline.forget()
    pipeline.setSize(cssW, cssH, scale) // fresh targets on the new context
    requestRender()
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  void build()

  return {
    open,
    close,
    dispose() {
      disposed = true
      stopLoop()
      cancelAnimationFrame(onDemand)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('island:reset-view', onReset)
      window.removeEventListener('island:reset-world', onResetWorld)
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('wheel', onWheel)
      canvas.removeEventListener('contextmenu', onContext)
      canvas.removeEventListener('dblclick', onDbl)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      detachPointer()
      delete document.documentElement.dataset.zoomed
      document.documentElement.style.removeProperty('--zoom-fade')
      document.documentElement.style.removeProperty('--compass')
      offRequest()
      offStore()
      ro.disconnect()
      hostIO?.disconnect()
      overlay?.remove()
      bus.project = null
      if (w.__island) delete w.__island
      disposers.forEach((d) => d())
      pipeline.dispose()
      renderer.dispose()
      void PICK
    },
  }
}
