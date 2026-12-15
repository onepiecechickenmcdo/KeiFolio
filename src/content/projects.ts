import type { StructureId } from '../world/core/types.ts'

/** A screenshot in public/projects/<structure id>/ */
export interface Shot {
  src: string
  alt: string
}

export interface ProjectCopy {
  index: string
  kicker: string
  title: string
  hook?: string
  facts?: string[]
  role?: string
  /** how many people built it, e.g. 'Team of 5' */
  team?: string
  type?: string
  stack?: string
  status?: 'in progress'
  /** 1 to 3 screenshots, shown at the top of the panel */
  shots?: readonly Shot[]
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
    role: 'API to map',
    team: 'Team of 4',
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
    team: 'Team of 6',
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
    team: 'Team of 5',
    shots: [
      { src: '/projects/stall/1-home.jpg', alt: 'AsikaGo home page: Register your business. Skip the runaround.' },
      { src: '/projects/stall/2-sign-in.jpg', alt: 'AsikaGo sign-in page with the five steps from Point A to a registered business.' },
      { src: '/projects/stall/3-describe.jpg', alt: 'AsikaGo form where an owner describes their business in English, Tagalog or Taglish, typed or spoken.' },
    ],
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
    role: 'Agents and tests',
    team: 'Team of 3',
    type: 'Hackathon',
    stack: 'Python · Tavily · Bifrost',
    shots: [
      { src: '/projects/weather/1-home.jpg', alt: 'Assay home page: Know what your research agent does when the web lies, beside a run receipt.' },
      { src: '/projects/weather/2-briefing.jpg', alt: 'Assay Briefing Agent: a brief split into verified, uncertain and not found, with its run receipt open.' },
      { src: '/projects/weather/3-results.jpg', alt: 'Assay benchmark results comparing two agents on accuracy, cost, trap resistance and honesty.' },
    ],
  },
  firstaid: { index: '05 / 05', kicker: 'FIRST-AID HUT', title: 'Medical-AI project', status: 'in progress' },
}
