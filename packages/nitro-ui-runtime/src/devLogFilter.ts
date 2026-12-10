// Which console warnings and errors the development error pill leaves out. The native log still gets them.

const ignoredPatterns: (string | RegExp)[] = []
let ignoresAll = false
const ignoreAllListeners = new Set<(ignoreAll: boolean) => void>()

/**
 * Leaves console warnings and errors that match a pattern out of the development error pill and its sheet.
 * A string matches a message that contains it, and a RegExp one it finds a match in. Each call adds to the patterns.
 * The messages still go to the native log. Release builds have no pill.
 */
export function ignoreLogs(patterns: readonly (string | RegExp)[]): void {
  ignoredPatterns.push(...patterns)
}

/**
 * Leaves all console warnings and errors out of the development error pill and closes it.
 * Pass `false` to show new ones again. Build errors still show.
 */
export function ignoreAllLogs(ignore = true): void {
  if (ignoresAll === ignore) return
  ignoresAll = ignore
  for (const listener of ignoreAllListeners) listener(ignore)
}

/** Whether the development error pill leaves out a formatted console message. */
export function isLogIgnored(message: string): boolean {
  if (ignoresAll) return true
  for (const pattern of ignoredPatterns) {
    // `search` ignores `lastIndex`, so a global RegExp matches the same way every time.
    if (typeof pattern === 'string' ? message.includes(pattern) : message.search(pattern) !== -1) return true
  }
  return false
}

/** Calls the listener when {@linkcode ignoreAllLogs} changes. Returns a function that removes it. */
export function addIgnoreAllLogsListener(listener: (ignoreAll: boolean) => void): () => void {
  ignoreAllListeners.add(listener)
  return () => {
    ignoreAllListeners.delete(listener)
  }
}
