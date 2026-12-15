# Prop audit: intentional placement and realism

Rule (owner): every prop has a one-line reason to be exactly where it is, and is something you would actually find on a tropical beach island in the Philippines. Anything without a reason was moved or removed. No props on steep slopes, in water (except boats, buoys, swimmers), overlapping or floating. Enforced by tests: `terrain/counts.test.ts` (people on slopes under 20 degrees and on dry land; boats keep 4 m apart and clear of the ferry route, pier, swim lane and rocks) and `structures/placement.test.ts` (no overlaps; ground props on slopes of 20 degrees or less and at least 0.5 m from the waterline).

Part 1 covers terrain and ambient life (builder A), with a Realism column. Part 2 covers structures and path furniture (builder B); its realism verdicts are in the Realism section at its end.

---

## Part 1: terrain and ambient life


Rule: every prop has a one-line reason for its exact spot, and is something you would find on a Philippine tropical island beach. Counts keep their floors.

| Prop group | Where | Purpose | Status | Realism |
|---|---|---|---|---|
| Swimmers (2) | In the sea off the lifeguard beach, between the lane buoys | Swim inside the lane the lifeguard watches | moved | Real: marked swim areas are normal. Kept |
| Swim-lane buoys (4) | Rectangle at the lifeguard angle +/-12 deg, 4 m and 13 m out; cans one edge, cones the other | Mark the swim lane | moved | Real. Kept |
| Mooring buoy (1) | About 4 m beyond the bangka's bow | The bangka rides at anchor beside it | moved | Real. Kept |
| Sunbathers, kid, sitter, beachcomber | Sand near the lifeguard, the first-aid post and the shell coast | Each does something tied to its spot | moved | Real. Kept |
| Jetty fisher | Standing on the capstone of the outermost jetty stone, rod out over the water | Fishes off the jetty end | moved | Real. Kept |
| Walkers (12) | Paths and the wet-sand line, only ground under 20 degrees and above water | Stroll the beach and lower paths | moved | Real. Kept |
| Bangka and 2 fishers | At anchor in open water, front of the island | Fishers seated inside an open hull with two outrigger floats | rebuilt | The outrigger fishing boat is the typical Philippine banca. Kept |
| Sailboat | Loop in the south-east corner | Sails the bay | moved | Plausible tourist day sailer. Kept |
| Kayaks (2) | One loop off the west beach, on opposite sides | A pair paddling near the shore | moved | Common beach rental. Kept |
| Boat lanes | Each boat in its own lane, 4 m or more hull to hull, clear of the ferry route, pier, swim lane, rocks and stacks | Boats never cross | new test | Real behaviour. Kept |
| Driftwood (5) | 2.6 to 3.8 m inland of the waterline | High-tide strandline | kept | Real. Kept |
| Cairns (5) | Beside the spur path | Mark the climb route | kept | Trail cairns are real. Kept |
| Edging stones | Both sides of paths, irregular spacing 1.1 to 3.5 m, offset and jitter varied | Define the path edge | kept | Spacing and offset now random, no even rows |
| Hedge runs (removed) | Were 5-box runs beside paths, one climbed the mountain spur | none | removed | Straight identical cubes read as filler. Replaced by 4 irregular shrub clumps (3 to 5 bushes of mixed sizes) beside the paths |
| Tide pools (3) | On a rock shelf beside a coastal outcrop at the waterline, ring of rim stones, irregular outline | Real rock pools with starfish and anemones | moved | Was a flat blue disc on open sand. Now a pool among rocks at the waterline. Changed |
| Outcrops and stacks | On the coast, half in the water | Wave-cut rocks that ring the island | kept | Real (Philippine sea stacks and coves). Kept |
| Mountain | Single massif with irregular ridges, gullies and spurs, cliff bands in uneven patches, no full rings | Natural volcanic hill | rebuilt | Was a terraced cone with even stripes. Changed |
| Boulders (40) | Cliff feet, as scree | Scree fans below the mountain | moved | Real. Kept |
| Pebbles | Around boulders, stones, driftwood and the path edge | Rubble gathers beside larger objects | moved | Real. Kept |
| Stones (84) | Waterline, path edge, stream banks, cliff feet | Stones sit where something collects or lines them | moved | Real. Kept |
| Coconut palms (34) | Beach and dune, lean seaward | Shoreline groves | kept | Real (niyog). Kept |
| Palmettos (18) | Four hubs near the buildings and the lookout path | Fan-palm undergrowth | kept | Buri and anahaw palms are real. Kept |
| Bushes (84, five size classes with jitter) | Beside paths, in moist spots of the mountain foot, coast band | Hedgerow and foot undergrowth | kept | Real. Kept |
| Canopy trees (12) | Beside the stream and in the moist gullies of the lower mountain, never on bare ridges | Wide-crowned talisay and narra | replaced | Were dark conifers, which do not grow in the Philippine lowlands. Changed to talisay and narra |
| Banana clumps (7) | Damp ground along the stream | Real island fruit plants | new | Real. Added |
| Bamboo stands (4) | Wet ground around the plunge pool | Real island plant | new | Real. Added |
| Tufts (cogon grass) | Around rocks and in gullies; ridges stay bare | Cogon and other grass | kept | Real. Kept |
| Dune grass, flowers | Dune foot and coast band; flowers in clusters under palms and beside paths | Planted where sand meets grass | kept | Real. Kept |
| Goats (3) | Flat rock ledges at three heights | Graze the rocky slopes, never the beach | kept | Goats on hills are real. Kept |
| Summit | 1.5 m clear around the peak | Reserved for the figure | kept | n/a |

## Rename

The "hardy trees" category is now "canopy trees". The count key `hardyTrees` is kept so the floors still apply (12 now); `canopyTrees`, `bananaClumps` and `bambooStands` are new keys.

## Not done

- Bushes and tufts still use some open-grass placement. Removing it would break the count floors (bushes 60, tufts 383).
- The sea is flat (y = 0), so the boat bob is a small vertical motion plus roll, not tied to a wave height.
- The jetty fisher stands on jetty stones in the water, so the "dry land" test exempts him along with swimmers.
- The back of the mountain is more irregular but is still one clean massif, with no detailed rock texture.


---

## Part 2: structures and path furniture


Rule: every prop is where it is for a one-line reason, and is shaped for that purpose. Ground was sampled on the real heightfield (world mode). Positions are structure-local metres (+z = the structure's front).
`placement.test.ts` now fails if two props overlap (intended pairings are whitelisted by name) or if a ground prop stands on more than 20 degrees of slope or within 0.5 m of the waterline (pier decks, the ferry and the swim zone are exempt because they are on a deck or are meant to be in the water).

## Ferry pier

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Ticket booth + seller | (-3.3, 1.9) at the pier root | Sells the tickets; the pier starts here | kept |
| Departure board | (1.6, -0.9), faces the approach path | What passengers read before boarding | kept |
| Waiting passengers 2, 5, 6 + child | in front of the board, z -2.5 to -3.5, turned toward it | Waiting for the next sailing | moved (were mid-pier at z 7-9, facing nothing) |
| Waiting passengers 1, 4 | seated on the canopy bench (3.6, 0.8 / 2.5), facing the pier | Waiting in the shade | moved |
| Waiting canopy + bench | (3.7, 1.7) | Shelter beside the board | kept |
| Notice stand | (-1.3, -2.2) beside the entrance | Timetable and tide notices where people arrive | moved (was where the queue stands) |
| Pier bin | (-2.0, -0.5) at the entrance | Last bin before the pier | kept |
| Luggage trolley | (3.3, -0.6) at the entrance | Luggage for the boarding passengers | kept |
| Bicycle | (-4.4, 3.6) against the booth wall | A passenger's bike left at the ticket booth | kept |
| Crates 1-4 and sacks 1-2 | pier head, east of the gangway (x 2.6 to 4.1, z 10.8 to 11.9) | Cargo landed from the ferry | moved (were on the grass beside the booth) |
| Mooring bollards 1-2 (new) | (+-4.5, pier head) where the mooring lines are made fast | Replaces filler: gives the lines something to tie to | added |
| Rope coils | (4.0, 13.0) by bollard 2, (-4.3, 12.5) by the fisher | Spare line next to where it is used | moved / kept |
| Pier fisher, 2 rods, fish bucket | west end of the pier head | Fishing off the pier end | kept |
| Life ring stands | (+-3.6, head edge) | Safety gear at the water edge | kept |
| Gulls | on a piling, on the booth roof | Perches | kept |
| Dinghy | (-2.7, 6.3) in the water under the pier | A tender tied up beside the pier | kept |
| Ferry passengers, deckhand | on the deck (stern deck, stern bench, bow) | Riding the ferry, standing on deck not on rails | kept |
| Waterline foam (new) | ring at the hull line, y = 0 | The hull sits 1/3 below / 2/3 above the water; foam shows it floats | added |

## Lifeguard tower

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Balcony guard, ramp guard | on the balcony, at the ramp foot | On watch, handing over | kept |
| Umbrellas red, mustard | (-5.2, 3.0), (-6.2, -1.8) over towels and sunbathers | Shade for the people lying beneath | kept |
| Umbrella teal + towel 4 + seated sunbather | (3.6, 3.0) / (3.9, 3.7) on dry sand | Same, moved up the beach | moved (were at the waterline, in the surf) |
| Sandcastle, 2 kids, bucket, spade | z 3.1 to 4.5, dry sand just above the waterline | Kids build where the sand is wet enough | moved (were in the water at z 6 to 6.5) |
| Beach ball | (0.9, 2.6) in front of the kids | Their game | moved |
| Flip-flops, sandals | next to the towels they belong to | Taken off by the sunbathers | moved flip-flops 2 off the waterline |
| Sun loungers | (5.2, 3.6), (7.0, 3.5) facing the sea | Sunbathing beside the tower | moved (overlapped each other) |
| Beach bin | (4.6, 0.5) by the ramp and loungers | Where the people are | moved (was alone behind the tower) |
| Cooler box | (-6.9, 2.4) at the umbrella group | The group's drinks | moved |
| Outdoor shower | (-3.2, -2.4) beside the tower | Rinse off before leaving the beach | moved |
| Swim float line, swimmers, ring | z 7.3 to 7.9, in the water | The marked swim zone | kept (meant to be in the water) |
| Gull on roof | tower roof | Perch | kept |

## Market stall

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Vendor, grill helper, sleeping dog | behind the counter | Working the stall, the vendor's dog | kept |
| Customers 1-3, child + parent | queue at x -1.5, z 1.0 to 2.6 | Queuing for food | kept |
| Bin | (-2.5, 2.9) beside the end of the queue | Where food waste is made | moved (was behind the stall, away from customers) |
| Bikes 1-2 | (-3.4, 1.4), (-3.9, 2.6) | Customers' bikes parked at the queue | kept |
| Table, umbrella, 2 chairs, diner | (-4.6, 4.4) | A diner eating at the stall | kept |
| Chair stack | (-5.6, 3.2) by the table | Spare chairs for the table | moved |
| Crates, rice sacks, gas tank | beside the grill / behind the counter | Stock and fuel for the stall | kept |
| Sidecar tricycle | (4.5, 2.4) | The delivery trike for the crates | kept |
| Lamp posts 1-2, chalk board | z 6.2 to 7.9 on the approach | Light and menu at the entrance | kept |
| Gulls on the signpost | sign top | Perch | kept |

## Weather station

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Lectern researcher | (-1.5, 2.4) | Logging readings | kept |
| Researcher 2 | (2.4, 0.5) seated | Reads the tide pole | kept |
| Boardwalk visitor | (-3.9, -2.2) | Walking the boardwalk | kept |
| Dune bench + bench couple | (2.0, 2.0), facing the sea, 3 m from the water | A couple watching the sea | moved (was on the dune edge at 64 degrees, half in the water) |
| Photographer + 2 equipment cases | (4.2, -0.6), cases at his feet | Photographing the sea; the kit he carries | moved (was in the water; cases were loose in the middle) |
| Toolbox | (-2.4, 1.2) by the hut | Maintenance kit | kept |
| Bicycle | (-6.2, -3.3) at the boardwalk start | The visitor's bike | kept |
| Sand fences 1-3 | inland dune toe, fence 3 along the dune edge (4.2, -2.4) to (2.9, 0.0) | Hold the dune | moved fence 3 (ran into the water) |
| Flowering shrubs | (-6.6, 2.6), (-6.2, -0.2) west planting bed | Planting at the boardwalk | moved shrub 2 (was in the water) |
| Driftwood | (-1.6, 5.2) at the tide line | Washed up by the tide | moved (was in the sea) |
| Bucket and measuring stick | (3.7, 0.6) | Measure the tide | kept |
| Spare tide marker | (0.2, 4.0) | Spare for the tide pole | moved |
| Rope coil | n/a | no reason to be there | removed |
| Gull on mast brace | mast | Perch | kept |

## First-aid hut (building site)

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Builder on scaffold, tool box 1 | scaffold, +x side | Working at height, tools beside them | kept |
| Builder guiding the load | (3.2, 2.1) under the crane | Guides the hoisted load | kept |
| Builder with plank, tool box 2 | (0.9, 3.0) | Carrying timber to the frame | kept |
| Site lead | (-1.4, 3.0) at the entrance | Directs deliveries | kept |
| Wheelbarrow | (1.5, 2.7) | Moving sand and cement | kept |
| Cement mixer | (1.0, 1.2) beside the sand and cement | Mixing where the materials are | moved (was across the site from the sand) |
| Sand piles, gravel pile, cement sacks | east side | Materials within the crane's reach | kept |
| Timber stack, brick pallet | west and north sides | Materials for the walls | kept |
| Traffic cones 1-3 | across the entrance at z 4.3 | Mark the entrance | moved cone 3 (was inside the hut footprint) |
| Traffic cone 4 | (2.9, 3.4) | Marks the crane's drop zone | kept |
| Ground ladder | (-0.5, -2.4) | Leans on the wall for access | kept |
| Site bucket, work lamp tripod | west side | The mixer's helper, evening light | kept |
| Water tank | (3.6, -3.6) | Water for the mixer | kept |
| Site bin, skip | at the entrance gate | Waste leaves the site here | kept |
| Stretcher, builder on a break, crate | west side, by the first-aid end | The hut's purpose; a break on a crate | kept |
| Passer-by reading the sign | (1.6, 5.9) | Reading the site sign | kept |

## Furniture and lookout

Sampled with a search that only accepts a spot that is outside every structure's clutter, on ground under 12 degrees, dry (3 m from the water) and not within 1.6 m of another piece. The main path runs through the structure zones, so the free, gentle stretches are main path arclength 9-16 and 33-41 and the spur 8-17.

| Prop group | Where | Purpose | Status |
|---|---|---|---|
| Lamps 1-3 | main path, 6 m spacing at s about 15, 34, 40 | Regular lighting along the path | moved |
| Lamp 4 | spur to the first-aid hut, s about 10 | Lights the way to the first-aid hut | moved |
| Benches 1-2 | main path, facing the sea (yaw computed from the shoreline) | Rest with a view | moved |
| Bench 3 | spur, facing the sea | Rest on the way to the hut | moved |
| Bins 1-2 | 1.8 m from benches 1 and 2 | Bins sit where people sit | moved (were on slopes of 27 and 42 degrees) |
| Drinking tap | main path s about 36 near bench 2 | Water for walkers | moved |
| Direction posts 1-2 | main path at the junction (s about 9.5) and by the weather road (s about 41) | Mark where the paths split | moved |
| Rope rails 1-2 | the steepest switchbacks to the lookout | Hand line where it is steep | kept |
| Lookout deck, telescope, bench, flag, hikers 1-2 | 16 m ledge at the end of the climb | The summit view: hikers use the telescope | kept |

## Realism (Philippine tropical beach check)

Each row repeats a prop group from the tables above with its realism verdict and the change made. Groups not listed were judged fine as they are (generic, on sand or a pier, nothing that reads as snow, pine or desert).

| Structure | Prop group | Realism verdict | Change made |
|---|---|---|---|
| Ferry | Dinghy | Reads as a generic rowing boat | Now a banca: two bamboo outrigger booms and floats on both sides |
| Ferry | Pier, crates, sacks, bollards, fishing | Fine (timber pier, rice-type sacks, hand-line fishing) | none |
| Ferry | Bicycle at the booth | Fine, very common | none |
| Lifeguard | Stilts, ties, diagonal braces | White-painted concrete-tower look, not local | Bamboo/timber colour (`woodLight`), trunk-coloured posts, rock footing blocks instead of concrete |
| Lifeguard | Hut and roof | Mustard walls and a red tile roof read as European | Timber hut walls, thatch-coloured roof (`mustard`) with a dark wood ridge |
| Lifeguard | Umbrellas, towels, loungers | Fine, and all on sand | none |
| Stall | Grill, LPG tank, rice sacks, plastic chairs, sidecar tricycle, dog | Fine (barbecue stall, sari-sari style goods, tricycle) | none |
| Stall | Chalk board, lamp posts | Fine | none |
| Weather | Sand fence | Dune/snow-style slatted fence is not local | Now a bamboo fence (light bamboo slats on wood posts) |
| Weather | Flowering shrubs | White/pink/cream flowers | Red and yellow/orange flowers (gumamela-like) |
| Weather | Driftwood, bench, boardwalk, bicycle | Fine | none |
| First aid / building site | Scaffold | Steel tube scaffold | Bamboo scaffold (`leafLight` poles, timber ladder), rock footing blocks |
| First aid / building site | Cones, mixer, wheelbarrow, corrugated roof sheeting, sand and gravel | Fine (usual for building sites there) | none |
| Furniture | Benches, bins, lamp posts, tap, direction posts, rope rails | Fine | none |
| Lookout | Deck, coin telescope, bench, flag | Fine | none |
| Girl | Red check shirt, jeans, white sneakers, glasses, flag | Owner's figure, left as approved | scaled to island-person height (1.7 m) |

## Detail tone-down (owner request, about 20 to 25 percent off small props)

| Category | Before | After | Why this one |
|---|---|---|---|
| Bushes | 84 | 66 | Weakest purpose first, then clustered near-duplicates; five size classes kept |
| Grass tufts | 433 | 340 | Densest, least noticed |
| Dune grass | 125 | 97 | Thinner stands, still reads as dune |
| Flowers | 150 | 117 | Fewer, still scattered in patches |
| Pebbles | 215 | 168 | Loose pebbles thinned |
| Stones | 69 | 55 | Cap lowered; stream-bank and shore stones stay |
| Path edging | every 1.1 to 3.5 m | every 1.4 to 4.3 m | About 20 percent fewer |
| Kept as is | palms 34, palmettos 18, boulders 46, tide pools, boats, people, canopy trees, bamboo, bananas | | These make it feel lived-in |

Draw calls stayed at 27 and triangles dropped from 76.1k to 69.3k. No new materials, so the program count is unchanged.

## Detail tone-down: small props around the structures (Builder B)

Owner change: cut about 20-25 percent of the small props (people, furniture, bins, crates, sacks, cones, clutter), weakest purpose first and near-duplicates in a cluster. Identity props kept: ferry departure board, lifeguard flag, stall sign and stepping stones, wind gauge and tide pole, crane and scaffolding, the girl and her flag, boats, logos. Counts are manifest props (people included).

| Structure | Before | After | Change | Removed |
|---|---|---|---|---|
| Ferry pier | 36 | 28 | -22% | 3 gulls, crate 4, sack 2, 2 rope coils, 1 waiting passenger |
| Lifeguard | 35 | 26 | -26% | roof gull, 2nd lounger, flip-flops 2, sandals, beach ball, 2nd kid, cooler, swimmer and swim ring |
| Market stall | 28 | 21 | -25% | 2 sign gulls, 2 crates, 1 rice sack, chair stack, 2nd table chair |
| Weather station | 22 | 17 | -23% | mast gull, spare tide marker, 3rd bamboo fence, 2nd shrub, 2nd equipment case |
| First aid / site | 31 | 24 | -23% | jib gull, 2 cones, cement sack 2, tool box 2, sand pile 2, site bucket |
| Furniture | 12 path items | 10 | -17% | lamp 4, bin 2 (now 3 lamps, 3 benches, 1 bin, 1 tap, 2 posts) |

The manifest prop floors in `manifest.test.ts` are lowered to match (24 / 22 / 18 / 14 / 20), since this overrides PLAN.md. The placement and grounding tests are unchanged and green.
