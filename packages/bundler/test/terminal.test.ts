import { afterAll, expect, test } from 'bun:test'
import { stdin } from 'node:process'
import { startTerminal } from '../src/terminal'

const log = console.log
const original = { isTTY: stdin.isTTY, setRawMode: stdin.setRawMode }

afterAll(() => {
  stdin.removeAllListeners('keypress')
  stdin.pause()
  Object.defineProperty(stdin, 'isTTY', { value: original.isTTY, configurable: true })
  stdin.setRawMode = original.setRawMode
  console.log = log
})

test('w opens the web app, help lists it, and i explains a missing iOS project', async () => {
  const printed: string[] = []
  console.log = (...data: unknown[]) => printed.push(data.join(' '))
  Object.defineProperty(stdin, 'isTTY', { value: true, configurable: true })
  stdin.setRawMode = () => stdin
  let opened = 0
  startTerminal('/app/src/index.tsx', undefined, {
    reload: () => {},
    toggleDevMenu: () => {},
    openWeb: async () => {
      opened++
    },
    close: async () => {},
  })
  expect(printed.join('\n')).toContain('w        Open web')
  stdin.emit('keypress', 'w', { name: 'w', sequence: 'w' })
  await Bun.sleep(0)
  expect(opened).toBe(1)
  stdin.emit('keypress', 'i', { name: 'i', sequence: 'i' })
  await Bun.sleep(0)
  expect(printed.some((line) => line.includes('This app has no iOS project'))).toBe(true)
})
