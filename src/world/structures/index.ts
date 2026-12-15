import type { StructureModule } from '../core/types.ts'
import { ferryPier } from './ferryPier.ts'
import { lifeguardTower } from './lifeguardTower.ts'
import { marketStall } from './marketStall.ts'
import { weatherStation } from './weatherStation.ts'
import { firstAidHut } from './firstAidHut.ts'

export const STRUCTURES: StructureModule[] = [ferryPier, lifeguardTower, marketStall, weatherStation, firstAidHut]
export { buildShells } from './shells.ts'
export { buildFurniture } from './furniture.ts'
export { buildGirl } from './girl.ts'
