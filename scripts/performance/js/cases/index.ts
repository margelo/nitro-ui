import type { JsPerformanceArea } from '../case'
import blob from './blob'
import formData from './formData'
import list from './list'
import response from './response'

/**
 * Every area the suite runs. To add one, create `cases/<name>.ts` with a default
 * export and register it here under the same name.
 */
export const areas: Record<string, JsPerformanceArea<never>> = {
  blob: blob,
  formData: formData,
  list: list,
  response: response,
}
