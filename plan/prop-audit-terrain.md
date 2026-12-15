# Terrain props: intentional placement and realism audit (Builder A)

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
