import { afterEach, describe, expect, fn, it } from 'nitro-ui-harness'
import { ignoreAllLogs as rendererIgnoreAllLogs, ignoreLogs as rendererIgnoreLogs } from 'nitro-ui-renderer'
import { ignoreAllLogs, ignoreLogs } from 'nitro-ui-runtime'
import { addConsoleWarningAndErrorListener, addIgnoreAllLogsListener, isLogIgnored } from 'nitro-ui-runtime/internal'

// ignoreLogs() and ignoreAllLogs() decide which console warnings and errors the development error pill leaves out.
// The pill asks isLogIgnored() about each formatted console message. The harness has no dev client, so these tests
// check that decision directly. Patterns can't be removed, so each test matches its own unique messages.

let uniqueId = 0
/** A message no other test matches. */
function unique(text: string): string {
  uniqueId++
  return `${text} #${uniqueId}`
}

afterEach(() => {
  ignoreAllLogs(false)
})

describe('ignoreLogs', () => {
  it('ignores a message that contains a string pattern', () => {
    const pattern = unique('Deprecated prop')
    ignoreLogs([pattern])
    expect(isLogIgnored(`Warning: ${pattern} used in Row`)).toBe(true)
  })

  it('matches strings case-sensitively', () => {
    const pattern = unique('Case Sensitive')
    ignoreLogs([pattern])
    expect(isLogIgnored(pattern.toLowerCase())).toBe(false)
  })

  it('keeps showing messages that match no pattern', () => {
    ignoreLogs([unique('something else')])
    expect(isLogIgnored(unique('An unrelated warning'))).toBe(false)
  })

  it('ignores a message a RegExp pattern finds a match in', () => {
    const id = unique('regexp')
    ignoreLogs([new RegExp(`^Slow render .+ ${id.replace('#', '\\#')}$`)])
    expect(isLogIgnored(`Slow render of List ${id}`)).toBe(true)
    expect(isLogIgnored(`Fast render of List ${id}`)).toBe(false)
  })

  it('matches a global RegExp every time, whatever its lastIndex', () => {
    const id = unique('global')
    const pattern = new RegExp(id, 'g')
    ignoreLogs([pattern])
    for (let attempt = 0; attempt < 3; attempt++) expect(isLogIgnored(`warning ${id}`)).toBe(true)
    pattern.lastIndex = 100
    expect(isLogIgnored(`warning ${id}`)).toBe(true)
  })

  it('adds to the patterns of earlier calls', () => {
    const first = unique('first')
    const second = unique('second')
    ignoreLogs([first])
    ignoreLogs([second])
    expect(isLogIgnored(first)).toBe(true)
    expect(isLogIgnored(second)).toBe(true)
  })

  it('takes several patterns in one call, and none', () => {
    const string = unique('string')
    const regexp = unique('regexp')
    ignoreLogs([])
    ignoreLogs([string, new RegExp(regexp)])
    expect(isLogIgnored(string)).toBe(true)
    expect(isLogIgnored(regexp)).toBe(true)
  })

  it('matches the message as console formats its arguments', () => {
    const id = unique('formatted')
    ignoreLogs([`Value 42 ${id}`])
    const messages: string[] = []
    const removeListener = addConsoleWarningAndErrorListener((_level, message) => {
      messages.push(message)
    })
    try {
      console.warn('Value', 42, id)
    } finally {
      removeListener()
    }
    expect(messages.length).toBe(1)
    expect(isLogIgnored(messages[0] ?? '')).toBe(true)
  })

  it('leaves console output alone', () => {
    const id = unique('still logged')
    ignoreLogs([id])
    const onMessage = fn((_level: string, _message: string) => {})
    const removeListener = addConsoleWarningAndErrorListener((level, message) => onMessage(level, message))
    try {
      console.error(id)
    } finally {
      removeListener()
    }
    expect(onMessage).toHaveBeenCalledWith('error', id)
  })
})

describe('ignoreAllLogs', () => {
  it('ignores every message', () => {
    ignoreAllLogs()
    expect(isLogIgnored(unique('anything'))).toBe(true)
  })

  it('shows messages again after ignoreAllLogs(false), keeping the patterns', () => {
    const pattern = unique('kept')
    ignoreLogs([pattern])
    ignoreAllLogs(true)
    ignoreAllLogs(false)
    expect(isLogIgnored(unique('shown again'))).toBe(false)
    expect(isLogIgnored(pattern)).toBe(true)
  })

  it('tells listeners when it changes, and only then', () => {
    const listener = fn((_ignoreAll: boolean) => {})
    const removeListener = addIgnoreAllLogsListener(listener)
    try {
      ignoreAllLogs()
      ignoreAllLogs(true)
      ignoreAllLogs(false)
      ignoreAllLogs(false)
    } finally {
      removeListener()
    }
    expect(listener.mock.calls).toEqual([[true], [false]])
  })

  it('stops telling a listener once it is removed', () => {
    const listener = fn((_ignoreAll: boolean) => {})
    const removeListener = addIgnoreAllLogsListener(listener)
    removeListener()
    ignoreAllLogs()
    expect(listener).not.toHaveBeenCalled()
  })
})

describe('exports', () => {
  it('nitro-ui-renderer exports the runtime functions themselves', () => {
    expect(rendererIgnoreLogs).toBe(ignoreLogs)
    expect(rendererIgnoreAllLogs).toBe(ignoreAllLogs)
  })
})
