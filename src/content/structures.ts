import type { StructureId } from '../world/core/types.ts'

export interface StructureInfo {
  order: 1 | 2 | 3 | 4 | 5
  name: string
  object: string
  label: string
  aria: string
}

/** Names live here and nowhere else. */
export const STRUCTURE_INFO: Record<StructureId, StructureInfo> = {
  ferry: { order: 1, name: 'eBangka', object: 'ferry pier', label: 'FERRY PIER', aria: 'eBangka, ferry pier. Open project.' },
  lifeguard: { order: 2, name: 'EMMA', object: 'lifeguard tower', label: 'LIFEGUARD TOWER', aria: 'EMMA, lifeguard tower. Open project.' },
  stall: { order: 3, name: 'AsikaGo', object: 'market stall', label: 'MARKET STALL', aria: 'AsikaGo, market stall. Open project.' },
  weather: { order: 4, name: 'Assay Research', object: 'weather station', label: 'WEATHER STATION', aria: 'Assay Research, weather station. Open project.' },
  firstaid: { order: 5, name: 'Medical-AI project', object: 'first-aid hut', label: 'FIRST-AID HUT', aria: 'Medical-AI project, first-aid hut. In progress. Open project.' },
}

/** Owner addition: the figure on the summit. Not a project: no tag, not in ORDER. Panel copy lives in content/projects.ts. */
export const GIRL_INFO = { index: '06 · THE SUMMIT', name: 'Krystelle Antonette M. Eledia', aria: 'Krystelle Antonette M. Eledia, on the summit. Open profile.' } as const

export const ORDER: StructureId[] = ['ferry', 'lifeguard', 'stall', 'weather', 'firstaid']

export const SCENE_ARIA =
  'A 3D beach island. Five buildings stand for five projects: a ferry pier, a lifeguard tower, a market stall, a weather station and a first-aid hut under construction.'

export const SHELL_GROUP_ARIA = 'Seashells, 14 tools'
