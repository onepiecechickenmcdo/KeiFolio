import type { StructureId } from '../world/core/types.ts'

export interface ProjectCopy {
  index: string
  kicker: string
  title: string
  hook?: string
  facts?: string[]
  role?: string
  type?: string
  stack?: string
  status?: 'in progress'
}

/** Panel copy only (names live in structures.ts). */
export const PROJECTS: Record<StructureId, ProjectCopy> = {
  ferry: {
    index: '01 / 05',
    kicker: 'FERRY PIER',
    title: 'eBangka',
    hook: 'When the next Pasig River ferry leaves, and which station is nearest.',
    facts: [
      'Covers all 13 stations of the Pasig River Ferry from static MMDA-style schedules. No GPS needed.',
      'Finds the next departure and the wait with a binary search over pre-sorted departure minutes (Transform & Conquer, then Decrease & Conquer).',
      'Picks your nearest station from your location with the Haversine distance.',
      'Live countdown, a "time machine" for any hour of the day, and favourite stations.',
    ],
    role: 'Built solo, API to map',
    type: 'Own project',
    stack: 'Node.js · Express · Leaflet · OpenStreetMap · vanilla JS',
  },
  lifeguard: {
    index: '02 / 05',
    kicker: 'LIFEGUARD TOWER',
    title: 'EMMA',
    hook: 'An emergency monitoring app that helps teams track and manage incidents.',
    facts: ["Built the app's map feature in Flutter.", "Built the navigation UI that moves people between the app's screens."],
    role: 'Map and navigation',
    type: 'Academic',
    stack: 'Flutter · Dart',
  },
  stall: {
    index: '03 / 05',
    kicker: 'MARKET STALL',
    title: 'AsikaGo',
    hook: 'Turns a Pasig micro-business into a step-by-step registration roadmap.',
    facts: [
      'A C# rules engine builds the roadmap from business type, category and city.',
      'Exclusion precedence decides which rules win when they overlap.',
      'Deterministic ordering: the same business always gets the same steps and requirements, in the same order.',
      'xUnit tests cover 12 registration scenarios, plus rule exclusions, location filters and ordering.',
    ],
    role: 'Rules engine and tests',
    type: 'Academic',
    stack: 'C# · xUnit',
  },
  weather: {
    index: '04 / 05',
    kicker: 'WEATHER STATION',
    title: 'Assay Research',
    hook: 'Compares AI research agents with tests that run the same way every time.',
    facts: [
      'Placed 20th of 233 teams in the Bifrost track of the Global AI Hackathon.',
      'Built three Python research-agent variants on Tavily search and Bifrost-routed model calls.',
      'Proposed and built a cheaper-model-first strategy: a larger model steps in only when draft checks fail.',
      'Runs extra searches and keeps unresolved claims apart.',
      'Tests cover agent behaviour, model escalation, unsupported claims, rate limits, timeouts and HTTP failures.',
    ],
    role: 'Agents and tests, team of 3',
    type: 'Hackathon',
    stack: 'Python · Tavily · Bifrost',
  },
  firstaid: { index: '05 / 05', kicker: 'FIRST-AID HUT', title: 'Medical-AI project', status: 'in progress' },
}

/** The summit figure's panel (name and index label live in structures.ts GIRL_INFO). */
export const SUMMIT = {
  tagline: 'I build AI that shows its work: checked claims, honest sources, tests that fail loudly.',
  about: 'Aspiring AI/ML engineer. Computer Science at the Polytechnic University of the Philippines, currently working on a medical-AI project.',
} as const
