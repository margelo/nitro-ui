import type { HybridObject as HybridObjectSpec } from './HybridObject'
import { NitroModules } from './NitroModules'

export type HybridObject = HybridObjectSpec

/** The abstract native base class shared by all HybridObjects in this runtime. */
export const HybridObject: typeof HybridObjectSpec =
  NitroModules.getHybridClass<typeof HybridObjectSpec>('HybridObject')
