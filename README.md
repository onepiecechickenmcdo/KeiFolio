# keifolio

Welcome to my island!

This is the portfolio of **Krystelle Antonette M. Eledia**, an aspiring AI/ML engineer studying Computer
Science at the Polytechnic University of the Philippines. Instead of a page of cards, it's a small 3D beach
island. Every landmark on it stands for something I've built.

## Explore the island

| On the island | Project | Why it's there |
| --- | --- | --- |
| Ferry at a wooden pier | **eBangka** | A Pasig River ferry schedule tracker. The ferry leaves and comes back on a timetable, and the little board counts down to the next trip. |
| Lifeguard tower | **EMMA** | An emergency monitoring and management app. A lifeguard watches, spots trouble and responds. |
| Beach market stall with a signpost | **AsikaGo** | A registration roadmap for small businesses in Pasig. The stall is the business; the signpost and stepping stones are the steps. |
| Weather station on a dune | **Assay Research** | A way to compare AI research agents with repeatable tests, measured the same way every time. 20th of 233 teams at the Global AI Hackathon. |
| First-aid hut under construction | **Medical-AI project** | In progress. |
| Logos on the shore | **Tech stack** | Small hidden finds along the sand, one per tool. |
| The girl on the summit | **Me** | Click her (or *Download résumé*) for a hello and my résumé. |

- **Drag** to turn the island, **scroll or pinch** to zoom, **right-drag** or **Shift+drag** to move around.
- **Click** a landmark to pull it forward and read about the project. It sits on a cut of its own spot on the
  island, and you can turn, tilt, zoom and pan around it freely (**Q**/**E** turn, **PageUp**/**PageDown**
  tilt, **R** resets the view). **Esc** takes you back.
- Everything works from the keyboard too: **Tab** through the landmarks, **Enter** to open, **Esc** to close.
- If you prefer less motion, the island holds still.

## Run it yourself

You need Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3100, reloads as you edit
```

For the real thing:

```bash
npm run build
npm run start      # http://localhost:3100
```

Checks:

```bash
npm test           # unit tests
npm run check      # TypeScript
npm run lint       # ESLint
```

## How it's made

- **Next.js 16** and **React 19** for the page, **three.js** for the island. No 3D models are loaded: every
  rock, palm, boat and person is built in code.
- The look is flat colour, thin outlines and soft two-tone shading, with the island drawn as a cut block of
  sea so you can see the water and soil layers on its sides.
- Waves are worked out from how far each point of water is from the shore, so the foam rolls in along the
  whole coastline.
- The ferry, the departure board and the readout in the corner all follow one timetable.

```
src/
  app/          the page and its layout
  content/      project write-ups, landmarks and tech-stack lists
  ui/           panels, corners, the résumé button, phone layout
  world/
    core/       shared colours, clock, timetable and site positions
    terrain/    the island, sea, waves, plants and people
    structures/ the five landmarks, the logos and the girl
    engine/     camera, picking, inspecting and the render pipeline
plan/           design notes and the placement audit
```

## Contact

Download the résumé from the site, or find me on GitHub at
[@onepiecechickenmcdo](https://github.com/onepiecechickenmcdo).
