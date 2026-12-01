import type { Performance as PerformanceSpec } from '../specs/Performance.nitro'
import { WebHybridObject } from './HybridObject'

export class Performance extends WebHybridObject implements PerformanceSpec {
  get timeOrigin(): number {
    return performance.timeOrigin
  }

  now(): number {
    return performance.now()
  }
}
