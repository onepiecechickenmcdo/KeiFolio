# Plan A: 3D scene and interaction architecture

Scope: how the island is built, drawn, animated and inspected, and how 4 builders split the work.
Every product decision is already settled in `../BRIEF.md`; this plan only decides the technique.
Units: 1 world unit = 1 metre. +y is up. Default camera looks from the (+x, +z) corner, so screen-right is
(+x, −z), screen-left is (−x, +z), front is (+, +) and back is (−, −).

---

## 0. What the references actually do (studied, not copied)

From the scene code at the end of `Downloads/little-world.html` (lines ~4110–4410):

| Look | How they get it |
|---|---|
| Flat toy colour | A Lambert-family material patched with `onBeforeCompile`: compute `lum = ambient + 0.70·key·shadow + 0.20·fill` from 2 directional lights, then `mix(lo, hi, smoothstep(0.26, 1.0, lum))`. Two tones per colour: `hi` = the colour, `lo` = the colour × 0.62. No specular, no env map. |
| Thin ink outlines | Post-process, not inverted hulls. One pass renders world normals (override `MeshNormalMaterial`) into a target with a `DepthTexture`; the composite shader draws ink where the depth Laplacian or the normal difference jumps. Ink #1d2730 at ≈60%. Meshes on layer 1 (glows, smoke) skip the normal pass so they get no outline. |
| Cut slab | Separate side meshes. Water sides: same water shader, branch on `normal.y < 0.5`, darker body + 3 wavy light lines that drift with time. Soil sides: toon material plus strata lines from `fract(worldY / band)` with `fwidth` for crisp 1px lines. |
| Water dashes | Hash a grid cell per fragment, draw one short sine "tilde" stroke per kept cell, scroll the grid by a flow vector × time. Two cell sizes layered. Pure shader, zero geometry. |
| Soft toon shadows | One directional shadow map, shadow camera fitted to the scene extent, 16-tap Poisson PCF patched into `shadowmap_pars_fragment`. Shadow colour is a palette colour, not black. |
| Camera | `OrthographicCamera`, azimuth/elevation (≈30°) orbit, frustum fitted to a list of corner points so the slab fills the frame. Drag: azimuth −0.25°/px, elevation +0.2°/px clamped 5–85. |
| Performance | Every static mesh is merged per material at build time ("bake"); moving parts are flagged `userData.dynamic` and repeated props are `InstancedMesh`. Render size = CSS size × min(DPR, 2.5) with a hard pixel cap (3200×2000). rAF loop skips work when `document.hidden`, `dt` clamped to 50 ms. |
| Palette | Every colour is a `{ value: Color }` uniform shared by all materials, so a theme switch is a per-frame `lerp` of uniforms, no recompiles. |

We build our own versions of these ideas with our own names.

---

## 1. Stack and layout

- Next.js 16.3.1 (App Router), React 19.2, TypeScript strict, `three@0.187` + `@types/three`, `simple-icons` (shell logos).
  Nothing else: no Tailwind, no animation library, no postprocessing package, no state library.
- **Plain three.js, not react-three-fiber**: the scene is one custom multi-pass pipeline over mostly merged static
  geometry, so a React reconciler would add a dependency and indirection while buying nothing.
- React only owns the DOM UI. The world is created imperatively in one client component's `useEffect` and talks to
  React through a 40-line external store (`useSyncExternalStore`).
- Page is a Server Component; the canvas is loaded via `next/dynamic(..., { ssr: false })` from a small
  `'use client'` wrapper (Next 16 refuses `ssr: false` in Server Components: `node_modules/next/dist/docs/01-app/02-guides/lazy-loading.md`).
- Scripts: `dev` (`next dev`), `build`, `start`, `check` (`tsc --noEmit`), `test` (`node --test src/**/*.test.ts`,
  Node 24 strips types natively; tested modules are import-free pure TS).
- CSS: one `globals.css` (tokens, from the taste canvas `:root`) + CSS Modules per UI component.

```
kei-west/
  package.json  tsconfig.json  next.config.ts  next-env.d.ts  .gitignore
  BRIEF.md  plan/
  public/Krystelle-Eledia-Resume.pdf                       (exists)
  src/
    app/
      layout.tsx            step 0   html/body, metadata, globals.css
      page.tsx              step 0   <ClientWorld/> + <Ui/>
      globals.css           D        tokens + base
    world/
      core/                 step 0, then FROZEN (changes only through the coordinator)
        types.ts            all shared interfaces (section 7)
        palette.ts          DAY palette + shared colour uniforms + setPalette()
        layers.ts           layer numbers
        clock.ts            the one world clock
        timetable.ts        ferry timetable (pure) + timetable.test.ts
        sites.ts            placement map (pure numbers) + sites.test.ts
        layout.ts           inspect target rects for desk/phone
        store.ts            UI <-> world store
        materials.ts        toon(), toonVC(), wind chunk, normal-pass twins, bakeStatic()
        ground-stub.ts      flat-ish Ground used until A lands terrain
      terrain/              A
        heightfield.ts      createGround(): Ground  (no three imports; pure maths)
        terrainMesh.ts      faceted terrain mesh with per-face colours
        rocks.ts            boulders, outcrops, sea stacks, ledges (instanced)
        slab.ts             cut sides: water layers + soil bands, base shadow
        shoreField.ts       distance-to-shore DataTexture
        water.ts            sea top material: shallow band, foam lines, dashes
        stream.ts           stream ribbon + waterfall sheet + splash
        vegetation.ts       palms, bushes, grass tufts (instanced, wind)
        life.ts             gulls, beachgoers, sunbathers, boats-at-sea (instanced)
        index.ts            buildEnvironment(ctx): EnvironmentHandle
      structures/           B
        kit.ts              small prop builders (crate, barrel, lamp, fence run, rope, sign, bench, person-static)
        ferryPier.ts        1 eBangka
        lifeguardTower.ts   2 EMMA
        marketStall.ts      3 AsikaGo
        weatherStation.ts   4 Assay Research
        firstAidHut.ts      5 Medical-AI
        shells.ts           14 shells + logo atlas
        index.ts            STRUCTURES: StructureModule[] (registry)
      engine/               C
        createWorld.ts      bootstrap: renderer, scene, build A + B, loop, returns WorldApi
        pipeline.ts         normal pass, colour pass, inspect pass, blur, composite (outline + blur + dim)
        shaders.ts          composite + blur GLSL strings
        orbit.ts            world camera (ortho, fit, drag-to-turn)
        picking.ts          raycast on PICK layer, hover state
        inspect.ts          inspect state machine, flight, limited rotation, ease-back
        loop.ts             rAF, visibility/IntersectionObserver pause, adaptive resolution, stats
    ui/
      ClientWorld.tsx       step 0 (C fills)  'use client'; dynamic import of WorldCanvas
      WorldCanvas.tsx       C   <canvas> + mounts createWorld + <StructureMirror/>
      StructureMirror.tsx   C   focusable buttons over each structure/shell
      Ui.tsx                D   composes the DOM chrome
      LeftPanel.tsx         D   name, description, résumé button
      Corners.tsx           D   hint (top/bottom-left), readout (bottom-right)
      ProjectPanel.tsx      D   desk side panel / phone bottom sheet (same component)
      *.module.css          D
    content/
      projects.ts           D   copy for the 5 projects
      shells.ts             step 0   the 14 tools (id, label, simple-icons slug)
```

---

## 2. Rendering recipe

**Renderer**: `WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' })`,
`outputColorSpace = SRGBColorSpace`, `toneMapping = NoToneMapping`, `shadowMap.enabled = true`,
`shadowMap.type = PCFSoftShadowMap` (good enough; no custom Poisson patch unless it looks hard), clear colour =
palette `ground` (#dde7eb).

**Camera**: `OrthographicCamera`, azimuth default 45°, elevation 30°, frustum fitted every resize to the 8 slab
corners + 2 m margin, with the slab's projected centre offset so it sits in the right ≈75% on desktop (the left
panel takes the rest) and full-bleed under the top strip on phone.

**Lights** (no `AmbientLight` in the shader; ambient is a uniform):
- key `DirectionalLight` from azimuth −35°, elevation 55°, casts shadows; shadow map 2048², ortho shadow camera
  fitted to ±64 m, `normalBias 0.25`, `bias −0.0005`.
- fill `DirectionalLight`, no shadow, from the opposite side at 25° up.
- `uAmbient = 0.34`.

**Materials** (`core/materials.ts`, step 0):
- `toon(key: ColorKey, opts?: { side?, wind?: WindOpts, emissive?: number }): Material` returns a cached
  `MeshLambertMaterial` patched with `onBeforeCompile`; `customProgramCacheKey` = feature flags only, so all toon
  materials share one program and differ by uniforms. Fragment: the two-tone ramp above; `lo = hi × 0.62` computed in
  the palette module, not in GLSL. `flatShading: true`.
- `toonVC(): Material` same ramp but `vertexColors: true` (terrain, rocks; per-face colour baked in geometry).
- Wind: `opts.wind = { amp, freq }` injects a vertex chunk that bends `transformed.xz += amp · (y/h)² · sin(uTime·freq + aPhase)`.
  `aPhase` is a per-instance attribute. Every material with vertex motion gets a **normal-pass twin**
  (`normalTwin(material)` = `MeshNormalMaterial` with the same chunk), stored on `mesh.userData.normalMat`, so
  outlines follow the swaying palm. Static meshes use one shared `MeshNormalMaterial({ flatShading: true })`.
- Water, foam, smoke and glow use `ShaderMaterial`; smoke and glow live on layer `NO_OUTLINE`.
- `bakeStatic(group)`: merges every non-dynamic, non-instanced child mesh per material into one mesh (keeps
  `position` + `normal` + `color`), in the group's local space, so a structure stays one movable group.

**Outline** (one pass, in the composite):
- Normal pass: render layers `WORLD` (+`INSPECT` when idle) into `rtNormal` (RGBA8, `DepthTexture`, no MSAA) by
  swapping each visible mesh's material to `userData.normalMat ?? sharedNormal`.
- Colour pass: render into `rtColor` (RGBA8, `samples: 4`).
- Composite: edge = max(depth Laplacian edge, normal-dot edge) → `mix(col, uInk, edge × uInkA)`, `uInkA = 0.6`,
  line width 1 CSS px (× render scale). Depth linearised from the ortho near/far.

**Shadows**: casters = terrain, rocks, structures, palms, ferry. Not casters: people, gulls, shells, foam, smoke,
grass tufts. Shadow colour = palette `shadow`, applied in the toon ramp (shadow just removes the key term).

**Colour constants** (`core/palette.ts`):
```ts
export const DAY = { ground:'#dde7eb', ink:'#1d2730', sea:'#3d9bd6', seaShallow:'#62b3e3', seaSide:'#356d93',
  foam:'#ffffff', sand:'#ebd8a1', sandWet:'#cdb98a', grass:'#a7c36e', grassDark:'#8fae5c', soil:'#a2764f',
  soilShade:'#725640', rock:'#9c8a72', rockDark:'#7d6d5a', path:'#d9c38f', wood:'#a0784f', woodDark:'#7c5a3a',
  palmLeaf:'#3f7a3a', roofRed:'#b63f36', white:'#f2f2ee', steel:'#c9cfd3', accent:'#ff5a36', shadow:'#8796a0',
  smoke:'#eef1f2', glow:'#ffb347', /* B may ADD keys via the coordinator, never inline hex in factories */ } as const
export type ColorKey = keyof typeof DAY
export const U: Record<ColorKey, { value: Color }>        // shared uniforms, hi tone
export const ULo: Record<ColorKey, { value: Color }>      // × 0.62
export function setPalette(p: Record<ColorKey,string>, t = 1): void  // lerp toward p; night mode = a NIGHT object later
```
No hex literal anywhere outside `palette.ts` (CSS tokens mirror it in `globals.css`).

**Resolution**: render scale = `min(devicePixelRatio, 2)`, then capped so `w·h·scale² ≤ 3.7 M` px. Adaptive: if the
2-second mean frame time > 22 ms, step scale 2 → 1.5 → 1 (never back up in a session).

**Loop**: continuous rAF (the brief wants constant motion). Skip render when `document.hidden` or the canvas is
off-screen (`IntersectionObserver`); on resume reset the frame clock so `dt` never jumps (clamp `dt ≤ 50 ms`).
Reduced motion: no rAF loop; render on demand (resize, drag, inspect state change, palette change).

---

## 3. Terrain

**Sizes**: slab 120 × 120 m. Sea top at y = 0. Water cut sides y 0 → −5, soil bands −5 → −9 (4 bands, 1 m each,
alternating `soil` / `soilShade` on the shaded faces plus ink strata lines). Island footprint ≈ 84 × 78 m
(≈ 68% of the slab width), so the sea ring is ≥ 16 m everywhere and ≥ 22 m on the front for the ferry route.

**Heightfield** (`terrain/heightfield.ts`, pure, no three):
- Coastline: polar radius around centre C = (−3, −3):
  `R(θ) = 38 · (1 + 0.14 sin(2θ+0.7) + 0.08 sin(3θ+2) + 0.04 sin(5θ+1) + fbm(θ)·0.03 − 0.30·exp(−(θ−θcove)²/0.05))`,
  θcove = 108° (front-left, toward (−14, 30)); the cove pulls the shore in to ≈ 23 m from C there. `d(x,z)` = signed distance inland, from `R`.
- Height, built up in layers:
  - sea floor `d < 0`: `−0.4 + 0.18·d` (only shows under the shallow band; mostly hidden by the opaque sea).
  - beach `0 ≤ d < 9`: `0.07·d` (0 → 0.63 m, gentle, continuous). No step: grass starts where the slope continues.
  - inland: `0.63 + 0.05·(d−9) + 0.9·fbm(x/18, z/18)` (rolling grass, 1–3 m).
  - mountain: centre M = (−20, −21), peak 26 m, footprint radius 24: `ridged(x/14, z/14)·smoothstep(24, 4, |p−M|)·26`,
    then **terraced**: `h = floor(h/3.2)·3.2 + smoothstep(0.75, 1.0, fract(h/3.2))·3.2` above 5 m → ledges with
    steep cliff bands. A steeper cliff face on the side toward the cove/stream.
  - dune for the weather station at (24, −18): `+3.2·exp(−|p−D|²/60)`.
  - flatten pads under every structure site: blend `h` to the pad height within `footprint+2` m (smoothstep), so no
    structure floats or sinks.
  - path: lower by 0.15 m along the path polyline (it reads as worn), width 2.2 m.
  - stream bed: carve 0.6 m along the stream polyline.
- Exposed API: `createGround(): Ground` (section 7). It also exports `PATH`, `STREAM` polylines taken from `sites.ts`.

**Mesh** (`terrain/terrainMesh.ts`): grid over the island bounding box (90 × 86 m) at 1.4 m cells (≈ 64 × 62 quads,
≈ 8 k tris), vertices jittered ±0.35 m in x/z (seeded), diagonals alternate by hash, **non-indexed** so every face is
flat. Faces whose 3 vertices are all below −1.2 m are dropped. Per-face colour (vertex colour, all 3 vertices same):
- slope = 1 − normal.y. Rock if slope > 0.35 or h > 16; `rockDark` if also facing away from the key light.
- sand if h < 0.55; grass if h > 0.75; in between, per-face hash decides (a faceted, ragged boundary, no step).
- `sandWet` for faces with h < 0.12 (the swash zone).
- path faces → `path`; stream bed faces → `rock`.
- ±4% value jitter per face (hash) so large areas aren't flat fills.
A second, coarser grid (3 m) is unnecessary: the mountain detail comes from rocks.

**Rocks** (`terrain/rocks.ts`): 3 base icosahedron variants (detail 0/1), vertices jittered, flat-shaded, `toonVC`
with `rock`/`rockDark`. One `InstancedMesh` per variant:
- boulder fields: 2 fields on the mountain shoulders, 35 boulders total, scale 0.6–2.2.
- ledge rocks: 40 small rocks along terrace edges (sampled where the terraced height jumps).
- coastal outcrops: 4 clusters of 5–8 at coast angles away from beaches (the cove's two headlands, the back-right and
  back-left shores).
- sea stacks: 5 tall stacks (stretched y ×2.5–4) at (−48, −30), (49, 6), (8, −50), (−50, 22), (36, 44); each with
  2–3 rocks at their foot and foam (the shore field treats them as land, so they get foam rings for free).

**Stream + waterfall** (`terrain/stream.ts`): source spring on the mountain's second ledge (−11, −15); falls 6 m over
the cliff band at (−9, −11) into a small pool (−8, −8), then winds west (polyline in `sites.ts`: (−18, −7),
(−28, −6)) to the shore at (−41, −8). The mountain's back flank (toward (−30, −30)) meets the sea as sea cliffs.
Ribbon mesh 1.6 m wide sitting 0.08 m above the carved bed, using the water shader in `river` mode (flow along the
ribbon's UV.v). Waterfall: a 2 × 6 m vertical strip with scrolling white dashes + 6 instanced foam puffs at its foot.
The paths below do not cross the stream; if a later change makes one cross, A adds a 6-plank bridge in
`stream.ts` (A never imports B's `kit.ts`, to keep ownership clean).

**Placement map** (`core/sites.ts`, step 0; all positions in metres; ground height comes from `Ground.heightAt`):

| Site | x, z | Footprint r | Faces (yaw toward) | Notes |
|---|---|---|---|---|
| 1 Ferry pier (root on the cove shore) | (−9.5, 17) | 9 | toward (−14, 30) (out of the cove) | pier 14 m to its head at (−14, 30); ferry berth at (−15, 34) |
| 2 Lifeguard tower | (21, 19) | 6 | toward (40, 40) (the sea) | front-right beach, d ≈ 5, sand pad |
| 3 Market stall | (10, 2) | 6 | toward (21, 19) | on the grass at a path junction; 7 stepping stones from the beach at (18, 12) to the stall |
| 4 Weather station | (24, −18) | 6 | toward (+x) sea | on the dune, d ≈ 5; tide pole in the water at (38, −24) |
| 5 First-aid hut | (−26, 2) | 7 | toward (0, 20) | grass plateau at the mountain's foot, 8 m north of the stream |
| Mountain peak | (−20, −21) | 24 | – | back-left, never hides 1–5 from the default view |
| Ferry route | berth → (−28, 50) → buoy (−46, 50) → (−40, 38) → berth | – | – | stays inside the slab (|x|,|z| ≤ 56) |

Minimum distance between any two structure sites: 20 m (asserted in `sites.test.ts`), and every site is ≥ 4 m
inside its correct band (beach/dune sites have `d` in 3–8, inland sites `d > 10`). Pairwise distances as placed:
pier–lifeguard 30.5, pier–stall 24.6, pier–hut 22.3, lifeguard–stall 20.2, stall–weather 24.4, others > 30.

Path polyline (worn dirt, 2.2 m): pier root (−9.5, 17) → (−4, 12) → (4, 6) → stall (10, 2) → (17, −8) → dune foot
(21, −14); branch (−4, 12) → (−16, 6) → first-aid hut (−26, 2); branch up the mountain from (−4, 12): switchbacks
(−2, 0), (−3, −9), (−7, −14) → lookout on the second ledge (−12, −17), passing beside the waterfall.

Shells: 14, on the sand band with `d ∈ [1.5, 4]`, at coast angles spaced 360°/16 with ±6° seeded jitter, skipping
the cove sector (θcove ± 18°) and anything within 7 m of a structure site. Fixed list in `sites.ts` (computed once by a
script, pasted as literals, so A's coastline changes cannot move shells into the sea silently; `sites.test.ts` checks
each shell against `createGround().shoreDistance` once A lands).

---

## 4. Shoreline waves, shallow band, dashes

**Shore field** (`terrain/shoreField.ts`): after the heightfield exists, sample `heightAt` on a 256 × 256 grid over
the slab (0.47 m per texel). Land = `h > 0`. Run an exact Euclidean distance transform on the CPU (two-pass
Felzenszwalb 1-D EDT, ≈ 3 ms) twice: distance to land (for sea texels) and distance to sea (for land texels). Pack
into one `DataTexture`, RG8, linear filtering: `R = clamp(seaDist / 16 m)`, `G = clamp(landDist / 4 m)`.
Sea stacks and rocks above water count as land, so they get foam rings too.

**Sea top** (`terrain/water.ts`): one 120 × 120 plane at y = 0 (2 tris; the terrain pokes through it).
Fragment, with `s = seaDist` in metres and `w = worldXZ`:
1. Shallow band: `col = mix(seaShallow, sea, smoothstep(1.5, 9.0, s + 0.8·noise(w·0.12)))`.
2. Foam lines: 3 wave fronts, period `T = 7 s`, phase `p_k = fract(t/T + k/3)`.
   Front position `f_k = 9·(1 − easeOutCubic(p_k))` (rolls in from 9 m to the waterline) plus
   `0.6·noise(w·0.15 + t·0.05)` wobble. Line = 1.4 px-wide stroke at `|s − f_k|` (uses `fwidth(s)` for pixel width),
   alpha `sin(π·p_k)`, broken into dashes where `hash(floor(along/3)) > 0.8` (`along` = noise-based so no seams).
   Near `p → 1` the line thickens to 2.5 px as it "breaks".
3. Drifting dashes: hashed-cell tildes (cells 9 m and 5 m, keep 30% / 14%), scrolled by `uWind · t`
   (wind vector 0.35 m/s from the clock), masked out where `s < 4` so they never mix with foam.
4. Shadow from the toon shadow mask.

**Swash on sand** (terrain material `toonVC` extension, owned by A in `terrainMesh.ts` via its own
`onBeforeCompile` wrapper): sample `G` (land distance). Swash reach `r(t) = 1.6 · max(0, sin(2π t/T − 0.4))`
(synced to the same T: after the front lands, water runs up and pulls back). Wet sand: darken to `sandWet` where
`landDist < r_max` and fade over 3 s after the retreat; foam lace = 1.2 px stroke at `landDist = r(t)` with noise gaps.
Only active on faces with h < 0.6, so grass never gets foam.

**Cut sides** (`terrain/slab.ts`): 4 water-side quads (water shader `side` mode: `seaSide` body, 3 light lines at
1.6 m spacing that wobble `0.25·sin(along·0.35 + i·2.1 + t·0.8)`), 4 soil quads (toon `soil` lit / `soilShade` on the
two faces facing away from the key light, strata every 1 m via `fract`), and a soft contact shadow quad under the slab
(ground-coloured, 12% `shadow`). Note: the sea side lines also mark where the top plane meets the side, matching the
references.

---

## 5. Ambient life

**One clock** (`core/clock.ts`): `clock.t` (seconds of world time, starts at 1 200 s so the timetable is mid-cycle),
`clock.dt`, shared uniform `uTime = { value }`. The engine advances it once per frame; everyone reads it. Reduced
motion: `t` frozen at 1 200 s (a composed pose: ferry docked, flags mid-wave).
`ctx.onTick(fn)` registers `(t, dt) => void`; the engine calls them in registration order. Nothing else owns a timer.

| Thing | Owner | Count | Technique |
|---|---|---|---|
| Gulls | A `life.ts` | 7 | one `InstancedMesh` (body + 2 wings, ≈ 40 tris); wing flap in vertex shader from `uTime + aPhase` (wing vertices tagged by `aWing`); 3 circle around the mountain, 2 over the pier, 2 cross the sea on long ellipses; matrices updated per frame (7 × 16 floats) |
| Beachgoers | A `life.ts` | 12 walking + 8 static (sunbathers on towels, 2 swimmers bobbing in the shallows, a sandcastle kid) | `InstancedMesh` body (8-sided capsule ≈ 60 tris) + head, `instanceColor` shirts from a 6-colour palette list; walkers move along `PATH` and a beach loop polyline by arc length, ping-pong, speed 0.9–1.3 m/s, 4 cm step bob, y from `heightAt`. Height 1.7 m ≈ 1/40 of the mountain (matches the reference scale rule) |
| Palms | A `vegetation.ts` | 34 (+ 60 bushes, 200 grass tufts) | trunk (6 curved segments) and frond crown as 2 `InstancedMesh`; wind chunk (amp 0.18 m crown, freq 1.1); bushes static instanced; tufts no outline (layer `NO_OUTLINE`) |
| Flags (lifeguard, pier, pennant) | B | 4 | 8 × 4 segment plane, wind chunk with amp ∝ `uv.x` |
| Wind gauge cups | B weather | 1 | rotate `cups.rotation.y += dt · 2π · wind/8` |
| Stall smoke | B stall | 6 puffs | `InstancedMesh` of icospheres, each on a 4 s cycle offset by 4/6 s: rise 2.5 m, scale 0.3 → 0.9, alpha 0.7 → 0, drift with wind; `NO_OUTLINE` |
| Ferry trips | B ferry, driven by `core/timetable.ts` | 1 | `ferryAt(t): { phase: 'docked' \| 'leaving' \| 'out' \| 'returning', u: number /*0–1 along route*/, nextDepartureIn: number }`. Cycle 120 s: docked 45 s, leaving 30 s, round the buoy 15 s, returning 30 s. Boat bobs ±0.06 m, 3.1 s; wake = 4 foam chevrons trailing (B). Board shows `NEXT mm:ss` drawn to a 128 × 32 `CanvasTexture`, redrawn once per second |
| Readout | D | – | `TIDE 0.80 M · WIND 12 KN · FERRY 01:24`, from `tideAt(t)`, `windAt(t)` (in `clock.ts`, slow sines) and `ferryAt(t)`, updated 1 Hz via `setInterval` reading `clock.t` |

Rule from the brief: all motion is small and slow; nothing crosses in front of a structure from the default view
(gull circles are placed behind or above them).

---

## 6. Interaction

**World orbit** (`engine/orbit.ts`): drag anywhere on the canvas turns azimuth (−0.25°/px, full 360°) and
elevation (+0.15°/px, clamped 20°–50°); release keeps 0.92 per-frame inertia. No wheel zoom on the world (the brief's
hint is only `DRAG TO TURN · CLICK A BUILDING`, and the page shouldn't trap the wheel). Click vs drag: < 5 px movement
and < 400 ms. Touch: one finger turns.

**Picking** (`engine/picking.ts`): each structure and shell gives an invisible proxy (`hitbox`, box/cylinder, on layer
`PICK` only; the cameras never enable `PICK`). `Raycaster.layers.set(PICK)`, ≤ 20 proxies, so raycasting is O(20)
per pointer move, throttled to once per frame. Proxy → `TargetId` via `userData.target`.

**Hover** (desktop pointer only): cursor `pointer` and the structure root lifts 0.35 m with a 150 ms ease. That is
the whole hint (no outline brighten: it would need a per-object mask pass). Shells: hover/focus shows a small DOM tag with the tool name, positioned at the projected shell point
(`StructureMirror` owns it). Nothing opens on hover.

**Inspect** (`engine/inspect.ts`), states `idle → opening → open → closing → idle`:
- Opening, 1 000 ms total, `easeInOutCubic`:
  - 0–250 ms: structure lifts 1.2 m in place.
  - 150–1 000 ms: it moves to the inspect pose: layer `INSPECT`, scale `s` so its bounding-box height fills 56% of the
    viewport (desk) or 34% (phone), screen centre from `core/layout.ts` (desk: 32% x, 54% y; phone: 50% x, 28% y),
    rotated to its `inspectView.yaw/pitch` relative to the camera. Rendered with the same ortho camera, so "toward the
    camera" is expressed as scale + screen position, which avoids near-plane clipping and perspective mismatch.
  - 0–600 ms: `uBlur` 0 → 1, `uDim` 0 → 0.35.
  - at 500 ms the store flips to `open`; the panel animates in (D, 300 ms opacity + 8 px).
  - `StructureHandle.setInspected(true)` at 500 ms (e.g. lifeguard flag calm → alert).
- **Blur method: separate inspect layer over a blurred render target** (not depth-of-field). Reason: the structure
  must stay perfectly crisp with its own outline while everything else blurs; DoF bleeds blur across the structure's
  silhouette, needs a CoC pass + bokeh, and cannot dim the background independently.
  Pipeline while inspecting: world (layers `WORLD`, `NO_OUTLINE`) → colour + normal at **half** resolution →
  composite with outline → downsample to quarter res → 2 separable 9-tap Gaussian passes (radius ≈ 6 CSS px at full
  blur) → `rtWorldBlur`. Then the inspected group alone (layer `INSPECT`) → its own colour + normal targets with
  transparent clear at full res. Final composite: `bg = mix(world, worldBlur, uBlur)` dimmed toward `ground` by
  `uDim`; `fg` = inspected colour with its own outline; `out = mix(bg, fg, fgAlpha)`. The world keeps animating
  underneath (blurred), the half-res world pass pays for the extra structure pass.
- While `open`: drag rotates the structure's local offset: yaw `±35°` (0.35°/px), pitch `±15°` (0.25°/px), with a soft
  rubber band past the limit (`limit · tanh(x/limit)`). Wheel/pinch zoom: scale × 0.85–1.25. On release, yaw, pitch
  and zoom spring back to 0 with a critically damped spring, ω = 9 rad/s (≈ 600 ms).
- Close: `Esc` (one `keydown` on `window`, owned by C), the panel's Back button (D calls `store.requestClose()`), or a
  click/tap on the blurred area (picking misses the inspected proxy). Closing = the opening timeline reversed, 800 ms;
  `setInspected(false)` at the start; panel hides first (D, 150 ms). While not `idle`, world orbit and hover are off.
- Opening another structure while one is open: close first, then open (queue one request).

**Focus and screen readers**:
- `<canvas aria-hidden="true">`; the scene is described by the DOM mirror.
- `StructureMirror` (C): a `<nav aria-label="Projects on the island">` with 5 `<button>`s ("eBangka: ferry at the
  pier", …) then a `<div role="group" aria-label="Seashells: tech stack">` with 14 buttons ("Seashell: Python").
  Each button is absolutely positioned over its structure's projected bounding box, transparent,
  `pointer-events: none` (the canvas owns the mouse), with a `:focus-visible` 2 px ink ring. Positions update only
  when the camera moves or on resize. DOM order = Tab order: left panel → résumé button → 5 structures (1–5) → shells.
- Focusing a structure button = hover state (lift). `Enter`/`Space` = open. Shell buttons only show the name tag.
- On `open`, D's panel (`role="dialog"`, `aria-modal="true"`, `aria-labelledby` = its heading) moves focus to its
  heading (`tabIndex = -1`, `preventScroll`) and traps Tab inside the panel. On close, C focuses the mirror button
  of the structure that was open (it stored the id). An `aria-live="polite"` region (D) announces "eBangka opened".

**Reduced motion** (`matchMedia('(prefers-reduced-motion: reduce)')`, live-updating): clock frozen, no rAF loop,
on-demand renders; open/close jump straight to the end state (structure in its inspect pose, full blur, panel shown)
with no flight; drag-rotate still works on direct manipulation but snaps back on release; world drag has no inertia;
readout shows a static line.

**Phone** (`layout = 'phone'` when `width ≤ 720` or `(pointer: coarse) and (orientation: portrait)`):
- Island fills the screen; D's top strip (name 11px tracked, résumé button 10px) is ≈ 56 px tall; camera fit leaves
  that strip free. Bottom-left hint becomes `DRAG · TAP A BUILDING`; readout hidden.
- Tap = click. Inspect pose from `layout.ts` phone rect (upper area), and the project panel renders as a bottom sheet:
  slides up 320 ms, max-height 58 vh, scrolls internally, drag-down on the grab bar (> 80 px) or Back closes.
- Render scale cap 1.5 on phones (adaptive rule still applies).

---

## 7. Module boundaries and shared interfaces

Four builders, disjoint files (section 1 tree). Everything in `src/world/core/` and the step-0 files is frozen after
step 0; a builder who needs a change asks the coordinator, who edits it once for everyone.

### `core/types.ts` (exact)
```ts
import type * as THREE from 'three'
import type { ColorKey } from './palette'

export type StructureId = 'ferry' | 'lifeguard' | 'stall' | 'weather' | 'firstaid'
export type ShellId = 'python' | 'csharp' | 'dart' | 'typescript' | 'dotnet' | 'fastapi' | 'flutter'
  | 'nextjs' | 'react' | 'threejs' | 'postgresql' | 'pytest' | 'git' | 'githubactions'
export type TargetId = StructureId | `shell:${ShellId}`

export interface Ground {
  size: number                                  // slab side, 120
  heightAt(x: number, z: number): number        // terrain surface y (may be < 0 under the sea)
  shoreDistance(x: number, z: number): number   // signed metres, + inland, − at sea
}

export interface Tick { (t: number, dt: number): void }

export interface MaterialKit {
  toon(key: ColorKey, opts?: { side?: THREE.Side; wind?: { amp: number; freq: number; height: number }; emissive?: number }): THREE.Material
  toonVC(opts?: { wind?: { amp: number; freq: number; height: number } }): THREE.Material
  normalTwin(m: THREE.Material): THREE.Material
}

export interface WorldCtx {
  ground: Ground
  mats: MaterialKit
  uTime: { value: number }
  wind: { dir: THREE.Vector2; speed: number }   // m/s, updated by the clock each frame
  reducedMotion: boolean
  onTick(fn: Tick): void
  rng(seed: number): () => number               // seeded mulberry32; no Math.random in builders
}

export interface Site { x: number; z: number; yaw: number; footprint: number }

export interface StructureHandle {
  id: StructureId
  root: THREE.Group          // origin = ground contact at the site centre, local +z = front; placed by the engine
  hitbox: THREE.Object3D     // invisible proxy, local to root; engine moves it to Layers.PICK
  height: number             // bounding height in metres (inspect scaling)
  inspectView: { yaw: number; pitch: number }   // preferred 3/4 pose in radians relative to camera
  update: Tick               // per-frame motion (flags, cups, smoke, ferry)
  setInspected(on: boolean): void
  dispose(): void
}

export interface StructureModule {
  id: StructureId
  name: string               // "eBangka", used by the mirror and the panel
  object: string             // "Ferry at a wooden pier"
  build(ctx: WorldCtx, site: Site): StructureHandle
}

export interface ShellsHandle {
  root: THREE.Group          // world space (one InstancedMesh + atlas)
  items: { id: ShellId; label: string; position: THREE.Vector3; hitbox: THREE.Object3D }[]
  update: Tick
  dispose(): void
}

export interface EnvironmentHandle {
  root: THREE.Group          // terrain, slab, sea, rocks, stream, vegetation, life
  update: Tick
  dispose(): void
}

export interface WorldApi {
  open(id: StructureId): void
  close(): void
  dispose(): void
}
```

Build entry points (one each, nothing else is imported across builders):
- A: `terrain/heightfield.ts` → `export function createGround(): Ground`;
  `terrain/index.ts` → `export function buildEnvironment(ctx: WorldCtx): EnvironmentHandle`.
- B: `structures/index.ts` → `export const STRUCTURES: StructureModule[]` and
  `export function buildShells(ctx: WorldCtx): ShellsHandle`.
- C: `engine/createWorld.ts` → `export function createWorld(canvas: HTMLCanvasElement): WorldApi`, mounted by
  `ui/WorldCanvas.tsx`.
- D: `ui/Ui.tsx` (default export) and `content/projects.ts` →
  `export const PROJECTS: Record<StructureId, { index: string; kicker: string; title: string; role: string; summary: string; facts: [string, string][]; points: string[]; status?: 'in progress' }>`.

### `core/store.ts` (exact; the only channel between world and DOM)
```ts
export type Phase = 'idle' | 'opening' | 'open' | 'closing'
export interface UiState {
  ready: boolean                       // world built and first frame drawn
  phase: Phase
  target: StructureId | null           // structure being inspected
  hover: TargetId | null
  layout: 'desk' | 'phone'
  reducedMotion: boolean
}
export const store: {
  get(): UiState
  set(p: Partial<UiState>): void       // C writes phase/target/hover/ready; layout + reducedMotion set by the store itself
  subscribe(fn: () => void): () => void
  requestOpen(id: StructureId): void   // anyone; C listens
  requestClose(): void                 // anyone (D's Back); C listens
  onRequest(fn: (r: { type: 'open'; id: StructureId } | { type: 'close' }) => void): () => void
}
export function useUi(): UiState       // useSyncExternalStore wrapper for D
```

### Other step-0 constants
- `core/layers.ts`: `WORLD = 0, NO_OUTLINE = 1, INSPECT = 2, PICK = 3`.
- `core/layout.ts`: `INSPECT_RECT = { desk: { cx: .32, cy: .54, h: .56 }, phone: { cx: .5, cy: .28, h: .34 } }`,
  `PANEL = { desk: { right: 36, top: 54, width: 340 }, phone: { maxHeight: '58vh' } }` (px). D must place the panel
  inside `PANEL`; C places the structure inside `INSPECT_RECT`.
- `core/sites.ts`: `SITES: Record<StructureId, Site>`, `MOUNTAIN`, `COVE`, `PATH`, `STREAM`, `FERRY_ROUTE`,
  `SEA_STACKS`, `SHELLS: { id: ShellId; x: number; z: number }[]`, `SLAB = { size: 120, waterDepth: 5, soilDepth: 4 }`.
- `core/clock.ts`: `clock { t, dt, uTime }`, `tideAt(t)`, `windAt(t)`, `advance(dt)`.
- `core/timetable.ts`: `ferryAt(t)` (section 5), `formatMmSs(s)`.
- `content/shells.ts`: `SHELL_TOOLS: { id: ShellId; label: string; icon: string /* simple-icons slug */ }[]`
  (Python, C#, Dart, TypeScript, .NET, FastAPI, Flutter, Next.js, React, Three.js, PostgreSQL, pytest, Git,
  GitHub Actions; xUnit and Blender dropped to keep 14).

### Builder rules
- **A (terrain + sea + waves + ambient life)**: owns `world/terrain/**`. May import `core/*`. Never builds structures.
  Gets sites from `sites.ts` to flatten pads, route paths and keep palms/rocks ≥ footprint + 2 m away from sites.
- **B (structures + shells)**: owns `world/structures/**`. Each factory: modelled at real scale around its origin,
  10–30 props each (brief), static parts merged with `bakeStatic`, moving parts flagged `userData.dynamic`, repeated
  props (planks, cups, stones, crates) instanced. Only palette keys, never hex. Ground y from `ctx.ground.heightAt`
  for things away from the origin (stepping stones, tide pole). Each factory testable alone with
  `?only=<id>` (C's bootstrap renders just that structure on a flat ground).
- **C (engine)**: owns `world/engine/**`, `ui/WorldCanvas.tsx`, `ui/StructureMirror.tsx`, `ui/ClientWorld.tsx`.
  Places structures at `SITES`, moves hitboxes to `PICK`, runs all ticks.
- **D (DOM UI)**: owns `ui/Ui.tsx`, `LeftPanel`, `Corners`, `ProjectPanel`, CSS modules, `globals.css`,
  `content/projects.ts`. Reads `useUi()`, calls `store.requestClose()`. Never touches three.

### Step 0 scaffold (coordinator, before builders start)
1. `kei-west/` Next app: `package.json` (deps: next 16.3.1, react/react-dom 19.2.8, three ^0.187, simple-icons;
   dev: typescript, @types/three, @types/react, @types/react-dom, @types/node), `tsconfig.json` (strict, `@/*` → `src/*`),
   `next.config.ts` (empty), `app/layout.tsx`, `app/page.tsx`, `app/globals.css` with the taste tokens.
2. All of `world/core/*` with the final signatures above and working implementations (they're small): palette +
   uniforms, materials (toon ramp, wind chunk, normal twin, `bakeStatic`), clock, timetable (+ test), sites (+ test),
   layout, store, layers, `ground-stub.ts` (radial island with the real coastline `R(θ)`, no mountain).
3. Stubs so the app runs end to end: `terrain/index.ts` returns sea plane + stub ground mesh; each structure file
   returns a coloured box of the right footprint with a hitbox; `buildShells` returns 14 spheres;
   `engine/createWorld.ts` renders with a fixed ortho camera, no outline; `ui/Ui.tsx` renders the left panel text.
4. `npm run check` and `npm test` pass; `npm run dev` shows boxes on a disc of sea. Commit. Then A, B, C, D start.

---

## 8. Performance budget

Target: **60 fps at 1920 × 1080, DPR 1** and **≥ 50 fps at DPR 1.5–2 (capped 3.7 Mpx)** on a mid laptop
(Intel Iris Xe or GTX 1650-class, Chrome). CPU per frame ≤ 4 ms.

| Item | Budget |
|---|---|
| Draw calls, colour pass | ≤ 130 (terrain 1, sea 1, slab 3, rocks 3, stream 3, vegetation 5, life 4, each structure ≤ 15 after bake → 75, shells 2) |
| Draw calls, normal pass | same set minus `NO_OUTLINE` (≈ 115) |
| Draw calls, shadow pass | ≤ 70 (casters listed in section 2) |
| Triangles per pass | ≤ 350 k (terrain 9 k, rocks 25 k, vegetation 45 k, life 3 k, structures ≤ 40 k each = 200 k, shells 3 k, rest 10 k) |
| Programs | ≤ 10 (toon, toon+wind, toonVC, toonVC+swash, normal, normal+wind, water, foam/smoke, composite, blur) |
| Textures | shore field 256² RG8, logo atlas 512² , board 128 × 32, render targets |
| JS | three tree-shaken + app ≤ 260 kB gzip on first load; world chunk loaded after the DOM chrome paints |
| Build time of the world | ≤ 250 ms on the target laptop (heightfield + EDT + meshes + bakes) |

Verification:
- `?stats` query (C, dev and prod): a corner overlay with fps (1 s mean), frame ms, `renderer.info.render.calls` and
  `.triangles` per pass, programs count, render scale. Also exposed as `window.__kw.stats()` for scripts.
- Playwright check (C, `scripts/perf-check.mjs`): open `/?stats`, wait 4 s, assert calls ≤ 130 and triangles ≤ 350 k
  per pass, programs ≤ 10, no console errors; then open each structure via the mirror button (Tab + Enter) and Esc,
  assert focus returned to the same button. (fps from headless Chrome is not trusted.)
- Manual fps check on the owner's laptop: Chrome Performance panel, 10 s idle + 3 inspect cycles, no long frames
  > 33 ms after warm-up; repeat with DevTools CPU 4× slowdown to confirm the adaptive scale steps down.
- Each builder runs `?only=<id>` and reports that structure's draw calls and triangles against its 15 / 40 k share.
