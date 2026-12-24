import { afterAll, afterEach, expect, spyOn, test } from 'bun:test'
import { Component, type ReactNode } from 'react'
import type { ViewController } from '../src/specs/ViewController.nitro'
import { FakeView, Text } from './listHarness'

const { renderRoot } = await import('../src/renderRoot')

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <Text>Failed</Text> : this.props.children
  }
}

function Thrower(): ReactNode {
  throw new Error('Render failed')
}

const errorLog = spyOn(console, 'error').mockImplementation(() => {})
afterEach(() => errorLog.mockClear())
afterAll(() => errorLog.mockRestore())

test('logs the component stack of an error a boundary caught, not the boundary', async () => {
  const controller = { view: new FakeView('root'), addOnSizeChangedListener: () => {} }
  renderRoot(<Boundary><Thrower /></Boundary>, controller as unknown as ViewController)
  // The root renders concurrently; let React finish its work.
  for (let turn = 0; turn < 10 && errorLog.mock.calls.length === 0; turn++) await new Promise(resolve => setTimeout(resolve, 0))

  const caught = errorLog.mock.calls.find(call => call[0] === 'NitroUI Renderer Caught Error:')
  expect(caught).toBeDefined()
  expect(caught?.[1]).toBeInstanceOf(Error)
  // The boundary instance reaches every fiber of the tree, which is too large to log.
  expect(typeof caught?.[2]).toBe('string')
  expect(String(caught?.[2])).toContain('Thrower')
})
