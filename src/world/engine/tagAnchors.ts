import type { StructureId } from '../core/types.ts'
import type { V3 } from './frame.ts'

/** Local (structure-root) tag anchors where the computed top lands on a crane or a moving part: the booth roof, the hut roof. */
export const TAG_ANCHOR: Partial<Record<StructureId, V3>> = {
  ferry: [-3.3, 3.14, 1.9],
  firstaid: [-1.3, 3.7, 0.7],
}
