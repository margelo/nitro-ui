import { describe, expect, it } from 'nitro-ui-harness'
import { Linking } from 'nitro-links'
import { rejectionOf } from './testServer'

/** Calls `start` and returns what it threw synchronously, which a `.catch()` handler on its promise would miss. */
function call<T>(start: () => Promise<T>): Promise<T> | Error {
  try {
    return start()
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

describe('Linking - invalid URLs', () => {
  it('canOpenURL rejects an empty URL', async () => {
    const result = call(() => Linking.canOpenURL(''))
    expect(result).toBeInstanceOf(Promise)
    if (result instanceof Promise) expect(await rejectionOf(result)).toBeInstanceOf(Error)
  })

  it('openURL rejects an empty URL', async () => {
    const result = call(() => Linking.openURL(''))
    expect(result).toBeInstanceOf(Promise)
    if (result instanceof Promise) expect(await rejectionOf(result)).toBeInstanceOf(Error)
  })

  it('openURL rejects a file URL no app can be given', async () => {
    const result = call(() => Linking.openURL('file:///nitro-ui-missing.txt'))
    expect(result).toBeInstanceOf(Promise)
    if (result instanceof Promise) expect(await rejectionOf(result)).toBeInstanceOf(Error)
  })
})
