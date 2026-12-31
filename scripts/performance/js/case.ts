/** One measured operation of an area. */
export interface JsPerformanceCase<Module> {
  /** Shown in the report. Unique within its area. */
  name: string
  /** Include only in the full matrix of sizes and controls. */
  extended?: boolean
  /** Calls of the operation per run. Fixed, so both revisions do the same work. */
  calls: number
  /** Builds the input and returns the operation. Only the calls of the operation should cost time. */
  prepare: (module: Module) => () => void
}

/** The cases for one piece of framework code. */
export interface JsPerformanceArea<Module> {
  /**
   * The framework module under test, relative to the repository root. The runner
   * imports it from the base checkout for one binary and from the head for the other.
   */
  module: string
  cases: JsPerformanceCase<Module>[]
}

/** Runs one case to completion inside a compiled binary and returns its number of calls. */
export function runCase<Module>(area: JsPerformanceArea<Module>, name: string, module: Module): number {
  const selected = area.cases.find((candidate) => candidate.name === name)
  if (selected === undefined) {
    throw new Error(`Unknown JS performance case: ${name}`)
  }
  const operation = selected.prepare(module)
  for (let call = 0; call < selected.calls; call++) {
    operation()
  }
  return selected.calls
}
