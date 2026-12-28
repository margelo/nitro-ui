import { afterEach, describe, expect, it } from 'nitro-ui-harness'

describe('assertion counts with an afterEach hook', () => {
  afterEach(() => {
    expect(true).toBe(true)
  })

  it('counts the assertions of the test and the hook', () => {
    expect.assertions(2)
    expect(true).toBe(true)
  })

  it('accepts a test whose only assertion is in the hook', () => {
    expect.hasAssertions()
  })
})
