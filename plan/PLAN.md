# PLAN: the portfolio island (single source of truth)

Inputs: `../BRIEF.md` (settled, never reopened), `A-architecture.md` (engine, terrain, interaction),
`B-design.md` (art, detail, UI, copy, motion), taste canvas `../../taste/little-world/index.html`.
**This file wins over A and B wherever they differ.** Where this file is silent, A rules on technique
and B rules on looks, copy and motion. Section refs below look like `A§3` or `B§1.2`.

Project folder: `PORTFOLIO/island/` (a standalone Next app; it used to be called "kei-west").

---

## 0. Owner rulings (applied on top of A and B)

1. **No name or brand.** No `KEI WEST` anywhere: not in the corner, the title, code identifiers or comments.
   The top-right corner stays **empty**. Page `<title>` is exactly `Krystelle Antonette M. Eledia`.
2. **No links and no pictures in project panels.** The only `<a>` on the page is the résumé download.
3. **Backend is not a theme.** Each project is sold on its own true facts. The word "backend" does not appear
   in any hook, fact or role line (see §3 copy). The brief's left-panel description stays word for word.
4. **More detail than the references.** The counts in this plan are floors, not targets. Bare-minimum models
   get bounced.
5. **B's contrast fixes stand:** information labels in `#5a666f`, ink `#1d2730` on the orange button, smallest text 11 px.
6. **World view:** drag to turn within a gentle range only, **no zoom of any kind**, no wheel handler on the world.

## 1. Stale references in A and B (read these as corrected; A and B are not edited)

| Where | Stale | Read as |
|---|---|---|
| A§1 tree root, A§7 step 0 item 1 | `kei-west/` | `island/` |
| A§8 | `window.__kw.stats()` | `window.__island.stats()` |
| A§7 builder rules, A§8 | `?only=<id>` | `?solo=<id>` (§6 here) |
| B title line, B intro | "Kei West · Plan B", `kei-west/BRIEF.md` | Plan B, `island/BRIEF.md` |
| B§4.3 item 1, B§5.6 "Top-right" | `KEI WEST` | nothing (corner empty) |
| B§5.6 "Page `<title>`" | `Krystelle Eledia · Kei West` | `Krystelle Antonette M. Eledia` |
| B§5.2–5.4 | "Backend contributor", "Backend tests" | §3 copy here |

---

## 2. Conflicts resolved (one line each)

**Units and coordinates**
1. World size: A wins. Slab 120 × 120 m, sea top y = 0, water side 5 m, soil 4 bands × 1 m. Island about 84 × 78 m, peak 26 m. B's 140 / 30 / 104 × 92 numbers are void. B's model sizes (real metres) stay as written.
2. Camera frame: A wins. The default camera looks from the (+x, +z) corner. B's polar angles (`a = 2.3`, …) and "front-left camera" are void. Placement comes only from `core/sites.ts`. The brief calls the canvas `island` piece "shape idea only".
3. Mountain: A's heightfield at M (−20, −21), peak 26 m. Add B's second, lower summit (21 m) at (−9, −27) with a saddle between. A's 3.2 m terraces give B's ledges at 9.6, 16 and 22.4 m. Lookout on the 16 m ledge at A's (−12, −17).
4. Waterfall drop is what the terrain gives between A's spring (−11, −15) and pool (−8, −8), at least 6 m. B's "10 u" is void.
5. Stall to stepping stones: there is no stream mouth at the stall. B's "stones cross the stream" is dropped. The 7 stones run in the stall's local +z, from its front step out to the path, 1.3 m apart. Each stone's y comes from `heightAt`.
6. Footbridge (B§1.6 item 12) is dropped, because no path crosses the stream. `sites.test` asserts that. If a later path change crosses it, B adds the bridge in `furniture.ts`.
7. Mountain switchbacks: A's polyline (3 turns) stands. B's "6 turns" is void. The detail goes into edging stones, rope rails and cairns.

**Part sizes vs placement**
8. Sites have a **zone radius r** that holds the structure and all its props. A's footprint numbers are replaced by: ferry 10, lifeguard 9, stall 9, weather 9, first-aid 7. Props never leave the zone, except that the ferry pier and berth extend over the cove water.
9. Spacing rule: centre distance ≥ rA + rB + 4 m, asserted in `sites.test`. This replaces A's flat 20 m and B's 18 u. It forces **the stall to move to (8, 0)**, facing (21, 19). All other A sites stand. The path waypoint "stall (10, 2)" becomes (8, 0).
10. Pier: A's length wins (root (−9.5, 17) to head (−14, 30), 14 m), with B's T-head of 10 × 4 m and B's 14 × 4.2 m ferry moored broadside on the head's outer face. The berth is computed in the ferry's local space. `FERRY_ROUTE` starts and ends there.
11. Weather dune: the mound and its dune grass are terrain (A). B builds the station, the boardwalk and the sand fences on top. A's pad flattening keeps the dune top flat inside r = 9.
12. Channel buoys (4) and the mooring buoy move to A (sea life). They sit far outside the ferry zone, and they would fly away with the inspect group if they belonged to it.
13. Shells: 14, on the sand band `d ∈ [1.8, 3.5]`, at coast angles θ ∈ [−150°, 170°] measured from C (−3, −3). The cove sector θ ∈ 108° ± 18° is skipped. Shells are ≥ 6 m apart and ≥ 3 m outside every zone. B's "2 in tide pools, 1 by the sandcastle" is dropped.

**Palette and shading**
14. One merged palette (§5.2). Where the names clash, B's names win: `red` not `roofRed`, `trunk` not `woodDark`, `leaf` not `palmLeaf`, `hull` not `white`, `cabinShade` not `steel`, `grassShade #98b863` not `grassDark`, `rockDark #7d6e5b`, `lamp` not `glow`, `seaCut` not `seaSide`. A's `sandWet`, `path`, `shadow` and `smoke` stay. B's inline hexes become keys `concrete`, `starfish` and `shellC`.
15. Toon ramp: A's two-tone smoothstep, with lo = hi × 0.62 (taken from the reference code). B's "3 steps × 0.78" is void.
16. Draw calls vs detail vs night mode: static parts are baked into **one palette-indexed mesh** (`aPal` vertex attribute plus a 64-entry `uPalHi/uPalLo` uniform array). This replaces A's one-mesh-per-material bake and `toonVC`. A structure costs about 1 static draw plus its moving parts, and a theme switch is still a uniform lerp.
17. Thin parts under 0.15 m (ropes, guy wires, cables, railing ropes) go on layer `NO_OUTLINE` as one separate mesh. This is how B's "skip outline" rule fits A's screen-space outline.

**Motion vs engine**
18. Foam: A's period T = 7 s with 3 fronts a third out of phase (one lands every 2.3 s), swash run-up 1.6 m synced to T. B's 3.6 s and ±0.15 u are void (too small to read at 120 m).
19. Water dashes: A's shader technique, with B's look as the target: 60–90 visible dashes, drift 0.3 m/s along the wind direction, none inside the shallow band.
20. Cut-side light lines: 2 (canvas and B), not A's 3.
21. Smoke: a pool of 4 puffs, one spawned every 1.2 s, 4 s life, rising 0.6 m/s, scale 0.25 → 0.9, drifting 0.3 m/s with the wind, `smoke` key, `NO_OUTLINE`.
22. Timetable (120 s): boarding 0–40 (gangway down), gangway up 40–42, leaving 42–72, out 72–90, returning 90–120. The clock starts at t = 1200. Reduced motion freezes it at 1220 (docked and boarding).
23. Wind: `windAt(t)` gives `{ knots: 11·g, gust: g = 1 + 0.1·sin(2πt/7), dir: NE }`. Anemometer 0.8 rev/s × g. Vane, windsock, smoke and dash drift all follow `ctx.wind.dir`.
24. Tide: `tideAt(t) = 0.8 + 0.3·sin(2πt/90)` metres. It drives the tide-pole float (offset by −0.8) and the readout. The sea plane does not move.
25. Departure board: A's 128 × 32 CanvasTexture with a real `NEXT m:ss` or `BOARDING` line, redrawn at 1 Hz, plus B's two rows of unreadable cells. The brief says the board counts down.
26. Walkers: A owns 12 walkers at 0.7–1.0 m/s, with legs swinging ±20° at 2 Hz and a 1 s pause at each end. People inside zones belong to B. Both use the shared `core/people.ts` from step 0.
27. Gulls: A owns the 7 flying gulls. Perched gulls are structure props (B).
28. On tab return the clock resumes where it stopped (A). B's "jump to wall time" is void.

**Interaction and timings (one table, §5.6)**
29. Open timeline: B's timings, with these engine events. Phase `opening` at 0. Lift 1.5 m over 0–220 ms. Flight over 120–900 ms. Blur and dim over 0–600 ms (dim 0.40). Phase `open` at 380 ms, which starts the panel. `setInspected(true)` at 600 ms. D moves focus to the panel's `<h2>` at 800 ms.
30. Close timeline: phase `closing` at 0 (panel out in 180 ms, `setInspected(false)` at 0). Structure returns over 80–730 ms. Blur clears over 150–650 ms. Phase `idle` at 730 ms, then C focuses the mirror button.
31. Inspect size and place: A's fixed `cx/cy/h` fractions are replaced by `inspectBox(w, h, layout)`, a pixel box in the free area. C fits the structure's projected `bounds` into it (contain), with height capped at 0.48 × viewport height. Desk: x from 396 to w − 436, y from 96 to h − 72. Phone: x from 16 to w − 16, y from 76 to 0.42·h.
32. Inspect drag: yaw ±35° at 0.35°/px, pitch ±15° at 0.25°/px, rubber band `limit·tanh(x/limit)`, spring back with ω = 9 (A). Zoom 0.90–1.15 from wheel or pinch (B's smaller range). Keyboard: arrows 5°, `+`/`−` zoom (B; added to C).
33. Hover: lift 0.3 m in 150 ms, pointer cursor, corner hint text swap. No outline brighten, because that needs a per-object mask pass (A).
34. Switching straight from one open structure to another is impossible: the mirror is `inert` while open, and a click on the blur closes. No request queue (B over A).
35. World orbit (owner ruling): azimuth 45° ± 30°, elevation 30° (range 25–38°), 0.25°/px and 0.15°/px, soft rubber band at the limits, inertia 0.92 (none under reduced motion), no wheel listener, `touch-action: none`.

**Layout**
36. Breakpoint: `phone` when width < 1100 or height < 600, else `desk`. A's 720 and B's 900 are both void (at 900–1099 the two panels leave no room for the structure). One function in `core/layout.ts` decides it.
37. Project panel geometry: B's values (right 32, top 96, width 380, max-height `calc(100vh − 168px)`). Phone sheet max-height **58vh**, so the structure box (top 42%) never collides with it.
38. Phone strip: B's (about 64 px, name 13 px, button 44 px tall, 11 px text). A's 11/10 px sizes fail the 11 px floor. Hint `DRAG TO TURN · TAP A BUILDING`. Readout hidden below 600 px wide.
39. World framing: fit the 8 slab corners into the viewport (margins 32 px, phone: under the 64 px strip), then shift the centre 6% right on desk. C asserts that the projected slab top never overlaps the left-panel box (32, 36, 340 × 330).

**Accessibility mirror**
40. Panel: `role="dialog"`, `aria-modal="true"`, focus trapped (A over B's non-modal), because the world behind it is blurred and inert. The résumé link stays mouse-clickable.
41. Mirror labels: B's strings (`eBangka, ferry pier. Open project.` …), from `content/structures.ts`. A visually hidden scene description (B's scene `aria-label` text) sits before the `<nav>`. The canvas is `aria-hidden`.
42. Shells: **one tab stop** with roving tabindex, arrow keys, group named `Seashells, 14 tools` (B over A's 14 tab stops). Click or tap only shows the tag (tap: for 2 s).
43. Shell reaction ownership: the 3D lift, tilt and brand-colour fill is B (`ShellsHandle.setActive`). The DOM tag is C (`StructureMirror`), styled per B§3.7.
44. Reduced motion: still scene, instant open and close, readout shows **one static line** (A over B: a ticking countdown next to a frozen docked ferry would contradict itself).
45. System back: D pushes a history entry on `open` on every layout, and `popstate` calls `requestClose()`. A close started elsewhere calls `history.back()` once and ignores the echo.

**Ownership and interfaces**
46. Names live in one place: `content/structures.ts` (step 0). `StructureModule` loses `name`/`object`. D's `projects.ts` holds panel copy only.
47. Path furniture and the lookout (B§2.3 item 3, B§1.6 items 5–6) go to B in `structures/furniture.ts`, because they use `kit.ts`. The path surface, edging stones, cairns, hedges, goats, tide pools, boats and driftwood go to A.
48. People: one shared low-poly person (`core/people.ts`, step 0) with poses stand, sit, lie, walk and arm-up, so A's walkers and B's crowds match.
49. Loading, failure and solo state go through the store (`progress`, `failed`, `solo`), so D never imports three.
50. Tests run under Node 24 type stripping. Everything in `src/world/**` and `src/content/**` uses **relative imports with `.ts` extensions** and no enums, so `node --test` resolves them. `@/` is allowed only in `app/` and `ui/`.
51. Shell icons: simple-icons 16.41 has **no `csharp`**, so C# is swapped for Blender (B§3.10's fallback). `threejs` maps to slug `threedotjs` and `nextjs` to `nextdotjs`. The paths are generated once into `content/shells.ts`, so there is no runtime dependency.
52. The parent `PORTFOLIO` app type-checks `**/*.ts`, which would pull in `island/`. Step 0 excludes `island` in the root `tsconfig.json` and the root `eslint.config.mjs`.
53. Dev port 3100 (`next dev -p 3100`), so the island never clashes with the parent app on 3000. The canvas pieces point at it.

---

## 3. Copy (final; D puts it in `content/projects.ts`, word for word)

Rules (B§5): present tense for what the thing does, past tense for what Kei built. No em dashes, no links, no
adjectives without facts, no "backend".

**eBangka** · `01 / 05 · FERRY PIER`
- Hook: When the next Pasig River ferry leaves, and which station is nearest.
- Facts:
  1. Covers all 13 stations of the Pasig River Ferry from static MMDA-style schedules. No GPS needed.
  2. Finds the next departure and the wait with a binary search over pre-sorted departure minutes (Transform & Conquer, then Decrease & Conquer).
  3. Picks your nearest station from your location with the Haversine distance.
  4. Live countdown, a "time machine" for any hour of the day, and favourite stations.
- ROLE `Built solo, API to map` · TYPE `Own project` · STACK `Node.js · Express · Leaflet · OpenStreetMap · vanilla JS`

**EMMA** · `02 / 05 · LIFEGUARD TOWER`
- Hook: An emergency monitoring app that helps teams track and manage incidents.
- Facts:
  1. Built the app's map feature in Flutter.
  2. Built the navigation UI that moves people between the app's screens.
- ROLE `Map and navigation` · TYPE `Academic` · STACK `Flutter · Dart`

**AsikaGo** · `03 / 05 · MARKET STALL`
- Hook: Turns a Pasig micro-business into a step-by-step registration roadmap.
- Facts:
  1. A C# rules engine builds the roadmap from business type, category and city.
  2. Exclusion precedence decides which rules win when they overlap.
  3. Deterministic ordering: the same business always gets the same steps and requirements, in the same order.
  4. xUnit tests cover 12 registration scenarios, plus rule exclusions, location filters and ordering.
- ROLE `Rules engine and tests` · TYPE `Academic` · STACK `C# · xUnit`

**Assay Research** · `04 / 05 · WEATHER STATION`
- Hook: Compares AI research agents with tests that run the same way every time.
- Facts:
  1. Placed 20th of 233 teams in the Bifrost track of the Global AI Hackathon.
  2. Built three Python research-agent variants on Tavily search and Bifrost-routed model calls.
  3. Proposed and built a cheaper-model-first strategy: a larger model steps in only when draft checks fail.
  4. Runs extra searches and keeps unresolved claims apart.
  5. Tests cover agent behaviour, model escalation, unsupported claims, rate limits, timeouts and HTTP failures.
- ROLE `Agents and tests, team of 3` · TYPE `Hackathon` · STACK `Python · Tavily · Bifrost`

**Medical-AI project** · `05 / 05 · FIRST-AID HUT`. A status pill `IN PROGRESS` with the 4 px mustard square
(B§4.4 item 7). Nothing else.

Micro-copy: B§5.6, minus the `Top-right` and `Page <title>` rows (see §0). Meta description: `Krystelle Antonette M.
Eledia, Computer Science student at the Polytechnic University of the Philippines. Five projects, shown as a
small 3D island.`

---

## 4. Step 0: scaffold (coordinator, before any builder starts)

Goal: a running app with every shared file final, stubs everywhere else, and all gates green.

### 4.1 Files

| File | Content |
|---|---|
| `island/package.json` | name `island`, private. deps: `next 16.3.1`, `react 19.2.8`, `react-dom 19.2.8`, `three ^0.187.0`. devDeps: `typescript ^5`, `@types/three ^0.187.0`, `@types/react ^19`, `@types/react-dom ^19`, `@types/node ^24`, `eslint ^9`, `eslint-config-next 16.3.1`, `simple-icons 16.41.0`. Scripts: `dev` = `next dev -p 3100`, `build` = `next build`, `start` = `next start -p 3100`, `lint` = `eslint .`, `check` = `tsc --noEmit`, `test` = `node --test "src/**/*.test.ts"`. Then run `npm install` in `island/` (its own `node_modules`). |
| `island/tsconfig.json` | strict, noEmit, `moduleResolution: bundler`, `allowImportingTsExtensions: true`, `erasableSyntaxOnly: true` (if TS ≥ 5.8), jsx `react-jsx`, Next plugin, `@/*` → `./src/*`, exclude `node_modules`. |
| `island/eslint.config.mjs` | same shape as the parent's (core-web-vitals + typescript), ignores `.next/**`, `next-env.d.ts`. |
| `island/next.config.ts` | `turbopack.root` set to the island folder (absolute, from the config file's own location), so Next does not adopt the parent's lockfile. Read `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/turbopack.md` first. |
| `PORTFOLIO/tsconfig.json`, `PORTFOLIO/eslint.config.mjs` | add `"island"` to `exclude` / `"island/**"` to `globalIgnores`. Nothing else in the parent changes. |
| `src/app/layout.tsx` | `<html lang="en">`, metadata title `Krystelle Antonette M. Eledia`, the description from §3, viewport, imports `globals.css`. Frozen. |
| `src/app/page.tsx` | Server Component: `<ClientWorld/><Ui/>`. Frozen. |
| `src/app/globals.css` | tokens copied from the canvas `:root`, plus `--label: #5a666f`, plus a CSS mirror of the palette keys used in the UI. Base: `html, body { margin: 0; height: 100%; overflow: hidden; background: var(--ground) }`, mono font. Handed to D afterwards. |
| `src/world/core/types.ts` | A§7 types **with these changes**: `StructureModule = { id; build(ctx, site): StructureHandle }` (no name/object). `StructureHandle` adds `bounds: THREE.Box3` (local, docked pose; inspect fit and solo framing use it, never live geometry) and `setInspected(on: boolean, instant?: boolean)`. `ShellsHandle` adds `setActive(id: ShellId \| null): void`. `EnvironmentHandle` adds `counts: Record<string, number>`. `WorldCtx` adds `mode: 'world' \| 'solo'`. `MaterialKit` becomes `{ toon(key, opts?), toonPal(opts?: { wind?, swash?: boolean }), normalTwin(m) }`. `ShellId` replaces `csharp` with `blender`. Add `type SoloId = StructureId \| 'shells'`. |
| `src/world/core/palette.ts` | merged palette (§5.2), `PALETTE_KEYS` (stable order = `aPal` index), `U`, `ULo`, `uPalHi`, `uPalLo` (64-entry uniform arrays), `setPalette(p, t)`. The only file with hex literals (besides `globals.css` and generated `content/shells.ts`). |
| `src/world/core/materials.ts` | `toon()`, `toonPal()` (palette-indexed ramp; optional per-face `aShade` multiplier ±4%), wind vertex chunk (`aPhase` attribute), `normalTwin()`, `bakeStatic(group)`. `bakeStatic`: (1) before merging, it collects `userData.part` / `userData.prop` names into `root.userData.manifest = { parts: string[], props: string[] }`; (2) it merges every non-dynamic, non-instanced toon mesh into one `toonPal` mesh per (wind or not) × (outline layer or `NO_OUTLINE`), writing `aPal` from `material.userData.key`. |
| `src/world/core/layers.ts` | `WORLD 0, NO_OUTLINE 1, INSPECT 2, PICK 3`. |
| `src/world/core/clock.ts` | `clock { t: 1200, dt, uTime }`, `advance(dt)`, `tideAt`, `windAt` (§2 items 23–24), `FROZEN_T = 1220`. No three import (D reads it). |
| `src/world/core/timetable.ts` (+ `.test.ts`) | `ferryAt(t): { phase: 'docked' \| 'leaving' \| 'out' \| 'returning'; boarding: boolean; u: number; nextDepartureIn: number }`, `formatMmSs(s)` → `3:47`. Tests: phases tile 120 s exactly; `nextDepartureIn` falls by 1 per second between departures and jumps up only at 42 s; `boarding` true only in 0–40. |
| `src/world/core/sites.ts` (+ `.test.ts`) | `SITES` with the zone radii and the stall at (8, 0) (§2 items 8–9), `MOUNTAIN` (+ `SUMMIT2` (−9, −27)), `COVE`, `PATH` (A§3 polyline with the stall point moved), `STREAM`, `FERRY_ROUTE`, `SEA_STACKS`, `SHELLS` (14 literals placed by `scripts/place-shells.mjs` on the stub coastline per §2 item 13, coast order = tag order in §5.3), `SLAB`. Tests: spacing rule (item 9); every site's `d` is in its band (beach/dune 3–8, inland > 10) on the stub ground; shells ≥ 6 m apart and ≥ 3 m outside every zone; no `PATH` segment crosses `STREAM`; everything inside \|x\|,\|z\| ≤ 56. |
| `src/world/core/layout.ts` (+ `.test.ts`) | `layoutFor(w, h): 'desk' \| 'phone'` (§2 item 36), `inspectBox(w, h, layout)` (item 31), `LEFT_PANEL_BOX`, `PANEL` (item 37), `STRIP_H = 64`. Test: at 1100×700, 1280×720, 1440×900, 1920×1080 and 390×844 the box has positive size and avoids both panels / the strip and sheet. |
| `src/world/core/store.ts` | A§7 store with `UiState` = `{ ready; progress: number /*0–1*/; failed: boolean; phase; target; hover; layout; reducedMotion; solo: SoloId \| null }`. `layout`, `reducedMotion` and `solo` (from `?solo=` on `location.search`, validated, else null) are set by the store itself. `useUi()`. |
| `src/world/core/people.ts` | low-poly person at 1.7 m (8-sided body, head, two legs, two arms; about 90 tris), poses `stand \| sit \| lie \| walk \| armUp`, shirt keys `red, sea, mustard, canvasWhite, teal, ink`, skin keys `skinA..C`. Returns tagged meshes ready for `bakeStatic`, plus `peopleInstanced(ctx, list)` for walkers. |
| `src/world/core/ground-stub.ts` | the real coastline `R(θ)`, beach slope, flat inland, no mountain. |
| `src/world/core/no-hex.test.ts` | fails if any file under `src/` other than `palette.ts`, `globals.css` or `content/shells.ts` contains `#[0-9a-fA-F]{3,8}\b` as a colour. |
| `src/content/structures.ts` | `STRUCTURE_INFO: Record<StructureId, { order: 1–5; name; object /* 'ferry pier' */; label /* 'FERRY PIER' */; aria /* B§5.6 string */ }>`, `ORDER: StructureId[]` = ferry, lifeguard, stall, weather, firstaid. |
| `src/content/shells.ts` | generated by `scripts/gen-shell-icons.mjs` from simple-icons: 14 × `{ id, label, slug, hex, path }` in coast order: Python, TypeScript, .NET, Dart, Flutter, FastAPI, React, Next.js, Three.js, PostgreSQL, pytest, Git, GitHub Actions, Blender. |
| stubs | `terrain/index.ts` (sea plane + stub ground mesh), `terrain/heightfield.ts` (re-exports the stub as `createGround`), 5 structure files (a coloured box of zone size with a hitbox and `bounds`), `structures/shells.ts` (14 spheres), `structures/furniture.ts` (empty group), `structures/index.ts` (`STRUCTURES`, `buildShells`, `buildFurniture`), `engine/createWorld.ts` (fixed ortho camera, plain render, honours `?solo` minimally), `ui/ClientWorld.tsx` (`'use client'`, `next/dynamic(..., { ssr: false })` of `WorldCanvas`), `ui/WorldCanvas.tsx`, `ui/StructureMirror.tsx`, `ui/Ui.tsx` (left panel text only), `content/projects.ts` (empty record, typed). |

### 4.2 Step-0 gate
`npm run lint`, `npm run check`, `npm test` and `npm run build` pass in `island/`. `npm run build` in the parent
`PORTFOLIO/` still passes. `npm run dev` on :3100 shows boxes on a disc of sea with the left panel. `/?solo=ferry`
shows one box. After this, everything in `src/world/core/`, `src/content/structures.ts`, `src/content/shells.ts`,
`app/layout.tsx` and `app/page.tsx` is **frozen**: a builder who needs a change asks the coordinator, who makes it
once for everyone.

---

## 5. Shared reference

### 5.1 Interfaces (who provides what)

| Interface | Provider | Consumers |
|---|---|---|
| `createGround(): Ground` (`terrain/heightfield.ts`) | A | C (bootstrap), B (via `ctx.ground`) |
| `buildEnvironment(ctx): EnvironmentHandle` (`terrain/index.ts`) | A | C |
| `STRUCTURES`, `buildShells(ctx)`, `buildFurniture(ctx): EnvironmentHandle` (`structures/index.ts`) | B | C |
| `createWorld(canvas): WorldApi` (`engine/createWorld.ts`), `window.__island.stats()` | C | `WorldCanvas`, reviewer |
| `store` / `useUi()` | step 0 (C writes phase/target/hover/ready/progress/failed) | D reads, D calls `requestClose()` |
| `<Ui/>` default export, `PROJECTS` | D | `page.tsx` |

### 5.2 Palette (final keys)

ground #dde7eb · ink #1d2730 · inkMid #4f5d67 · inkSoft #6f7c85 · accent #ff5a36 (UI action and the lifeguard alert
flag only) · sea #3d9bd6 · seaShallow #62b3e3 · seaCutFront #3b7ca7 · seaCut #356d93 · foam #ffffff · sand #ebd8a1 ·
sandWet #cdb98a · path #d9c38f · grass #a7c36e · grassShade #98b863 · soil #a2764f · soilShade #725640 · rock #9c8a72 ·
rockLight #b5a48a · rockDark #7d6e5b · trunk #7c5a3a · wood #a0784f · woodLight #c49a6c · leaf #3f7a3a ·
leafLight #5a9a48 · bush #4f8a3f · red #b63f36 · hull #f2f2ee · cabinShade #c9cfd3 · canvasWhite #f4efe4 ·
sail #efe6d2 · boatGreen #2d5b3f · metal #8d979e · mustard #e2b13c · teal #2f8f8a · concrete #d6d3cb ·
starfish #e07a4f · shellA #f4e9e1 · shellB #f2c9b8 · shellC #e9d6c4 · skinA #e8b894 · skinB #c68e64 ·
skinC #8d5a3c · shadow #8796a0 · smoke #eef1f2 · lamp #ffb347. CSS only: `--label #5a666f`. No violet. No gradients.

### 5.3 Shell tags (coast order)
`PYTHON, TYPESCRIPT, .NET, DART, FLUTTER, FASTAPI, REACT, NEXT.JS, THREE.JS, POSTGRESQL, PYTEST, GIT, GITHUB ACTIONS, BLENDER`.

### 5.4 Inspect timeline (the contract between C, B and D)

| ms | Open | Close |
|---|---|---|
| 0 | C: phase `opening`, target set, hover null | C: phase `closing`. D: panel out (180 ms, opacity → 0, x 0 → 8 px). C: `setInspected(false)` (B reverses over 600 ms) |
| 0–220 | lift +1.5 m, easeOut | – |
| 0–600 | blur 0 → 1 (≈6 CSS px), dim 0 → 0.40 toward `ground` | – |
| 80–730 | – | structure back to its site, easeInOut, no bounce |
| 120–900 | flight into `inspectBox`, turn to `inspectView`, easeOut | – |
| 150–650 | – | blur and dim → 0 |
| 380 | C: phase `open`. D: panel in (420 ms, opacity, x 16 → 0; phone sheet slides up 320 ms). D: history push | – |
| 600 | C: `setInspected(true)` (B plays a 600 ms change) | – |
| 730 | – | C: phase `idle`, target null, focus the mirror button |
| 800 | D: focus the `<h2>`, live region announces "eBangka opened" | – |
| 900 | C: drag-to-tilt enabled | – |

Curves: easeOut `cubic-bezier(.2,.8,.2,1)`, easeInOut `cubic-bezier(.45,0,.2,1)`. Reduced motion: every row jumps
to its end in one frame, and B gets `setInspected(on, true)`.

---

## 6. Builder tasks

Every builder works only in its own files, may import `src/world/core/*` and `src/content/structures.ts` /
`shells.ts`, never imports another builder's folder (except C importing A's and B's entry points), and finishes
with `npm run lint && npm run check && npm test && npm run build` passing with zero errors and zero lint
warnings in its files. No AI authorship credits anywhere. Before writing Next code, read the relevant page in
`island/node_modules/next/dist/docs/`.

### (a) Builder A: terrain, sea, waves, ambient life

**Owns:** `src/world/terrain/**` (A§1 tree plus `life.ts` and any helpers in that folder, plus tests there).
**Consumes:** `core/*` (sites, clock, palette, materials, people, layers), `WorldCtx`.
**Provides:** `createGround(): Ground`, `buildEnvironment(ctx): EnvironmentHandle` with `counts`.
**Implements:** A§3, A§4, A§5 (gulls and beachgoers rows), with these parts of B: §1.6 (all except items 5, 6's rope
rails and 12), §1.7 (all except the ferry dinghy; item 8 boats are A; item 9 lane and mooring buoys are A, the
swim-float line is not), §2.1 (all counts, including hedges), §2.2, §2.3 path surface and edging stones (items 1, 2, and 3's
edging only), §2.4 (walkers, flying gulls, goats, crab), §2.5 rules 1, 3, 4 and 6, §6.6 rows foam, swash, dashes,
cut-side lines, palms, bushes/tufts, boats, sailboat/kayaks, gulls, walkers, waterfall. Plus §2 items 3, 4, 7, 11–13,
16 (terrain and rocks use `toonPal` with `aPal` + `aShade`), 18–20, 26–27. Cliff strata lines every 1.2 m on steep faces
(`rockDark`, 1 px, `fwidth`).
**Acceptance:**
- [ ] `terrain/heightfield.test.ts`: on 2 000 seeded points, no height step > 0.25 m between samples 0.5 m apart on the sand-to-grass band; peak 24–28 m; summit 2 in 19–23 m; every site pad flat within 0.10 m across radius r; the sign of `shoreDistance` matches `heightAt > 0` at ≥ 98% of points; the waterfall drop is ≥ 6 m.
- [ ] `terrain/shoreField.test.ts`: the EDT of a single land texel gives exact Euclidean distances (±0.5 texel).
- [ ] `terrain/counts.test.ts` builds the environment in Node and asserts `counts` ≥ 0.85 × target for: palms 34, palmettos 16, bushes 70, hardy trees 10, tufts 450, dune grass 120, flowers 140, hedge runs 4, pebbles 200, stones 80, boulders 40, outcrop rocks 24 in 6 clusters, sea stacks 5 (1 with an arch, 2 grass caps, 1 nest with eggs), tide pools 3 (≥ 6 starfish/anemone dots, 1 crab), driftwood 5, cairns 5, cave 1, flying gulls 7, walkers 12, beach people outside zones 8 (incl. 2 swimmers and a jetty fisher), goats 3, sailboat 1, bangka with 2 fishers 1, kayaks 2, lane buoys 4, mooring buoy 1, waterfall spray puffs 6.
- [ ] `sites.test.ts` passes against the real `createGround()` (shells on the sand band, sites in their bands).
- [ ] No vegetation, rock or walker inside any site zone; walkers keep 3 m off every zone (B§2.4.5).
- [ ] Motion present (checked live): foam rolling in and pulling back on **every** stretch of shore and around every stack and outcrop; swash darkening the sand; dashes drifting; palms and bushes swaying as a wind front; gulls flapping and gliding; walkers walking with leg swing; waterfall scrolling; boats bobbing; crab sidling; goats stepping.
- [ ] Draw calls of A's part ≤ 30, triangles ≤ 100 k, world build time of A's part ≤ 150 ms (from `__island.stats()`).
**Must not touch:** `core/**`, `structures/**`, `engine/**`, `ui/**`, `content/**`, `app/**`. No structure or furniture building, and no import of `structures/kit.ts`.

### (b) Builder B: structures, furniture, shells

**Owns:** `src/world/structures/**` (`kit.ts`, `ferryPier.ts`, `lifeguardTower.ts`, `marketStall.ts`,
`weatherStation.ts`, `firstAidHut.ts`, `furniture.ts`, `shells.ts`, `index.ts`, tests there).
**Consumes:** `core/*`, `ctx.ground`, `ctx.wind`, `ctx.mode`, `ferryAt`, `tideAt`, `windAt`, `content/shells.ts`.
**Provides:** `STRUCTURES`, `buildShells(ctx): ShellsHandle`, `buildFurniture(ctx): EnvironmentHandle`.
**Implements:** B§1.1–1.5 model sheets in full (every numbered part, every listed prop, the owned motion, the inspect
change), B§1.6 items 5 and 6 (rope rails), B§2.3 item 3 (4 lamps, 3 benches, 2 bins, 1 tap, 2 direction posts; not the
edging), B§3 (shells, with C# → Blender), A§5 rows flags, wind gauge, smoke and ferry, A§7 builder rule B. Plus §2 items
5, 8, 10, 11 (boardwalk and sand fences), 17, 21–25. Every part and prop gets a `userData.part` or `userData.prop` name before
`bakeStatic`. Ferry: when `ctx.mode === 'solo'` or while inspected, the ferry holds or eases to the docked pose.
**Acceptance:**
- [ ] `structures/manifest.test.ts` builds each structure with a stub ctx in Node and asserts the manifest: ferry ≥ 40 distinct parts and ≥ 30 props; lifeguard ≥ 26 parts and ≥ 28 props; stall ≥ 28 parts (incl. 7 stones, 4 arrow boards) and ≥ 26 props; weather ≥ 25 parts and ≥ 19 props; first-aid ≥ 26 parts and ≥ 25 props. Each structure has ≥ 5 people. Furniture: lookout deck with telescope, bench, flag and 2 hikers; 2 rope-rail runs; the path items above.
- [ ] Every structure's props sit inside its zone radius (test: world positions vs `SITES[id]`), except the pier deck and ferry over water.
- [ ] `shells.test.ts`: 14 shells, 6 distinct shapes, each 30–80 tris, length 0.35–0.5 m, logo atlas 512² with 14 cells; `setActive` changes exactly one shell.
- [ ] Per structure (in `?solo=<id>`): ≤ 15 draw calls, ≤ 40 k triangles. Shells ≤ 2 calls. Furniture ≤ 6 calls.
- [ ] `bounds` and `height` are set, and `bounds` contains the docked geometry; the hitbox covers the structure and its props.
- [ ] Motion present: ferry trip on the timetable with bob and roll, gangway up and down; lifeguard flag flutter and lookout turning; stall smoke (3–4 puffs alive) and awning ripple; anemometer, vane and windsock on the gust; tide float on `tideAt`; crane slew and hoist cycle (24 s).
- [ ] Inspect changes play over 600 ms and reverse cleanly, and the `instant` flag jumps to the end state: board lights and deckhand raises an arm; flag rises and turns `accent`; stones light in order and arrows swing; cups spin up and the pennant rises; the crane stops and the work lamp turns `lamp`.
- [ ] Zero hex literals (the no-hex test), palette keys only; thin parts on `NO_OUTLINE`.
**Must not touch:** `core/**`, `terrain/**`, `engine/**`, `ui/**`, `content/**`, `app/**`. No terrain edits: pads come from A.

### (c) Builder C: engine, inspect, picking, a11y mirror, solo

**Owns:** `src/world/engine/**` (A§1 tree), `src/ui/ClientWorld.tsx`, `src/ui/WorldCanvas.tsx`,
`src/ui/StructureMirror.tsx`, `src/ui/StructureMirror.module.css`.
**Consumes:** A's and B's entry points, `core/*`, `content/structures.ts`, `content/shells.ts`.
**Provides:** `createWorld`, the store writes (§5.4), `window.__island.stats()`, `?stats`, `?solo`.
**Implements:** A§2 (renderer, camera, lights, outline, shadows, resolution, loop), A§6 (orbit as changed by §2 item 35,
picking, hover as item 33, inspect as items 29–34, reduced motion as item 44), A§6 focus and screen readers as items
40–43, A§8 stats. B§3 items 7–9 (shell tag DOM, roving tabindex), B§4.4 item 8, B§4.6 items 1–2 (writes `progress`, sets
`failed` on no WebGL or a second context loss), B§6.4, §6 here (solo). Places structures at `SITES` (stall at (8, 0)),
moves hitboxes to `PICK`, runs every tick once per frame from one clock, owns the one `keydown` listener (Esc, arrows, `+`/`−`).
**Acceptance:**
- [ ] `engine/timeline.test.ts`: the pure timeline function returns the §5.4 values at 0, 220, 380, 600, 900 (open) and 0, 150, 650, 730 (close); reduced motion returns the end state at t = 0.
- [ ] `engine/orbit.test.ts`: azimuth clamps to 15–75° and elevation to 25–38° (soft band), click vs drag threshold (< 5 px and < 400 ms), and no wheel listener is registered on the world.
- [ ] `__island.stats()` on `/` at 1440×900 after 4 s: colour-pass calls ≤ 130, normal-pass ≤ 115, shadow ≤ 70, triangles per pass ≤ 350 k, programs ≤ 10, render scale reported, `shellsVisible` ≥ 12 (raycast from the default camera to each shell).
- [ ] Each of the 5 mirror buttons: Tab to it, Enter opens it, Esc closes it, and focus returns to the same button (run in the Playwright MCP browser). Clicking the blur and D's Back also close it.
- [ ] Shell group: one tab stop, arrows move between shells, the tag shows `PYTHON` etc. with B§3.7 styling, clamped 12 px inside the viewport.
- [ ] The slab top never overlaps the left-panel box at 1100×700, 1280×720, 1440×900 or 1920×1080; on phone (390×844) it clears the strip.
- [ ] Rendering pauses when `document.hidden` or the canvas is off-screen, `dt` is clamped to ≤ 50 ms, the adaptive scale steps down under CPU 4× throttle, and the pixel ratio is ≤ 2 (≤ 1.5 on phone).
- [ ] Reduced motion: no rAF loop, renders only on demand, instant open and close.
- [ ] `?solo=` works for all 5 ids and `shells` (§6); `?solo=nonsense` renders the normal world.
- [ ] No console errors or warnings on `/`, `/?stats` or any `?solo=`.
**Must not touch:** `core/**` (ask the coordinator), `terrain/**`, `structures/**`, D's UI files, `content/projects.ts`, `globals.css`, `app/**`.

### (d) Builder D: DOM UI, copy, phone layout

**Owns:** `src/app/globals.css`, `src/ui/Ui.tsx`, `LeftPanel.tsx`, `Corners.tsx`, `ProjectPanel.tsx`, `Fallback.tsx`,
their `*.module.css`, `src/content/projects.ts` (+ `projects.test.ts`).
**Consumes:** `useUi()`, `store.requestClose()`, `STRUCTURE_INFO`, `clock`, `tideAt`, `windAt`, `ferryAt`,
`formatMmSs`, `PANEL`, `STRIP_H`.
**Provides:** `<Ui/>` (default export), `PROJECTS`.
**Implements:** B§4.1–4.6 (with §0 rulings: no top-right label), B§4.7, §3 copy here, B§6.2–6.3 panel rows as §5.4,
B§6.7 items 5–6 as item 44 (static readout), B§6.8 item 1, and §2 items 36–38, 40, 45. `Ui` renders nothing when
`solo` is set. Fallback list (no WebGL / `failed`) and `<noscript>` use the same panel style. The readout updates at 1 Hz
from `clock.t`: `TIDE 0.82 M · WIND 11 KN NE · NEXT FERRY 3:47`, or `… · NOW BOARDING` while boarding.
**Acceptance:**
- [ ] `projects.test.ts`: every `StructureId` is present; the copy is exactly §3; no em dash, no `http`, no "backend", none of the banned words (passionate, innovative, cutting-edge, seamless, robust, leverage, journey, explore); medical has only `status`.
- [ ] Page title is exactly `Krystelle Antonette M. Eledia`; no element in the top-right corner; `grep -ri "kei.west" island/src` returns nothing.
- [ ] The only `<a>` is the résumé download (`/Krystelle-Eledia-Resume.pdf`, `download`); no `<img>`, `<picture>` or background image anywhere.
- [ ] Contrast (measured): labels #5a666f on #dde7eb ≥ 4.5:1, body #4f5d67 ≥ 4.5:1, button ink on #ff5a36 ≥ 4.5:1; no text under 11 px (computed styles).
- [ ] Desk 1440×900 and 1280×720: left panel per B§4.2, the hint swaps on hover and focus, the panel geometry is §2 item 37, the panel fits without scrolling. 1100×700 and 390×844: phone strip, sheet at max 58vh, swipe down past 25% or 0.5 px/ms closes it, the system back gesture closes it, hit areas ≥ 44 px.
- [ ] The dialog traps focus, the `<h2>` gets focus at 800 ms, the live region announces it, and Back calls `requestClose()`.
- [ ] Reduced motion: no transitions, static readout. Reduced transparency: solid panel and strip.
- [ ] Loading shows `LOADING ISLAND nn%` with the 160 × 1 px bar driven by `progress`; `failed` shows the fallback list.
**Must not touch:** anything under `src/world/**`, C's UI files, `content/structures.ts`, `content/shells.ts`, `app/layout.tsx`, `app/page.tsx`. Never imports three.

---

## 7. Canvas pieces (the reviewer adds these to `taste/little-world/index.html`)

**The app must support `?solo=<SoloId>`. Builder C owns it, B makes the factories render standalone (`ctx.mode === 'solo'`), and D hides the UI.**
- `?solo=ferry|lifeguard|stall|weather|firstaid`: only that structure is built, with its own ticks running (flags,
  cups, smoke, crane; the ferry stays docked), standing on a plain square plate (side 2r + 4 m, 0.3 m thick, `sand`
  top, `soil` sides, outlined) on the page `ground` background. Flat ground (`heightAt = 0`, land everywhere).
  Ortho camera at 30° elevation, framed to `bounds` with 10% margin, **turning slowly: one turn every 40 s**.
  No DOM UI, no mirror, no orbit, no picking. Reduced motion: still, at azimuth 45°.
- `?solo=shells`: the 14 shells in a 7 × 2 row on the plate, `setActive` cycling through them every 2 s so each logo
  shows in brand colour, with the camera close.
- Unknown values fall back to the normal world.

Pieces (each a `<template>` in the canvas's existing style, `:host { display:block; background: var(--taste-ground) }`,
iframe `width:100%; height:100%; border:0`, with a `title` attribute naming what it shows):

| id | data-name | src | size |
|---|---|---|---|
| `site-live` | Live · the island, running | `http://localhost:3100/` | data-w 1440, data-h 900 |
| `solo-ferry` | Structure · ferry pier (eBangka), turning | `http://localhost:3100/?solo=ferry` | 640 × 640 |
| `solo-lifeguard` | Structure · lifeguard tower (EMMA), turning | `…/?solo=lifeguard` | 640 × 640 |
| `solo-stall` | Structure · market stall (AsikaGo), turning | `…/?solo=stall` | 640 × 640 |
| `solo-weather` | Structure · weather station (Assay Research), turning | `…/?solo=weather` | 640 × 640 |
| `solo-firstaid` | Structure · first-aid hut (Medical-AI), turning | `…/?solo=firstaid` | 640 × 640 |
| `solo-shells` (optional) | Seashells · the 14 tools | `…/?solo=shells` | 640 × 360 |

Add a line to the canvas header `Note:` saying the live pieces need `npm run dev` in `island/` (port 3100) and that the
localhost pieces must be removed before the canvas is shared.

---

## 8. Review checklist (accept or bounce each builder)

**Gates (all builders; any failure bounces):**
- [ ] `npm run lint`, `npm run check`, `npm test` and `npm run build` pass in `island/`; the parent `PORTFOLIO` build still passes.
- [ ] The builder touched only its own files (`git diff --stat` against step 0); no frozen file changed.
- [ ] No hex outside the allowed files, no `Math.random` in the world (seeded `ctx.rng`), no new dependencies, no AI credits.
- [ ] No "kei-west" / "Kei West" / brand name anywhere; title correct; top-right empty.

**Per builder:** run that builder's §6 acceptance list item by item, and tick nothing from memory.

**Detail bar (A and B, with C integrated):**
- [ ] At 1440×900, default camera, a screenshot of `/` next to `lw2/r1-0.png` (funfair) and `lw2/r3-0.png` (drawbridge): our land holds at least as many distinct small objects per screen area. Measure it: take 3 random 200 × 200 px land crops from each; ours must average ≥ the references' count of separately readable objects (trees, people, lamps, crates, signs…), and no crop of ours may be empty grass or sand without a calm-area reason (B§2.5.6).
- [ ] Each structure, seen alone in its canvas piece, reads as itself with no label, shows every manifest part, and is busier than the reference's comparable landmark (the funfair's carousel and tent, the drawbridge's control towers).
- [ ] Coast: foam on every stretch, ≥ 5 stacks, ≥ 6 outcrop clusters, boats, buoys and swimmers visible; the shallow band has a soft edge.
- [ ] Moving things on screen at the default view: 30–40 (B§2.4.5); nothing moves faster than 2.5 Hz or flashes; nothing taller than 4 m stands between the camera and a structure.
- [ ] Bare-minimum check: open each `solo` piece and look for primitive-only models (untextured boxes with no sub-parts, one-cylinder posts with no cap or base, flat-colour planes for cloth). Any found → bounce B.

**Anti-slop (run the skills on the running site and the canvas pieces):**
- [ ] `/design-taste-frontend` checker and finish gate: no generic cards, gradients, emoji, filler copy, centred hero, chip rows, stat blocks.
- [ ] `/impeccable` critique and audit: hierarchy, spacing, the one accent, motion quality, edge states (loading, no WebGL, reduced motion, reduced transparency, tiny and huge viewports).
- [ ] `/apple-design` review: touch targets ≥ 44 px on phone, legibility, focus rings, the sheet's dismiss gestures, safe-area insets.
- [ ] Copy: §3 exactly; reads confident and specific, numbers carry the weight; nothing invented; "backend" absent.
- [ ] B§4.7 removals all hold (no `Open repo`, no tag pills, no numbered facts, no icons except the keycap).

**Integration (after all four land):**
- [ ] The §5.4 timeline feels right: no gap between the panel arriving and the structure settling; focus lands where stated.
- [ ] Phone (390×844) full pass: tap opens, the structure sits in the top 42%, the sheet does not cover it, back gesture closes.
- [ ] Performance: C's stats limits hold with everything in, plus a manual check on the owner's laptop per A§8 (no frame > 33 ms after warm-up).
- [ ] Canvas pieces added per §7, and all 6 (or 7) render live from :3100.
