import { formatConsoleArguments } from './formatConsoleArguments'

type ConsoleLevel = 'warn' | 'error'
type Listener = (level: ConsoleLevel, message: string, stack: string) => void

const listeners = new Set<Listener>()
let installed = false

/** The error's stack with its message first. Safari and Firefox leave the message out of `stack`. */
export function describeError(error: Error): string {
  let header: string
  try {
    header = String(error)
  } catch {
    header = 'Error'
  }
  const stack = typeof error.stack === 'string' ? error.stack : ''
  if (stack === '') return header
  return stack.startsWith(header) ? stack : `${header}\n${stack}`
}

/** Formats like native, keeping each error's message, and starts a value after an error on a new line so the error's last frame stays a frame. */
function format(data: unknown[]): string {
  return formatConsoleArguments(data.map((value, index) => {
    if (value instanceof Error === false) return value
    const description = describeError(value)
    if (index === data.length - 1) return description
    // A string in first place is a format string, so the error's own `%` signs must stay literal.
    return `${index === 0 ? description.replaceAll('%', '%%') : description}\n`
  }))
}

/** Drops V8's `Error` header line and the given number of frames from the top of a stack. */
export function stackAfter(stack: string, frames: number): string {
  const lines = stack.split('\n').filter((line) => line.trim() !== '')
  const body = lines[0]?.trim() === 'Error' ? lines.slice(1) : lines
  return body.slice(frames).join('\n')
}

function install(): void {
  if (installed) return
  installed = true
  for (const level of ['warn', 'error'] as const) {
    const original = console[level]
    console[level] = (...data: unknown[]) => {
      original.apply(console, data)
      if (listeners.size === 0) return
      const message = format(data)
      const stack = stackAfter(new Error().stack ?? '', 1)
      for (const listener of listeners) listener(level, message, stack)
    }
  }
}

/** Internal entry for react-nitro's dev client: observes console warnings and errors. */
export function addConsoleWarningAndErrorListener(listener: Listener): () => void {
  install()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
