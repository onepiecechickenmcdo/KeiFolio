# Portfolio island: brief

The site has no name or title brand yet. Do not invent one; the page title is the owner's full name.

A one-page portfolio for **Krystelle Antonette M. Eledia** (goes by Kei). The page is a detailed 3D beach island
in the style of the "Little Worlds" dioramas. Each structure on the island stands for one project. Clicking a
structure pulls it forward, blurs the rest, and shows the project beside it. Nothing navigates to a new page.

The owner's bar: **more detailed than the references**. No bare-minimum models. They checked these decisions
in a long interview; do not reopen them.

## Inputs (read these)

- Style canvas: `../taste/little-world/index.html`. Read its header (Feels, Rules, Avoid), its `:root` values and
  every piece. The `island` piece is the approved layout sketch (shape idea only: the real island is bigger and
  has real terrain).
- References (Three.js single-file pages, about 1 MB each, mostly the bundled three.js; the scene code is near the end):
  `C:\Users\AN515\Downloads\little-world.html` and `little-world (1).html` … `(4).html`.
  Screenshots: `C:\Users\AN515\AppData\Local\Temp\claude\s\440034072584\scratchpad\lw\*.png` and `...\lw2\*.png`
  (funfair and drawbridge are the detail bar).
  Learn the technique from them (toon shading, outlines, cut slab, instancing, ambient motion). Do not copy their
  code, names or text: build our own.
- Resume: `public/Krystelle-Eledia-Resume.pdf` (already made: a copy without the phone number). Facts below come from it.
- Next.js: this machine's Next.js is newer than your training data. Read `node_modules/next/dist/docs/` before
  writing Next code and heed deprecations.

## The page

- Full screen. The island scene owns about 70–85% of the view. UI lives in the corners, in the canvas style
  (ui-monospace, 12px labels tracked .09em, ink #6f7c85 on #dde7eb, one accent #ff5a36).
- **Left side:** the full name `KRYSTELLE ANTONETTE M. ELEDIA`, then this description:
  > Computer Science student at the Polytechnic University of the Philippines. I build the parts that have to get
  > it right: rules engines, research agents, and the tests behind them. Currently working on a medical-AI project.
  Then one orange button: **Download résumé** (downloads `/Krystelle-Eledia-Resume.pdf`).
- Corner hints: `DRAG TO TURN · CLICK A BUILDING`; bottom right, a quiet live readout (tide, wind, next ferry).
- Colour look only. Night mode comes later: keep colours in one place so it can be added.
- Phones: the island fills the screen; name and button shrink to a strip at the top; tap a structure to pull it
  forward; the showcase slides up from the bottom.
- Reduced motion: still scene, no camera flights, instant transitions.

## The island

- A square block of sea with cut sides (water layers, then soil bands below), like the references.
- Inside it, a **big, natural island**: real terrain with height. Sand slopes gently up from the waterline into
  grass (no raised step between sand and grass), then rises to a **rocky mountain** with cliffs, ledges, boulder
  fields, a winding path and maybe a small waterfall or stream. Rocky outcrops and sea stacks along the coast.
  A cove for the pier. Shallow lighter water around the shore.
- **Waves along the whole shoreline:** foam lines rolling in to the sand and pulling back, all the way around.
- Structures spread out so nothing looks clumped.
- **Always moving, everywhere:** drifting water dashes, seagulls circling, a few tiny beachgoers walking, palms
  swaying, flags fluttering, the wind gauge spinning, smoke from the stall, the ferry making trips on a timetable.
  Nothing pulls the eye away from the structures.
- Dense detail like the funfair and drawbridge references: every landmark carries 10–30 tiny props.

## Structures (approved; the "why" is what the owner signed off)

| # | Structure | Project | Why |
|---|-----------|---------|-----|
| 1 | **Ferry at a wooden pier**, with a small departure board | **eBangka** | eBangka tracks Pasig River ferry departures. The ferry leaves and returns on a timetable and the board counts down to the next trip. Keep the countdown small: scenery, not a feature. |
| 2 | **Lifeguard tower** with red flag, binoculars, rescue buoy | **EMMA** | EMMA helps teams track and manage emergency incidents: a lifeguard watches, spots and responds. On inspect the flag can switch from calm to alert. |
| 3 | **Beach market stall** with a wooden signpost and stepping stones leading to it | **AsikaGo** | AsikaGo guides small-business owners through registration in Pasig. The stall is the business; the signpost and stones are the step-by-step roadmap. |
| 4 | **Weather station on a dune**: spinning wind gauge, rain gauge, tide pole in the water, a small trophy pennant | **Assay Research** | Assay compares AI research agents with repeatable tests, the way a station measures the same way every time. The pennant marks 20th of 233 teams. |
| 5 | **First-aid hut under construction**: scaffolding, small crane, "coming soon" sign | **Medical-AI project (in progress)** | Healthcare, and honest about where it stands. Say only "in progress". |
| — | **Seashells along the shore**, each a tiny tech logo | Tech stack | A hidden easter egg. Small, never standing out. Hover/focus shows the tool's name. |

Seashell tools (pick the best ~14 of): Python, C#, Dart, TypeScript, ASP.NET Core / .NET, FastAPI, Flutter,
Next.js, React, Three.js, PostgreSQL, pytest, xUnit, Git, GitHub Actions, Blender. Logos may come from the
`simple-icons` package (CC0 paths), drawn small onto the shells.

## Inspecting a structure

- Click (or Enter on a focused one) a structure: it lifts and moves toward the camera, the rest of the island blurs
  and dims, and the project panel appears beside it. Never a new page or route.
- While inspected, drag turns the structure **only within limits**: about ±35° sideways, ±15° up/down, a small
  zoom. On release it eases back. Esc, a Back button, or clicking the blur returns it to its place.
- Hover: a subtle hint only (outline brighten or slight lift). Nothing opens on hover.
- Keyboard and screen readers: every structure is reachable with Tab, has a name, and focus returns to it on close.

## Project content (no links, no pictures: the structure is the picture)

Write it to impress: confident, specific, with numbers. Every claim must be true to these facts.

- **Assay Research** (Global AI Hackathon, team of 3, backend contributor). Built three Python research-agent
  variants using Tavily search and Bifrost-routed model calls. Proposed and built a cheaper-model-first strategy
  that escalates to a larger model only when draft checks fail. Source and claim handling: extra searches, and
  unresolved claims kept apart. Backend tests for agent behaviour, model escalation, unsupported claims, rate
  limits, timeouts and HTTP failures. Placed **20th of 233 teams** in the Bifrost track.
- **AsikaGo** (academic, backend contributor). A C# rules engine that generates registration roadmaps by business
  type, category and city for Pasig micro-entrepreneurs. Exclusion precedence and deterministic ordering for steps
  and requirements. xUnit tests covering 12 registration scenarios, rule exclusions, location filters and ordering.
- **EMMA** (academic, frontend contributor). An emergency monitoring and management app; built the map feature
  and navigation UI in Flutter.
- **eBangka** (own project). Web-based Pasig River Ferry schedule tracker across 13 stations, from static
  MMDA-style schedule data (no GPS). Computes the next departure and waiting time with Transform & Conquer and
  Decrease & Conquer (binary search over pre-sorted minutes). Finds the nearest station from the user's location
  (Haversine). Node.js + Express API, vanilla frontend with Leaflet/OpenStreetMap; countdown, "time machine",
  favourite stations.
- **Medical-AI project**: in progress. Nothing more.

## Quality bar

- Apply the taste canvas rules, plus the skills /design-taste-frontend, /impeccable and /apple-design, to strip
  anything that looks AI-made: no generic cards, gradients, emoji, filler copy, centred hero clichés.
- Smooth on a mid laptop: instancing for repeated props, one outline pass, cap pixel ratio at 2, pause rendering
  when the tab is hidden.
- No authorship credits for AI in the code or docs.
