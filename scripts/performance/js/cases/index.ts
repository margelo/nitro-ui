import { readdir } from 'node:fs/promises'
import type { JsPerformanceArea } from '../case'

/** One area per file. Only the selected area is compiled into each Hermes binary. */
export async function loadAreas(): Promise<Record<string, JsPerformanceArea<never>>> {
  const areas: Record<string, JsPerformanceArea<never>> = {}
  for (const file of (await readdir(import.meta.dir)).sort()) {
    if (file === 'index.ts' || !file.endsWith('.ts')) continue
    const area: { default: JsPerformanceArea<never> } = await import('./' + file)
    areas[file.slice(0, -3)] = area.default
  }
  return areas
}
