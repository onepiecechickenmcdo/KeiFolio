import * as THREE from 'three'
import { NO_OUTLINE, WORLD } from '../core/layers.ts'
import { U } from '../core/palette.ts'
import { BLUR_FRAG, FINAL_FRAG, OUTLINE_FRAG, QUAD_VERT } from './shaders.ts'

/** Extra layers used while a structure is inspected (PLAN.md 5.4); the core layers stop at PICK = 3. */
export const INSPECT_THIN = 4
export const INSPECT_LAYER = 2
/** meshes of the hovered or focused structure also sit on this layer; it is drawn as a silhouette mask */
export const MASK_LAYER = 5

export interface PassStat {
  calls: number
  triangles: number
}
export interface FrameParams {
  camera: THREE.OrthographicCamera
  /** set while a structure is inspected */
  fgCamera?: THREE.OrthographicCamera
  blur: number
  dim: number
  /** CSS px per metre of the cameras (outline thresholds) */
  worldScale: number
  /** draw the accent outline around whatever is on MASK_LAYER */
  mask?: boolean
  fgScale: number
}

const BLUR_CSS_PX = 6

function quadMaterial(frag: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, toneMapped: false })
}

/**
 * One scene pass per view (colour + depth texture), then a full-screen outline pass. While a structure is
 * inspected the world is drawn at half size, blurred, and the structure is drawn on top from its own camera.
 */
export function createPipeline(renderer: THREE.WebGLRenderer, scene: THREE.Scene, phone: () => boolean) {
  renderer.info.autoReset = false
  const quadScene = new THREE.Scene()
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2))
  quad.frustumCulled = false
  quadScene.add(quad)

  const outline = quadMaterial(OUTLINE_FRAG, {
    tColor: { value: null }, tDepth: { value: null },
    uTexel: { value: new THREE.Vector2() }, uInk: { value: U.ink.value }, uInkA: { value: 0.6 },
    uNear: { value: 1 }, uFar: { value: 600 }, uStepM: { value: 0.1 }, uDepthThr: { value: 0.3 },
    tMask: { value: null }, uMaskOn: { value: 0 }, uMaskPx: { value: 3 }, uHi: { value: U.accent.value },
  })
  const blurMat = quadMaterial(BLUR_FRAG, { tSrc: { value: null }, uStep: { value: new THREE.Vector2() } })
  const finalMat = quadMaterial(FINAL_FRAG, {
    tWorld: { value: null }, tBlur: { value: null }, tFg: { value: null },
    uGround: { value: U.ground.value }, uBlur: { value: 0 }, uDim: { value: 0 },
  })

  const clear = new THREE.Color()
  let cssW = 1
  let cssH = 1
  let scale = 1
  let half = false
  let world: THREE.WebGLRenderTarget | null = null
  let comp: THREE.WebGLRenderTarget | null = null
  let blurA: THREE.WebGLRenderTarget | null = null
  let blurB: THREE.WebGLRenderTarget | null = null
  let fg: THREE.WebGLRenderTarget | null = null
  let fgComp: THREE.WebGLRenderTarget | null = null
  let maskRT: THREE.WebGLRenderTarget | null = null
  const maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff })

  const samples = () => Math.min(phone() ? 4 : 4, renderer.capabilities.maxSamples)
  const colorRT = (rw: number, rh: number, n: number, depth: boolean) =>
    new THREE.WebGLRenderTarget(rw, rh, {
      samples: n,
      depthBuffer: depth,
      depthTexture: depth ? new THREE.DepthTexture(rw, rh) : null,
      colorSpace: THREE.SRGBColorSpace,
    })
  const free = (...rts: (THREE.WebGLRenderTarget | null)[]) => rts.forEach((r) => r?.dispose())

  const sizeOf = (h2: boolean) => ({ w: Math.max(1, Math.round((cssW * scale) / (h2 ? 2 : 1))), h: Math.max(1, Math.round((cssH * scale) / (h2 ? 2 : 1))) })
  function allocWorld() {
    free(world, comp, blurA, blurB, maskRT)
    maskRT = null
    const s = sizeOf(half)
    world = colorRT(s.w, s.h, samples(), true)
    comp = colorRT(s.w, s.h, 0, false)
    blurA = blurB = null
  }
  function allocFg() {
    free(fg, fgComp)
    const s = sizeOf(false)
    fg = colorRT(s.w, s.h, samples(), true)
    fgComp = colorRT(s.w, s.h, 0, false)
  }

  const stats: Record<string, PassStat> = {}
  const measure = (name: string, fn: () => void) => {
    renderer.info.reset()
    fn()
    stats[name] = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
  }

  function scenePass(cam: THREE.OrthographicCamera, target: THREE.WebGLRenderTarget, layers: number[], alpha: number) {
    const lm = cam.layers.mask
    cam.layers.disableAll()
    layers.forEach((l) => cam.layers.enable(l))
    renderer.setRenderTarget(target)
    renderer.setClearColor(alpha ? clear.copy(U.ground.value) : clear.set(0), alpha)
    renderer.render(scene, cam)
    cam.layers.mask = lm
  }

  function quadPass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    quad.material = mat
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.render(quadScene, quadCam)
    renderer.autoClear = true
  }

  function outlinePass(cam: THREE.OrthographicCamera, src: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget | null, camScale: number) {
    const u = outline.uniforms
    u.tColor.value = src.texture
    u.tDepth.value = src.depthTexture
    ;(u.uTexel.value as THREE.Vector2).set(1 / src.width, 1 / src.height)
    u.uNear.value = cam.near
    u.uFar.value = cam.far
    const stepM = (cssW / src.width) / camScale // metres per texel step
    u.uStepM.value = stepM
    u.uDepthThr.value = Math.max(0.3, 3 * stepM)
    quadPass(outline, to)
  }

  return {
    stats,
    /** after a context loss the old targets belong to a dead context: drop them without deleting */
    forget() {
      world = comp = blurA = blurB = fg = fgComp = maskRT = null
    },
    setSize(cssWidth: number, cssHeight: number, pixelScale: number) {
      cssW = cssWidth
      cssH = cssHeight
      scale = pixelScale
      allocWorld()
      free(fg, fgComp)
      fg = fgComp = null
    },
    /** while a structure is inspected the world is drawn at half size */
    setHalf(on: boolean) {
      if (half === on) return
      half = on
      if (world) allocWorld()
    },
    render(p: FrameParams) {
      if (!world || !comp) return
      const cam = p.camera
      measure('colour', () => scenePass(cam, world!, [WORLD, NO_OUTLINE], 1))
      renderer.info.reset()
      const mk = !!p.mask && !p.fgCamera
      if (mk) {
        maskRT ??= new THREE.WebGLRenderTarget(world.width, world.height, { depthBuffer: false })
        const lm = cam.layers.mask
        cam.layers.disableAll()
        cam.layers.enable(MASK_LAYER)
        renderer.setRenderTarget(maskRT)
        renderer.setClearColor(clear.set(0), 1)
        renderer.clear()
        const sa = renderer.shadowMap.autoUpdate
        renderer.shadowMap.autoUpdate = false // the silhouette needs no shadows
        scene.overrideMaterial = maskMat
        renderer.render(scene, cam)
        scene.overrideMaterial = null
        renderer.shadowMap.autoUpdate = sa
        cam.layers.mask = lm
      }
      outline.uniforms.uMaskOn.value = mk ? 1 : 0
      outline.uniforms.tMask.value = mk ? maskRT!.texture : null
      outline.uniforms.uMaskPx.value = (3 * world.width) / cssW
      if (!p.fgCamera) {
        outlinePass(cam, world, null, p.worldScale)
        renderer.setRenderTarget(null)
        return
      }
      if (!fg || !fgComp) allocFg()
      if (!blurA || !blurB) {
        blurA = colorRT(Math.max(1, comp.width >> 1), Math.max(1, comp.height >> 1), 0, false)
        blurB = colorRT(Math.max(1, comp.width >> 1), Math.max(1, comp.height >> 1), 0, false)
      }
      outlinePass(cam, world, comp, p.worldScale)
      if (p.blur > 0.001) {
        const step = (BLUR_CSS_PX * p.blur) / 4 / cssW
        blurMat.uniforms.tSrc.value = comp.texture
        ;(blurMat.uniforms.uStep.value as THREE.Vector2).set(step, 0)
        quadPass(blurMat, blurA)
        blurMat.uniforms.tSrc.value = blurA.texture
        ;(blurMat.uniforms.uStep.value as THREE.Vector2).set(0, step * (cssW / cssH))
        quadPass(blurMat, blurB)
      }
      measure('fg', () => scenePass(p.fgCamera!, fg!, [INSPECT_LAYER, INSPECT_THIN], 0))
      outlinePass(p.fgCamera, fg!, fgComp, p.fgScale)
      const f = finalMat.uniforms
      f.tWorld.value = comp.texture
      f.tBlur.value = p.blur > 0.001 ? blurB.texture : comp.texture
      f.tFg.value = fgComp!.texture
      f.uBlur.value = p.blur
      f.uDim.value = p.dim
      quadPass(finalMat, null)
      renderer.setRenderTarget(null)
    },
    /** colour pass only, shadows off: the shadow pass cost is colour(with shadows) minus this */
    measureNoShadow(cam: THREE.OrthographicCamera): PassStat {
      if (!world) return { calls: 0, triangles: 0 }
      const auto = renderer.shadowMap.autoUpdate
      renderer.shadowMap.autoUpdate = false
      renderer.info.reset()
      scenePass(cam, world, [WORLD, NO_OUTLINE], 1)
      const s = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }
      renderer.shadowMap.autoUpdate = auto
      renderer.setRenderTarget(null)
      return s
    },
    dispose() {
      free(world, comp, blurA, blurB, fg, fgComp, maskRT)
      maskMat.dispose()
      outline.dispose()
      blurMat.dispose()
      finalMat.dispose()
      quad.geometry.dispose()
    },
  }
}
