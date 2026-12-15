# Kei West · Plan B: art direction, detail, anti-slop

Scope: what things look like, what they say, and how they move. Code structure belongs to the other plans.
Everything here obeys `kei-west/BRIEF.md` and the taste canvas `taste/little-world/index.html`. Nothing in the
brief is reopened. Where an accessibility floor forces a small change to a canvas value, it is flagged with
**[A11Y]** and the numbers; the look stays the same to the eye.

Detail bar, read from the screenshots: the funfair carries about 25 rides and stalls, 60+ trees, 40+ people,
lamp posts every few metres, string lights, fences round the whole slab; the drawbridge has rooftop tanks, AC
units, bins, buses, crosswalks, cafe umbrellas. Our island must beat that, with fewer but richer landmarks and
a busier coast.

---

## 0. Units, scale, palette

### 0.1 Units

1. 1 u = 1 metre at toy scale. Person = 1.7 u tall, 0.45 u wide. Use real-world sizes for props so the eye
   reads them right; the mountain supplies the big scale.
2. Slab (sea block): 140 × 140 u, water depth 6 u, then 4 soil bands of 1.2 u (total 10.8 u cut side).
3. Island footprint about 104 × 92 u inside the slab, leaving 14–24 u of open sea on every side.
4. Mountain peak 30 u above sea level, set at the back right (far from the default camera, so it frames the
   structures instead of hiding them). Default camera looks from the front-left corner at about 30° down.
5. Placement uses the canvas `island` piece's polar layout (angle a in radians, as `R(a)` there):
   - Cove + ferry pier: a = 2.3 (front-left, nearest the camera).
   - Lifeguard tower: a = 1.25 (front beach).
   - Market stall: a = 3.4 (left, between beach and grass, by the stream mouth).
   - Weather station on dune: a = 4.9, mid-radius (back-left, on the dune shoulder below the mountain).
   - First-aid hut: a = 0.2 (right, on flat grass near the path foot).
   - Mountain: centred at a = 5.6, radius 0.35 of the island (back-right).
6. Minimum 18 u between any two structure footprints. Each structure owns a clearing (radius 7–9 u) that
   vegetation never enters.

### 0.2 Palette (one file, `palette.ts`, colour look only; night keys later)

Canvas values (do not change):

| Key | Hex | Use |
|---|---|---|
| ground | #dde7eb | page |
| ink | #1d2730 | outlines (60%), titles |
| inkMid | #4f5d67 | body text |
| inkSoft | #6f7c85 | hairlines, frames, decorative labels |
| accent | #ff5a36 | the one UI action; in-scene only for the lifeguard alert flag |
| sea | #3d9bd6 | sea top |
| seaShallow | #62b3e3 | shallow ring |
| seaCutFront | #3b7ca7 | front cut side |
| seaCut | #356d93 | right cut side |
| sand | #ebd8a1 | beach |
| grass | #a7c36e | grass |
| grassShade | #98b863 | dune / second grass tone |
| soil | #a2764f | lit soil band |
| soilShade | #725640 | shaded soil band |
| red | #b63f36 | roofs, flags, hull stripe |
| rock | #9c8a72 | rock mid |
| trunk | #7c5a3a | palm trunks, dark wood |
| leaf | #3f7a3a | palm fronds |
| hull | #f2f2ee | ferry hull, white paint |
| cabinShade | #c9cfd3 | shaded white faces |
| sail | #efe6d2 | sails, canvas, towels base |
| boatGreen | #2d5b3f | sailboat hull |
| shellA / shellB | #f4e9e1 / #f2c9b8 | shells |
| wood | #a0784f | pier deck |

Additions (each justified):

| Key | Hex | Why |
|---|---|---|
| rockLight | #b5a48a | lit top facet of rocks; two-tone faceting needs a light and dark of #9c8a72 |
| rockDark | #7d6e5b | shaded facet, cliff strata lines |
| leafLight | #5a9a48 | second frond tone so palms and bushes do not read as one flat blob |
| bush | #4f8a3f | broadleaf bushes, between leaf and leafLight |
| woodLight | #c49a6c | planks, crates, ladder rungs (the pier deck needs a lighter top against #a0784f joists) |
| metal | #8d979e | scaffold tubes, crane, poles, railings (a neutral cousin of inkSoft) |
| mustard | #e2b13c | lifeguard tower body, hazard stripes, one umbrella colour, flowers (the funfair's yellow, warmer) |
| teal | #2f8f8a | stall awning second stripe option, kayak, one umbrella (the funfair coaster roof teal) |
| canvasWhite | #f4efe4 | awning white stripes, towels, sign faces |
| foam | #ffffff | foam lines, waterfall, smoke at 0.85 opacity |
| skinA / skinB / skinC | #e8b894 / #c68e64 / #8d5a3c | people (three tones, mixed) |
| shirt set | #b63f36, #3d9bd6, #e2b13c, #f4efe4, #2f8f8a, #1d2730 | people tops, drawn from the palette, never new hues |
| lamp | #ffb347 | reserved for night; by day lamp bulbs are #f4efe4 |

No violet anywhere. No gradients on fills. Toon shading: 3 steps (lit, mid, shade), shade = colour × 0.78.

---

## 1. Model sheets

Format: part list (name · size in u as W × D × H · colour), then props, then the one ambient motion, then what
changes on inspect. Outline pass draws every part; parts under 0.15 u thick skip the outline (instanced props
keep it).

### 1.1 Ferry + pier + departure board (eBangka) · cove, a = 2.3

The ferry is a small Pasig-style river ferry: low white hull, enclosed passenger cabin with a band of blue
windows, open stern deck, wheelhouse on top.

Ferry (14 × 4.2 × 5.2 overall):

1. Hull lower · 14 × 4.2 × 1.0 · hull, tapered bow (last 3 u narrows to 1.2 u)
2. Hull stripe at waterline · 14 × 4.25 × 0.25 · red
3. Rub rail · 13.6 × 4.3 × 0.15 · trunk
4. Bow deck · 3 × 3.6 × 0.1 · woodLight
5. Stern deck · 2.5 × 3.8 × 0.1 · woodLight
6. Cabin box · 8 × 3.4 × 1.8 · hull (sides shade cabinShade)
7. Cabin windows · 10 per side, 0.55 × 0.45 · sea, 0.1 u frames ink
8. Cabin door, stern · 0.8 × 1.5 · cabinShade
9. Cabin roof · 8.4 × 3.8 × 0.2 · hull
10. Roof rail (posts every 1 u + top bar) · 8.4 × 3.8 × 0.6 · metal
11. Wheelhouse · 2.4 × 2.4 × 1.4 · hull
12. Wheelhouse windows, wrap-round · 0.4 u band · sea
13. Wheelhouse roof · 2.7 × 2.7 × 0.15 · red
14. Mast · 0.08 × 2.0 · metal
15. Mast light · 0.15 cube · canvasWhite
16. Pennant on mast · 0.7 × 0.35 triangle · red
17. Horn · 0.15 × 0.3 cone · mustard
18. Life rings on cabin sides · 2 per side, r 0.3 · canvasWhite with 4 red quarter bands
19. Fenders (hanging tyres) · 4 per side, r 0.25 · ink
20. Bow bollard pair · 0.2 × 0.3 · metal
21. Stern bollard pair · 0.2 × 0.3 · metal
22. Mooring ropes (bow and stern, to pier) · tube r 0.04 · sail
23. Anchor on bow · 0.5 × 0.6 · metal
24. Boarding gangway (lowered when docked) · 2.2 × 0.8 × 0.08 · woodLight, rails metal
25. Name board on cabin side · 2.2 × 0.4 · canvasWhite, 4 dark ink dashes as unreadable lettering
26. Stern flag · 0.5 × 0.3 · red/canvasWhite halves
27. Wake (only when moving) · 2 foam V-lines, length 6 u · foam

Pier (T-shaped, 22 u long into the cove, 3 u wide; head 10 × 4):

28. Deck planks · 22 × 3 × 0.15, planks 0.3 wide with 0.04 gaps · wood / woodLight alternate
29. Pilings · every 2 u both sides, r 0.18, height 4 (3 u in water) · trunk
30. Cross braces under deck · metal-free, trunk, X every 4 u
31. Railing posts every 1.5 u on the long sides · 0.1 × 1.0 · woodLight
32. Railing rope between posts · tube r 0.03, sagging · sail
33. Pier head lamp posts · 3, height 2.6 · metal, bulb canvasWhite
34. Cleats on pier head · 6 · metal
35. Ticket booth at pier root · 2 × 1.6 × 2.4 · hull with red roof, window sea
36. Waiting bench under a small canopy · 4 × 1 × 2.2 · canopy canvasWhite/red stripes, bench woodLight
37. Ladder down to water · 0.5 × 2.5 · metal

Departure board (small, at the pier root, faces the path):

38. Two posts · 0.12 × 2.2 · metal
39. Board · 1.6 × 0.9 × 0.1 · ink face, metal frame
40. Three rows of tiny lit cells (station dash + time dash) · canvasWhite cells 0.08 u; the top row's
    countdown digits are a 5-cell flip strip that changes every few seconds. It is scenery: never readable
    text, never larger than the board.

Props around it (24):

- 6 waiting passengers on the pier (one with a backpack, one with a child, one reading)
- 3 passengers on the ferry stern deck
- 1 deckhand in mustard shirt holding the bow rope
- 1 ticket seller inside the booth
- 4 crates (woodLight) and 2 sacks (sail) stacked by the booth
- 2 coiled ropes on the pier head
- 1 bin (metal) and 1 bicycle leaning on the booth
- 2 fishing rods with a fisher sitting at the pier end, legs dangling, a bucket beside
- 3 gulls: 1 on a piling, 2 on the booth roof
- 2 life-ring stands on the pier (canvasWhite/red)
- 1 small dinghy tied under the pier (boatGreen)
- 4 channel buoys (2 red, 2 green) marking the ferry lane out of the cove

Ambient motion it owns: **the timetable trip.** 120 s loop: docked 40 s (gangway down, passengers on deck),
gangway up 2 s, pulls out and follows a spline out of the cove, rounds the sea stacks, returns. Bob ±0.06 u at
3 s, roll ±1.5° at 4.2 s whether docked or moving. The board's countdown and the readout's NEXT FERRY count down
to the same departure.

On inspect: the ferry is shown docked (if it is out on a trip, it eases back to the pier as part of the
inspect move; the timetable clock keeps running and the ferry rejoins its loop on close). The board's top row lights canvasWhite
fully and the deckhand raises an arm. The pier and board come forward with the ferry as one group.

### 1.2 Lifeguard tower (EMMA) · front beach, a = 1.25

A raised wooden hut on stilts with a ramp, the classic beach-patrol shape, painted mustard and red.

Tower (5 × 5 × 7.5 overall):

1. Four stilts · 0.25 × 0.25 × 3.2 · canvasWhite
2. Diagonal braces between stilts · 0.12 thick, X on each face · canvasWhite
3. Platform deck · 4.2 × 4.2 × 0.2 · woodLight
4. Hut box · 3 × 3 × 2.2 · mustard
5. Hut red band (belly stripe) · 3.05 × 3.05 × 0.35 · red
6. Front window, wide · 2.4 × 0.7 · sea, frame ink
7. Side windows · 1.0 × 0.7 each · sea
8. Door on the ramp side · 0.8 × 1.6 · red
9. Roof, low pyramid · 3.6 × 3.6 × 0.9 · red, ridge cap canvasWhite
10. Wrap-round balcony rail · 0.9 high, posts every 0.6 · canvasWhite
11. Ramp to sand · 1.1 wide × 6 long, slope ≈ 30° · woodLight, slats every 0.3
12. Ramp handrails · metal
13. Flagpole on roof corner · 0.08 × 3.0 · metal
14. Flag · 1.0 × 0.65 · red (calm) / accent (alert), cloth with 6 segments for flutter
15. Second flag halyard and cleat · thin · sail
16. Binoculars on a tripod mount at the front rail · 0.25 × 0.4 · ink
17. Rescue buoy (torpedo can) hanging on the rail · 0.8 × 0.25 · accent-adjacent red #b63f36 with canvasWhite text dashes
18. Ring buoy on the stilt · r 0.35 · canvasWhite with red quarters
19. Megaphone hook · 0.2 cone · canvasWhite
20. Weather vane on roof peak · 0.4 · metal
21. Sign under the window "dash dash" board · 1.6 × 0.35 · canvasWhite
22. Shade awning over front window · 3.0 × 0.8 tilted 20° · canvasWhite/red stripes
23. First-aid box on the deck · 0.4 cube · canvasWhite with red cross
24. Surf rescue board leaning on stilts · 2.4 × 0.6 · red with canvasWhite stripe
25. Paddle board rack (2 boards) · 1 × 0.5 × 1.4 · metal + mustard boards
26. Footprints trail from ramp to water · decal dots · sand × 0.9

Props around it (26):

- 1 lifeguard on the balcony (red shirt), rotates slowly to scan
- 1 lifeguard at the ramp foot holding a buoy
- 3 beach umbrellas within 10 u (red/canvasWhite, mustard/canvasWhite, teal/canvasWhite), each with 1–2 towels
- 4 sunbathers on towels, 2 sitting, 2 lying
- 2 kids with a bucket and spade by a sandcastle (sandcastle: 3 cones on a block, sand × 0.92)
- 1 beach ball (canvasWhite/red/sea segments)
- 2 sun loungers (canvasWhite)
- 1 cooler box (sea with canvasWhite lid)
- 1 swim-zone float line in the water: 14 floats on a rope, alternating mustard / canvasWhite
- 2 swimmers in the shallows (head + shoulders only), 1 on an inflatable ring
- 1 bin and 1 outdoor shower post (metal, sand drain square)
- 2 flip-flop pairs, 1 sandal pair at the towel edges

Ambient motion it owns: **the flag flutter** (cloth segments wave at 1.4 Hz, amplitude 0.12 u at the free edge,
phase runs edge to pole). The balcony lifeguard turns ±40° over 8 s.

On inspect: **calm → alert.** Over 600 ms the flag slides from half-mast to the top, colour cross-fades
#b63f36 → #ff5a36, flutter rises to 2.4 Hz; the balcony lifeguard raises the binoculars and holds; the
ground lifeguard turns to face the water. On close it returns to calm over 600 ms.

### 1.3 Market stall + signpost + stepping stones (AsikaGo) · a = 3.4

A beach market stall (sari-sari / food stall feel) with a striped awning, a grill whose smoke rises, a crowd of
small goods. Stepping stones cross the stream mouth from the path to the stall; the signpost stands at the first
stone. The stones are the roadmap.

Stall (5 × 3.2 × 3.4 overall):

1. Counter base · 4.4 × 1.2 × 1.0 · woodLight, front planks with gaps
2. Counter top · 4.6 × 1.4 × 0.1 · wood
3. Back shelf frame · 4.2 × 0.5 × 2.2 · wood
4. Shelf boards · 3 levels · woodLight
5. Four corner posts · 0.15 × 0.15 × 2.8 · trunk
6. Awning frame · 5 × 3.2 · metal
7. Awning cloth, pitched, 8 stripes · red / canvasWhite, scalloped front edge (8 scallops)
8. Awning valance flaps · 0.3 drop · red
9. Side wind panels (half height) · canvasWhite
10. Hanging string of 6 small bulbs along the awning edge · canvasWhite
11. Shop sign board above awning · 2.4 × 0.5 · canvasWhite, 5 ink dashes (no readable text)
12. Grill drum on the side · 1.0 × 0.6 × 1.0 · ink, lid open
13. Chimney pipe · 0.12 × 1.4 · metal
14. Skewers on the grill · 6 sticks · trunk with red/mustard dots
15. Glass display jars on counter · 5, r 0.12 · seaShallow at 0.7 opacity
16. Fruit baskets · 3 · woodLight baskets, fruit mustard / red / leafLight
17. Coconut pile · 7 spheres r 0.15 · trunk
18. Hanging bananas bunch · leafLight → mustard
19. Price slate · 0.4 × 0.3 · ink face, canvasWhite dashes
20. Cash tin · 0.25 · metal
21. Stools · 2 · woodLight seat, metal legs
22. Water drum with tap · 0.5 × 0.9 · sea
23. Ice cooler · 0.8 × 0.5 · canvasWhite

Signpost (at the stones' start):

24. Post · 0.15 × 2.6 · trunk
25. Four arrow boards at staggered angles · 1.1 × 0.25 each · canvasWhite / woodLight alternate, ink dashes
26. Post cap · 0.2 pyramid · red

Stepping stones:

27. 7 flat stones across the stream mouth and up the sand, spaced 1.1 u, each 0.7–0.9 u wide, 0.15 above water ·
    rockLight top, rock side. The 7th stone is at the stall's front step. Count is deliberate: a short ordered
    route, read left to right from the default camera.
28. Stone edging: 2–3 pebbles and a tuft of reeds (leafLight) beside every second stone. No numbers on the
    stones: numbers would turn scenery into a diagram.

Props around it (22):

- 1 vendor behind the counter (canvasWhite apron), 1 helper fanning the grill
- 3 customers in a loose queue, 1 child holding a parent's hand
- 2 bikes parked (one with a basket), 1 pedicab-style tricycle with a sidecar (red)
- 3 crates (woodLight), 2 sacks of rice (sail), 1 gas tank (mustard) beside the grill
- 1 bin, 1 plastic chair stack (canvasWhite, 3 high)
- 1 dog asleep in the awning shade (trunk)
- 1 umbrella table (teal/canvasWhite) with 2 chairs and a customer eating
- 2 lamp posts flanking the path in
- 1 chalk A-frame board by the signpost (ink face)
- 2 gulls on the awning ridge

Ambient motion it owns: **grill smoke.** 3–4 puffs alive at once: spawn every 1.6 s at the pipe top, rise
1.1 u/s, drift +0.3 u/s with the wind direction shared with the weather station, scale 0.25 → 0.9, fade over
3 s. Flat-shaded icospheres, foam at 0.85. The awning scallops ripple 0.02 u.

On inspect: the 7 stones light in order, front to stall, each rockLight → canvasWhite for 120 ms, 90 ms apart
(total about 750 ms), then settle back. The signpost arrows swing to point along the stones. Once per inspect.

### 1.4 Weather station on a dune (Assay Research) · dune shoulder, a = 4.9

A small research station: a mast with a cup anemometer and wind vane, a Stevenson screen (louvred white box),
a rain gauge, a solar panel, a tide pole standing in the water below the dune, and a trophy pennant.

Station (8 × 6 × 9 overall incl. mast):

1. Dune mound · 14 × 10 × 3, smooth, grassShade top with sand flanks · grassShade / sand
2. Dune grass tufts on the mound · 40 instanced · leafLight
3. Boardwalk up the dune · 1 u wide, 9 long, 2 bends · woodLight on trunk posts
4. Instrument hut · 2.4 × 2 × 2.2 · canvasWhite, door sea, roof red
5. Hut vent and pipe · metal
6. Lattice mast · 0.4 × 0.4 × 7, 3 legs with X bracing · metal
7. Guy wires · 3, tube r 0.02 · ink at 50%
8. Cup anemometer: hub + 3 arms + 3 cups · r 0.45 · canvasWhite cups, metal arms
9. Wind vane, arrow 0.9 long · metal tail, red tip
10. Cardinal cross under vane (N E S W tips) · metal
11. Aviation light at mast top · 0.12 · red
12. Stevenson screen on legs · 0.8 × 0.6 × 0.7 on 1.2 legs · canvasWhite, louvre lines ink 30%
13. Rain gauge cylinder · r 0.18 × 0.6 · metal with canvasWhite funnel
14. Second rain gauge (tipping-bucket, square) · 0.4 cube · canvasWhite
15. Solar panel on a tilt frame · 1.4 × 0.9 at 35° · sea with canvasWhite grid lines
16. Battery box · 0.5 × 0.4 · ink
17. Radio antenna whip · 0.04 × 2 · ink
18. Satellite dish small · r 0.35 · canvasWhite
19. Fence around the instruments, posts every 1 u · 0.8 high · woodLight with 2 rope lines
20. Tide pole in the water below · 0.2 × 4.5, painted bands every 0.5 u · canvasWhite / red alternating
21. Tide pole float marker · 0.25 cube · mustard (rides the tide)
22. Tide pole pile footing (rocks) · 4 small faceted rocks
23. Pennant pole · 0.06 × 2.4 · metal
24. Trophy pennant · 1.1 × 0.5 long triangle · mustard with a red edge stripe and a tiny canvasWhite "20" block
    (two blocks, not real glyphs at this size; the panel carries the real number)
25. Clipboard station: a lectern with a clipboard · trunk / canvasWhite
26. Notice board with 3 pinned sheets · 1 × 0.7 · woodLight / canvasWhite
27. Windsock on a short pole · 1.0 long, 5 bands · red / canvasWhite

Props around it (18):

- 1 researcher at the lectern (canvasWhite coat), 1 crouched by the rain gauge
- 2 equipment cases (mustard), 1 toolbox (red)
- 1 bicycle at the boardwalk foot
- 1 bench at the dune top facing the sea, 1 couple sitting on it
- 3 sand fences (slatted, trunk) along the dune flank
- 2 small flowering shrubs, 1 driftwood log
- 1 gull standing on the mast's lowest brace
- 1 bucket with a measuring stick
- 1 rope coil and 1 spare tide marker lying by the fence

Ambient motion it owns: **the anemometer spins** (0.8 rev/s, steady, with a ±10% gust swell every 7 s that
the vane, windsock and smoke direction also follow). The tide float rides the tide pole: ±0.3 u, 90 s period,
same value as the readout TIDE.

On inspect: the cups spin up to 1.6 rev/s over 800 ms, the pennant rises from half to full and flutters
(1.6 Hz), the researcher turns and notes on the clipboard. On close, back to baseline.

### 1.5 First-aid hut under construction (Medical-AI, in progress) · a = 0.2

A small clinic hut, half built: concrete base done, timber frame up, one wall clad, roof trusses only, red cross
sign leaning against the wall waiting to go up. Scaffolding on one side, a small tower crane.

Hut and site (10 × 8 × 9 incl. crane):

1. Concrete slab · 5 × 4 × 0.3 · #d6d3cb (addition: concrete; a light warm grey so it reads as poured, not sand)
2. Timber frame studs · 0.12 × 0.12 × 2.6 every 0.6 · woodLight
3. Top and bottom plates · woodLight
4. Clad wall (one long side done) · 5 × 2.6 · canvasWhite
5. Window opening in the clad wall · 1 × 0.8 · empty, frame woodLight
6. Door frame, no door · 0.9 × 2 · woodLight
7. Roof trusses · 4, triangle 4 × 1.4 · woodLight
8. First two rows of roof sheeting on one side · red
9. Red cross sign, leaning · 1 × 1 · canvasWhite face, red cross
10. Scaffold tubes · grid 3 bays × 2 lifts on the open side, r 0.05 · metal
11. Scaffold boards · 2 levels · woodLight
12. Scaffold ladder · metal
13. Toe boards · mustard
14. Safety netting on one bay · sail at 0.6 opacity
15. Tower crane mast (lattice) · 0.5 × 0.5 × 8 · mustard
16. Crane jib · 7 long · mustard lattice
17. Counter-jib with concrete counterweights · 2.5 long · mustard / #d6d3cb blocks
18. Operator cab · 0.7 × 0.7 × 0.8 · canvasWhite, window sea
19. Hoist cable + hook block · ink cable, mustard block
20. Load on the hook: a bundle of 6 planks · woodLight
21. Crane base ballast blocks · 4 · #d6d3cb
22. Site fence panels (mesh, on feet) around the site · 12 panels 2 × 1.2 · metal frame, mesh at 0.35
23. Hazard barrier boards · 3, red/canvasWhite stripes
24. "Coming soon" sign at the fence gate · 1.6 × 0.9 on 2 posts · canvasWhite face, ink dashes for lettering,
    a red cross mark at left (readable text is in the panel, not on the model)
25. Site hut (portable office) · 2.4 × 1.4 × 1.4 · canvasWhite, sea window
26. Portable toilet · 0.8 × 0.8 × 1.6 · teal

Props around it (24):

- 3 builders in mustard hard hats: 1 on the scaffold, 1 guiding the crane load, 1 carrying a plank
- 1 site lead with a rolled plan (canvasWhite shirt, red hat)
- 1 wheelbarrow with sand, 1 cement mixer (red drum)
- 2 sand piles, 1 gravel pile (rock)
- 1 timber stack (8 planks), 1 brick pallet (red bricks)
- 4 traffic cones (accent? **no:** mustard with canvasWhite band; the UI's #ff5a36 stays rare)
- 2 tool boxes, 1 ladder on the ground, 1 bucket
- 1 work lamp on a tripod
- 1 water tank (canvasWhite) on a stand
- 1 bin and 1 skip with offcuts
- 1 stretcher leaning against the site hut (the one hint of what the hut is for)
- 1 gull on the crane jib tip

Ambient motion it owns: **the crane works.** The jib slews ±25° over 12 s (ease-in-out sine), the hook lowers
the plank bundle 3 u to the scaffold and rises empty, then reloads off-screen (bundle reappears at the top
while the jib faces away); full cycle 24 s.

On inspect: the crane stops mid-swing with the load hanging (honest: paused, in progress); one builder waves;
the work lamp switches on (bulb canvasWhite → lamp #ffb347, the only day use of lamp colour). On close the
crane resumes.

### 1.6 The rocky mountain

Character: a weathered volcanic-looking peak with stepped cliffs, like the railway reference's mountain but
warm stone, not grey, and greened at the foot.

Parts (30 u high, base 40 × 34):

1. Base mass · low-poly, 600–900 triangles, flat-shaded facets · rock / rockLight on up-facing facets
2. Cliff faces · 3 near-vertical faces on the sea side and the front, 8–12 u tall · rock with horizontal strata
   lines every 1.2 u (rockDark, 1 px), echoing the soil bands on the cut slab
3. Ledges · 3 flat ledges at 9, 16 and 22 u, each 3–5 u deep · grassShade tops with 4–8 tufts and 1–2 bushes
4. Summit · two peaks, the higher at 30 u, the lower at 26 u, a saddle between
5. Lookout on the lower summit · 4 × 3 deck · woodLight, metal railing, a coin telescope (metal on a post), a bench,
   a small flag (red), 2 hikers
6. Switchback path · 1.2 u wide, 6 turns from the grass at the foot to the lookout · sand × 0.92, edged with
   small stones every 1.5 u; 2 rope-rail sections on the steepest turns (metal posts, sail rope)
7. Boulder fields · 3 patches (foot left, ledge 1, saddle), 10–16 boulders each, 3 size classes
8. Scree fans · 2, below cliffs · rockLight small instanced chips
9. Waterfall · from ledge 2 (16 u), a 0.9 u wide ribbon falling 10 u to a pool at 6 u; scrolling foam texture,
   flat; spray: 6 foam spheres pulsing at the base
10. Plunge pool · r 2.5 · seaShallow, foam ring
11. Stream · from the pool down the grass to the stall's stepping stones and the sea, 1–1.6 u wide, 3 bends,
    banks edged with small rocks · seaShallow
12. Footbridge over the stream on the mountain path · 3 × 1 · woodLight, rope rails
13. Caves: 1 shallow cave mouth on the cliff foot · rockDark recess
14. Mountain vegetation · 18 shrubs and 10 small hardy trees (cone canopies, leaf) on the lower slopes only;
    none above ledge 2 except tufts
15. Goats: 3 on the ledges (canvasWhite / trunk), the island's one surprise animal
16. A trail marker cairn at each switchback (5) · rockLight stacks of 3

Ambient: the waterfall ribbon scrolls 0.6 u/s; spray pulses 1.2 s; goats step every 6–10 s.

### 1.7 The coast

1. Coastline from the canvas `R(a)` shape, scaled up, with a cove bitten out at a = 2.3 and a rocky point at
   a = 5.3 (below the mountain cliffs).
2. Sand rises from the waterline to the grass with no step: height ramp 0 → 1.2 u over 6–9 u of beach; grass
   blends in over a 2 u noise edge (grass patches on sand, sand patches in grass).
3. Shallow ring: seaShallow, 3–6 u wide, wider in the cove, ending in a soft noise edge (no hard band).
4. Foam: 3 foam lines per stretch, rolling in and pulling back all the way round (see 6.6).
5. Sea stacks · 4 off the rocky point and 1 off the far beach; heights 4, 6, 7, 9, 3 u; faceted two-tone; the
   tallest has a sea arch (2 u opening). Tops carry grass caps (2 of them) and gull nests (twig rings trunk
   with 2 canvasWhite eggs on one).
6. Rocky outcrops along the shore · 6 clusters of 3–7 rocks at a = 0.4, 0.55, 1.2, 3.9, 4.05, 5.3 (canvas
   positions), half in the water, foam rings around them.
7. Tide pools · 3 on the rocky point, r 0.8–1.4 · seaShallow, each with 2–4 dots: starfish (#e07a4f, five-arm
   flat star 0.25 u), anemones (red dots), 1 crab (red, 0.2 u, sidles 1 u every 8 s)
8. Boats offshore · 1 sailboat (canvas model: boatGreen hull, sail/sail × 0.95 sails) on a slow 80 s loop;
   1 bangka outrigger fishing boat (hull canvasWhite with a red and sea stripe, two bamboo outriggers trunk),
   anchored, 2 fishers; 2 kayaks (teal, mustard) paddling a 60 s figure loop; 1 small motor dinghy (red)
   tied at the pier
9. Buoys · 4 ferry-lane buoys (2 red can, 2 green cone), 1 yellow (mustard) mooring buoy, swim-zone float line
   at the lifeguard (see 1.2)
10. Driftwood · 5 logs on the beach (trunk × 0.9)
11. A jetty of 5 rocks at the cove's outer arm, with 1 fisher
12. Water dashes · 70 white dashes drifting across the open sea (canvas style), none inside the shallow ring

---

## 2. Island art

### 2.1 Vegetation (all instanced; counts are targets, ±15%)

| Kind | Count | Shape | Colours | Where |
|---|---|---|---|---|
| Coconut palms | 34 | trunk 4–7 u, 8 segments, slight curve leaning seaward, crown of 7 fronds (2 tones), 3 coconuts | trunk, leaf, leafLight, coconuts trunk | beach edge and lower grass, groves of 2–5, 5 singles |
| Short palms / palmettos | 16 | 1–1.5 u fan clumps | leafLight | dune foot, stall, lookout path foot |
| Broadleaf bushes | 70 | 3 sizes: 0.8, 1.3, 2.0 u, low-poly icosphere clusters of 2–3 | bush, leaf | grass edges, path edges, mountain foot |
| Hardy trees (mountain) | 10 | cone/ovoid canopy 2–3 u on a short trunk | leaf | lower mountain slopes |
| Grass tufts | 450 | 5-blade crossed cards, 0.3–0.5 u | grass × 0.85, leafLight | everywhere on grass, denser at edges and around rocks |
| Dune grass | 120 | taller thin tufts 0.6 u | leafLight, sand-tipped | dune, beach top |
| Flowers | 140 | 0.15 u heads in clusters of 3–7 | canvasWhite, mustard, shellB, red | under palms, along paths, the first-aid site edge (outside the fence) |
| Hedges | 4 runs | box hedge 0.8 u high, 4–8 u long | bush | along the path near the hut and the stall |

### 2.2 Rocks

1. Style: faceted (icosahedron detail 0 or 1, non-uniform scale, random rotation), **two-tone**: up-facing facets
   rockLight, others rock, cliffs and deep shade rockDark. Outlined like everything else.
2. Size classes: pebble 0.2–0.4 (instanced, 200), stone 0.6–1.2 (instanced, 80), boulder 1.5–3 (40), outcrop
   rock 3–6 (24, hand placed).
3. Rocks never sit singly on grass: always 1 large + 2–4 small, and half-buried (sink 20–35% of height).
4. Around every water rock: a foam ring that pulses with the wave cycle.

### 2.3 Paths

1. One main loop path (1.6 u wide, sand × 0.94, packed-earth edge 0.2 u in soil × 1.15) connects pier root →
   stall → dune boardwalk → mountain switchbacks → hut → lifeguard beach → pier. It explains the layout: a
   walk round the island.
2. Spurs: 3 short ones (to the lookout, to the tide pools, to the bench on the dune).
3. Path edging: small stones every 1.2 u on curves, 4 lamp posts along the loop (metal, canvasWhite bulbs),
   3 benches, 2 bins, 1 drinking tap, 2 direction posts.
4. The stepping stones are the only crossing of the stream on the main loop; the mountain footbridge is the
   other, higher up.

### 2.4 Life (moving)

1. Beachgoers walking: 10, on path splines and the wet sand line, speed 0.7 u/s, 2-frame leg swing (legs
   rotate ±20° at 2 Hz), turn round at spline ends with a 1 s pause.
2. Standing / sitting people (all structures plus beach): about 60 total.
3. Gulls: 7 circling in 3 groups, radius 10–22 u, height 14–24 u, one lap 14–20 s, wings flap 0.6 s every 3–5 s,
   otherwise glide; 6 perched (see props).
4. Goats 3, crab 1, dog 1.
5. Total moving things on screen at default zoom: 30–40. None crosses in front of a structure from the default
   camera (splines keep a 3 u margin round each clearing).

### 2.5 Rich, not clumped: placement rules

1. Poisson-disc scatter with per-kind minimum distance (palms 4 u, bushes 2 u, tufts 0.6 u) over a density map:
   0 in clearings, paths, water, beach slope below 0.4 u; 1.0 at grass edges and mountain foot; 0.5 in open
   grass.
2. Clearings around structures are **prop zones**, not empty: the 10–30 props live there, vegetation does not.
3. Every 20 × 20 u cell of land holds something that moves or something to find (a person, a bench, a shell,
   a tide pool). Check by eye from the default camera at 1440 × 900.
4. Height rule: from the default camera, nothing taller than 4 u stands between the camera and a structure.
   Palms near the front coast lean away.
5. Colour rule: no two neighbouring umbrellas or awnings share a stripe colour.
6. Leave 3 calm areas (open grass in front of the hut, the dune top, the cove water) so the eye rests.

---

## 3. Seashell easter egg

1. Shapes (6, low-poly, 30–80 triangles each):
   - scallop: fan with 9 ribs, two ears
   - cowrie: glossy ovoid with a toothed slit underneath (slit is a dark line)
   - conch: spiral cone with a flared lip
   - moon snail: round, low spiral
   - clam: smooth half-disc with growth rings
   - auger: long thin spiral, 3:1
2. Size: 0.35–0.5 u long (about a quarter of a person's height; 6–10 px at default zoom, 18–28 px when the camera
   is close). Never larger than a crate.
3. Colours: shellA #f4e9e1 and shellB #f2c9b8, plus one rare shade #e9d6c4 (sand-pink, a third tone so a row
   of shells does not look printed).
4. Placement: on the wet sand just above the foam line's highest reach, spread round the whole perimeter, at
   least 8 u apart, at least 5 u from any structure clearing; 2 in tide pools, 1 by the sandcastle. The foam
   reaches just below them so the waves seem to have left them there.
5. Logo: drawn as a tiny **emboss**, not a sticker. Build one 4 × 4 atlas (512 px, 128 px per logo) from the
   real simple-icons SVG paths (CC0), white logo on transparent. The shell's material multiplies the atlas
   alpha into a darker tone of the shell colour (× 0.8), so at rest the logo reads as a faint carved mark
   on the shell's top face. Logo occupies 45% of the shell's top area.
6. Hover or focus: the shell lifts 0.12 u over 150 ms, rotates 15° toward the camera, and the mark fills in its
   real brand colour (simple-icons hex) over 150 ms. Use the real path, never a drawn look-alike.
7. Label: a small tag 12 px above the shell's projected point: `PYTHON` · 11 px / 1, weight 400, tracking .09em,
   uppercase, colour #1d2730 on #dde7eb, 1 px #6f7c85 border, padding 4 × 7 px, radius 0, no shadow. Fades in
   150 ms ease, out 100 ms. Clamped inside the viewport by 12 px.
8. Keyboard: the 14 shells are one tab stop, `role="group"` named "Seashells, 14 tools". Arrow keys move
   between shells (roving tabindex), each a button named "Seashell: Python". Tab leaves the group. Order:
   round the coast clockwise.
9. Click does nothing more than hover (no panel). Touch: tap shows the tag for 2 s.
10. The 14 tools (in coast order):
    Python, TypeScript, C#, .NET, Dart, Flutter, FastAPI, React, Next.js, Three.js, PostgreSQL, pytest, Git,
    GitHub Actions.
    Left out: xUnit (no simple-icons logo; it appears in the AsikaGo panel instead) and Blender (least tied to
    the five projects). **Check at build:** simple-icons is not installed; add it as a dev dependency or copy the
    14 paths into a JSON with their slugs. If `csharp` is missing from the installed version (Microsoft
    requested removals), swap C# for Blender and keep `dotnet`.

---

## 4. 2D UI at pixel level

### 4.1 Tokens

1. Font: `ui-monospace, Menlo, Consolas, "Cascadia Mono", monospace`. Weights 400 and 600 only.
2. Colours: the canvas set, plus **[A11Y] label ink #5a666f** for any text that carries information on
   #dde7eb. Reason: canvas inkSoft #6f7c85 on #dde7eb is **3.4:1**, under the 4.5:1 that 12 px text needs.
   #5a666f is **4.7:1** and looks the same at a glance. Keep #6f7c85 for hairlines, frames and the decorative
   top-right label.
3. **[A11Y] Button label.** White on #ff5a36 is **3.1:1** (fails for 11 px text). Use ink #1d2730 on #ff5a36:
   **4.9:1**. The orange fill, radius 2 and caps stay as the canvas shows.
4. **[A11Y] Smallest text 11 px.** The canvas action style is 9 px; raise it to 11 px (below 10–11 px fails
   readability guidance). Same weight, tracking and caps.
5. Hairline: 1 px #6f7c85. Radius: 2 on the button, 999 on the one status pill, 0 elsewhere.
6. No shadows on UI, no gradients, no emoji, no icons except the two keycaps (`ESC`, `TAB`) drawn as text in
   a hairline box.
7. Corner insets: 32 px (≥1280 wide), 24 px (768–1279), 16 px (phone).

### 4.2 Left panel (top-left)

```
32px
36px ┌──────────────────────────────┐
     │ KRYSTELLE                    │  600 44/0.95 .01em #1d2730
     │ ANTONETTE                    │
     │ M. ELEDIA                    │
     │                              │  20px
     │ Computer Science student at  │  400 12/1.5 0 #4f5d67, max-width 300px
     │ the Polytechnic University…  │
     │                              │  20px
     │ [ DOWNLOAD RÉSUMÉ ]          │  button
     └──────────────────────────────┘
```

1. Name: the full name in caps, broken into three lines as above (the canvas title is 70 px but the full name
   would run to 1,200 px; 44 px keeps the canvas weight and line-height at a width of about 260 px). `<h1>`.
   At 1024–1279 wide: 36 px. Never auto-shrunk with clamp below 36.
2. Description: the brief's text, unchanged, 12/1.5, #4f5d67 (5.4:1), max-width 300 px (about 45 characters a
   line, 6 lines).
3. Button: `DOWNLOAD RÉSUMÉ`, 600 11/1, .09em, caps, ink #1d2730 on #ff5a36, padding 12 × 16 px (height 35 px,
   width about 170 px), radius 2. `<a href="/Krystelle-Eledia-Resume.pdf" download>`. Hover: translateY(-1px)
   150 ms ease. Press: scale .98. Focus-visible: 2 px #1d2730 outline, offset 2 px. Nothing else on the
   page is orange.
4. The panel stays put and fully visible while a structure is inspected; it is never blurred.
5. The panel's box (about 340 × 330 px) is excluded from scene clicks; the island's default framing keeps the
   slab's left corner clear of it (camera offset +6% to the right at ≥1280).

### 4.3 Corners

1. Top-right: `KEI WEST` · 400 12/1.2 .09em #6f7c85 (decorative place label, like the references' scene name;
   `aria-hidden`).
2. Bottom-left hint: `DRAG TO TURN · CLICK A BUILDING` · 400 12/1.2 .09em #5a666f. On touch devices
   (`(hover: none)`): `DRAG TO TURN · TAP A BUILDING`. While a structure is hovered or focused, the hint text
   swaps to its name: `LIFEGUARD TOWER · CLICK TO LOOK CLOSER` (instant swap, no animation; this is the
   hover hint's text half). While inspecting: `DRAG TO TILT · ESC TO GO BACK`.
3. Bottom-right readout: `TIDE 0.82 M · WIND 11 KN NE · NEXT FERRY 3:47` · 400 12/1.2 .04em #5a666f,
   `font-variant-numeric: tabular-nums`, so digits never shift the line. Values: tide from the scene's tide
   sine (2 decimals, updates every 2 s), wind from the gust swell (integer knots, direction fixed NE), ferry
   from the timetable loop (m:ss, every second; `NOW BOARDING` while docked with gangway down). `aria-hidden`;
   it is decoration.
4. All four corners sit 32 px in. None of them is ever behind the project panel (the panel stops 72 px above the
   bottom edge).

### 4.4 Project panel (desktop, ≥ 900 px wide)

Position: right side, width 380 px, right 32 px, top 96 px, max-height calc(100vh − 168 px), scrolls inside
if needed (it should not with this copy). Background rgba(221,231,235,.86) + backdrop-filter blur(14px),
1 px #6f7c85 border, radius 0, padding 24 px. Reduced transparency: solid #dde7eb. `role="dialog"`,
`aria-modal="false"`, labelled by its `<h2>`.

The inspected structure is framed in the area between the left panel and the project panel (centre of the
remaining width), so it never sits under either.

```
┌──────────────────────────────────────┐
│ 01 / 05 · FERRY PIER      [ESC] BACK │  index 400 11/1 .098em #5a666f · back right-aligned
│                                      │  16px
│ eBangka                              │  h2 600 36/0.95 .01em #1d2730
│                                      │  12px
│ When the next Pasig River ferry      │  hook 400 14/1.45 #1d2730, max 32ch
│ leaves, and which station is nearest.│
│ ──────────────────────────────────── │  20px, hairline, 20px
│ ▪ fact                               │  400 12/1.5 #4f5d67, 10px between facts
│ ▪ fact                               │  bullet: 4×4 #1d2730 square, 8px from text, hanging
│ ▪ fact                               │
│ ──────────────────────────────────── │  20px, hairline, 16px
│ ROLE    Own project                  │  dl: dt 400 11/1.4 .09em #5a666f caps; dd 400 12/1.4 #1d2730
│ STACK   Node.js · Express · Leaflet  │  dt column 64px, row gap 8px
└──────────────────────────────────────┘
```

1. Index line: `01 / 05 · FERRY PIER`. The number is the structure's place in the tab order round the island
   (clockwise from the pier), so it says something true; the screen reader hears "Project 1 of 5".
2. Name: the project's own spelling (eBangka, EMMA, AsikaGo, Assay Research, Medical-AI project). Not caps:
   the project names are proper names and the caps rule is for labels.
3. Hook: one line, 14 px, ink. It is the only 14 px text on the page; it carries the panel.
4. Facts: 3–5, each one sentence, max 2 lines at 380 px. No bold inside facts; numbers carry the weight.
5. Meta: `ROLE`, `TYPE` (Academic / Hackathon / Own project), `STACK`. Stack is a plain line with ` · `
   separators, not chips.
6. Back control: text button `ESC BACK` where `ESC` is a keycap (1 px #6f7c85 box, padding 2 × 4 px, 11 px
   text, the minimum). Whole control 400 11/1 .09em #5a666f, hit area
   padded to 32 × 28 px. Hover: colour #1d2730, 150 ms. Focus-visible: 2 px #1d2730 outline. Focus moves to the
   panel's `<h2>` (tabindex -1) on open, and back to the structure's button on close.
7. **In progress (Medical-AI):** index `05 / 05 · FIRST-AID HUT`, name `Medical-AI project`, then a status pill
   `IN PROGRESS` (400 11/1 .09em, #1d2730, 1 px #6f7c85 border, radius 999, padding 6 × 10 px) where the hook
   would be. Nothing else: no facts, no meta, no hairlines. The panel is short and that is the point. A small
   4 px #e2b13c square sits left of the pill's text (the crane's mustard: a link between scene and panel, the
   only non-ink colour inside any panel).
8. Hit areas: each structure has a transparent DOM `<button>` positioned over its projected bounds (updated per
   frame while the camera moves), named `eBangka, ferry pier. Open project.` These carry Tab order and the
   focus ring (2 px #1d2730 outline, offset 4 px, around the projected box). Pointer picking uses one invisible
   proxy box per structure that includes its props.

### 4.5 Phone (< 900 px wide, and any touch device under 600 px tall)

1. Top strip, height auto (≈ 64 px), padding 14 × 16 px, background #dde7eb at .92, bottom hairline:
   - name on one line `KRYSTELLE ANTONETTE M. ELEDIA` · 600 13/1.2 .01em #1d2730; wraps to two lines below
     380 px.
   - button right-aligned, same style as desktop, height 44 px (padding 16 × 14 px) for touch.
   - The description is hidden visually on phones (kept in the DOM for screen readers). The strip must stay a
     strip; this is the one cost.
2. Island fills the rest; camera zoomed so the slab fits the width with 8% margin.
3. Bottom-left hint `DRAG TO TURN · TAP A BUILDING` at 16 px in, 11 px. Readout hidden below 600 px width
   (no room; it is decoration).
4. Tap a structure: it moves to the top 40% of the screen; a sheet slides up from the bottom.
5. Sheet: full width, max-height 60vh, background solid #dde7eb (no blur on phones), 1 px top hairline,
   radius 0 (canvas: no rounded cards), padding 12 px 20px 24px + safe-area inset. Grabber: 36 × 4 px,
   #6f7c85, radius 999, centred, 8 px from top. Back: `BACK` text button top-right of the sheet, 44 × 44 hit
   area. Content same as desktop, name 30 px, hook 14 px, facts 13/1.5 (one step up for phone reading).
6. Dismiss: swipe down past 25% of the sheet height or velocity > 0.5 px/ms, tap the dimmed island, Back, or the
   system back gesture (history state pushed on open and popped on close, no route change).

### 4.6 Loading and failure

1. While loading: the page shows the left panel and corners at once (they are HTML). Centre of the scene area:
   `LOADING ISLAND 64%` · 400 12/1.2 .09em #5a666f, tabular nums, determinate. Under it a 160 × 1 px hairline
   bar filling in #1d2730. No spinner, no skeleton.
2. WebGL unavailable or context lost twice: replace the scene with a plain list of the five projects in the same
   panel style, stacked, with the line `The 3D island needs WebGL. Here are the projects instead.`
3. `<noscript>`: same list.

### 4.7 What was removed as AI slop

1. The canvas card's orange `Open repo` button: the brief has no links, and a second orange button would split
   the one action.
2. Stack chips / tag pills: replaced by one ` · ` line. Pill rows are the most generated-looking part of any
   portfolio card.
3. Numbered fact markers (01 / 02 / 03) on facts that are not a sequence: replaced by a plain square bullet.
4. "Explore my work", "Welcome", "Hi, I'm Kei 👋", scroll cues, a typing effect on the name: none.
5. A centred hero, a big-number stat block ("20th / 233" in 70 px): the award sits in the facts as a sentence.
6. Card shadows, glass glow, gradient borders, rounded 16 px cards: none (hairline, radius 0, flat).
7. Hover tooltips that pop project titles over the scene: replaced by the corner hint swapping its text.
8. Tech logos as a visible grid: they are hidden on shells instead.
9. Adjectives without facts ("passionate", "innovative", "cutting-edge", "seamless", "robust"): banned in copy.
10. An icon next to every label: none; the keycap is the only drawn element in text.

---

## 5. Copy

Rules: present tense for what the thing does, past tense for what Kei built. Every claim maps to a fact in
BRIEF.md. No links, no pictures. No em dashes in body copy.

### 5.1 eBangka · `01 / 05 · FERRY PIER`

- Hook: **When the next Pasig River ferry leaves, and which station is nearest.**
- Facts:
  1. Covers all 13 stations of the Pasig River Ferry, from static MMDA-style timetables. No GPS needed.
  2. Finds the next departure and the wait with a binary search over pre-sorted departure minutes
     (Transform & Conquer, then Decrease & Conquer).
  3. Picks your nearest station from your location with the Haversine distance.
  4. Live countdown, a "time machine" to check any hour of the day, and favourite stations.
- ROLE: Own project
- TYPE: Web app
- STACK: Node.js · Express · Leaflet · OpenStreetMap · vanilla JS

### 5.2 EMMA · `02 / 05 · LIFEGUARD TOWER`

- Hook: **An emergency monitoring app that helps teams track and manage incidents.**
- Facts:
  1. Built the app's map feature in Flutter.
  2. Built the navigation UI that moves people between the app's screens.
  3. Frontend contributor on the team.
- ROLE: Frontend contributor
- TYPE: Academic
- STACK: Flutter · Dart

(Thin on purpose: the brief gives two facts and nothing is invented. If the owner adds facts later, they go
here.)

### 5.3 AsikaGo · `03 / 05 · MARKET STALL`

- Hook: **Turns a Pasig micro-business into a step-by-step registration roadmap.**
- Facts:
  1. A C# rules engine that builds the roadmap from business type, category and city.
  2. Exclusion precedence decides which rules win when they overlap.
  3. Deterministic ordering: the same business always gets the same steps and requirements, in the same order.
  4. xUnit tests cover 12 registration scenarios, plus rule exclusions, location filters and ordering.
- ROLE: Backend contributor
- TYPE: Academic
- STACK: C# · xUnit

### 5.4 Assay Research · `04 / 05 · WEATHER STATION`

- Hook: **Compares AI research agents with tests that run the same way every time.**
- Facts:
  1. Placed 20th of 233 teams in the Bifrost track of the Global AI Hackathon.
  2. Built three Python research-agent variants on Tavily search and Bifrost-routed model calls.
  3. Proposed and built a cheaper-model-first strategy: a larger model steps in only when draft checks fail.
  4. Runs extra searches for weak sources and keeps unresolved claims apart from the answer.
  5. Backend tests for agent behaviour, model escalation, unsupported claims, rate limits, timeouts and
     HTTP failures.
- ROLE: Backend contributor, team of 3
- TYPE: Hackathon
- STACK: Python · Tavily · Bifrost

(Fact 4 check: the brief says "extra searches, and unresolved claims kept apart". "for weak sources" is the
reading of "source handling"; if the lead wants zero inference, use: `Source and claim handling: extra
searches, and unresolved claims kept apart.`)

### 5.5 Medical-AI project · `05 / 05 · FIRST-AID HUT`

- Name: **Medical-AI project**
- Status pill: `IN PROGRESS`
- Nothing else.

### 5.6 Micro-copy

| Where | Text |
|---|---|
| Hint, desktop | `DRAG TO TURN · CLICK A BUILDING` |
| Hint, touch | `DRAG TO TURN · TAP A BUILDING` |
| Hint, hovering/focusing a structure | `<STRUCTURE> · CLICK TO LOOK CLOSER` (touch: `TAP`) |
| Hint, inspecting | `DRAG TO TILT · ESC TO GO BACK` (touch: `DRAG TO TILT · SWIPE DOWN TO CLOSE`) |
| Readout | `TIDE 0.82 M · WIND 11 KN NE · NEXT FERRY 3:47` / `… · NOW BOARDING` |
| Back, desktop | `[ESC] BACK` |
| Back, phone | `BACK` |
| Top-right | `KEI WEST` |
| Loading | `LOADING ISLAND 64%` |
| No WebGL | `The 3D island needs WebGL. Here are the projects instead.` |
| Structure buttons (aria) | `eBangka, ferry pier. Open project.` / `EMMA, lifeguard tower. Open project.` / `AsikaGo, market stall. Open project.` / `Assay Research, weather station. Open project.` / `Medical-AI project, first-aid hut. In progress. Open project.` |
| Shell group (aria) | `Seashells, 14 tools` |
| Shell button (aria) / tag | `Seashell: Python` / `PYTHON` (tags: `PYTHON`, `TYPESCRIPT`, `C#`, `.NET`, `DART`, `FLUTTER`, `FASTAPI`, `REACT`, `NEXT.JS`, `THREE.JS`, `POSTGRESQL`, `PYTEST`, `GIT`, `GITHUB ACTIONS`) |
| Scene `aria-label` | `A 3D beach island. Five buildings stand for five projects: a ferry pier, a lifeguard tower, a market stall, a weather station and a first-aid hut under construction.` |
| Page `<title>` | `Krystelle Eledia · Kei West` |
| Meta description | `Krystelle Antonette M. Eledia, Computer Science student at PUP. Rules engines, research agents and the tests behind them, shown as a small 3D island.` |

---

## 6. Motion

### 6.1 Curves

- `easeOut` = cubic-bezier(.2, .8, .2, 1) (for things arriving)
- `easeInOut` = cubic-bezier(.45, 0, .2, 1) (for things returning)
- `ui` = ease, 150 ms (canvas: UI hover is 150 ms ease)

### 6.2 Inspect (open)

| t (ms) | What |
|---|---|
| 0 | Click/Enter. Auto-turn (if any) stops. Pointer events on the scene go to the inspect controller. |
| 0–220 | Structure group lifts +1.5 u, `easeOut`. |
| 120–900 | Group moves to its inspect pose (toward the camera, centred in the free area, scaled so its height fills 48% of the viewport), `easeOut`. Turns to its best 3/4 angle (set per structure). |
| 0–600 | Background pass: blur 0 → 6 px (at 1× DPR; scale with DPR), and mix toward #dde7eb 0 → 40% (dims by fading into the page ground, as the canvas `application` piece does, never toward black). |
| 380–800 | Panel enters: opacity 0 → 1, translateX 16 → 0 px, `easeOut`, 420 ms. |
| 600–1200 | The structure's inspect change plays (flag alert, stones light, cups spin up, crane stops, board lights). |
| 800 | Focus moves to the panel `<h2>`. |

### 6.3 Inspect (close: Esc, Back, click on the blur, swipe down)

1. Panel: opacity 1 → 0 and translateX 0 → 8 px, 180 ms `ease`.
2. Structure: back to its place, 650 ms `easeInOut`, starting at 80 ms; lands with no bounce.
3. Blur and dim: back to 0 over 500 ms, starting at 150 ms.
4. Inspect changes reverse over 600 ms.
5. Focus returns to the structure's button at 700 ms.
6. Switching directly between structures is not possible (the blur covers the others); close first.

### 6.4 Drag while inspected

1. Yaw ±35°, pitch ±15°, zoom 0.9–1.15 (wheel / pinch). Rubber band past the limits: 20% of the overflow.
2. Release: spring back to the inspect pose over 500 ms `easeOut`.
3. Keyboard: arrow keys turn 5° per press within the same limits; `+`/`-` zoom.

### 6.5 Hover / focus hint on a structure

1. Outline of that structure's group: ink alpha .6 → 1.0 and width 1 → 1.5 px, 150 ms `ui`.
2. Lift +0.25 u, 150 ms `ui`; drop on leave 150 ms.
3. Cursor: pointer. Corner hint text swaps (no animation).
4. Nothing else. No label in the scene, no tooltip, no panel preview.

### 6.6 Ambient loops (all slow, all quiet)

| Thing | Speed |
|---|---|
| Foam lines | 3 lines out of phase, each rolls in and pulls back over 3.6 s (canvas: t × .28); opacity follows sin(phase·π) |
| Swash (sand edge) | ±0.15 u over 7 s |
| Water dashes | drift 0.25 u/s, 70 dashes, wrap at the slab edge |
| Cut-side wave lines | 2 lines, phase speed 1.1 rad/s (canvas) |
| Tide | ±0.3 u over 90 s (tide pole float, readout) |
| Boats bob | ±0.06 u at 3 s, roll ±1.5° at 4.2 s (canvas: ±2 px over ≈3 s) |
| Ferry | 120 s timetable loop (1.1) |
| Sailboat | 80 s loop; kayaks 60 s |
| Palms | sway ±3° at the crown, period 5.7 s (canvas t × 1.1), phase by position so they move as a wind front |
| Bushes / tufts | vertex sway ±1.5°, 4 s, same wind front |
| Flags, windsock, pennant | cloth flutter 1.4 Hz (alert 2.4 Hz) |
| Anemometer | 0.8 rev/s, gust ±10% every 7 s |
| Smoke | 1 puff / 1.6 s, rise 1.1 u/s, 3 s life |
| Crane | 24 s cycle |
| Gulls | 1 lap / 14–20 s; flap 0.6 s every 3–5 s |
| Walkers | 0.7 u/s, legs ±20° at 2 Hz |
| Waterfall | texture scroll 0.6 u/s, spray pulse 1.2 s |
| Board countdown cells | flip every 4 s |

Rule: no ambient motion is faster than 2.5 Hz, and none flashes. The structures never move by themselves except
their one owned motion.

### 6.7 Reduced motion (`prefers-reduced-motion: reduce`)

1. Render one still frame (and re-render only on resize, camera drag, and inspect). Ferry docked, foam at
   mid-phase, flags in a fixed pose.
2. Camera drag still works (the person moves it), but with no inertia and no auto-turn.
3. Inspect: no flight. The structure appears at its inspect pose, the blur and dim appear, the panel appears,
   all in one frame. Inspect changes jump to their end state (flag at top in #ff5a36, crane stopped).
4. Close: same, one frame.
5. UI hover keeps colour changes, drops the 1 px lift.
6. Readout keeps updating its numbers (text change, not motion), ferry countdown in whole minutes.

### 6.8 Other

1. `prefers-reduced-transparency`: panel and phone strip solid #dde7eb, no backdrop blur.
2. Tab hidden: stop the render loop; on return, resume the clock from the timetable so the ferry is where the
   time says.
3. Pixel ratio capped at 2 (brief). On phones, background blur is half resolution.

---

## 7. Checks before calling the art done

1. At 1440 × 900, default camera: count props per structure (≥ 20 each, see lists) and moving things on screen
   (30–40).
2. Side-by-side with `source-funfair.png` and `source-drawbridge.png` at the same size: our island has more
   small things per square centimetre on the land, and the coast is busier than either.
3. Every structure is readable as itself at 1440 × 900 with the blur off and no labels.
4. Contrast: label ink #5a666f on #dde7eb 4.7:1; body #4f5d67 5.4:1; button ink on #ff5a36 4.9:1.
5. Tab order: résumé button → 5 structures (round the island) → shell group. Focus ring visible on each.
6. Reduced motion and reduced transparency both checked.
