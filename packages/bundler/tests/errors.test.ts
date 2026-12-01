import { expect, mock, test } from 'bun:test'

type Listener = (level: 'warn' | 'error', message: string, stack: string) => void
let listener: Listener = () => {}
const shown: { message: string; title: string }[] = []

mock.module('react-nitro-runtime/internal', () => ({
  addConsoleWarningAndErrorListener: (next: Listener) => {
    listener = next
    return () => {}
  },
}))
mock.module('react-nitro-dev', () => ({
  DevErrors: {
    configure: () => {},
    hide: () => {},
    show: (message: string, title: string) => shown.push({ message: message, title: title }),
  },
}))
// The client is type-checked with its own runtime globals, so this Node program loads it without its types.
const clientErrors = '../src/client/errors'
const { installErrors }: { installErrors: (serverURL: string) => () => void } = await import(clientErrors)
installErrors('http://localhost:8081')

function report(message: string): string | undefined {
  listener('error', message, '    at logger (http://localhost:8081/app.js:9:9)')
  return shown.at(-1)?.message
}

test('adds the console call site only to messages without their own stack', () => {
  expect(report('Something failed')).toBe('Something failed\n    at logger (http://localhost:8081/app.js:9:9)')
  expect(report('Error: boom\n    at Counter (nitro:///a.js:1:2)')).toBe('Error: boom\n    at Counter (nitro:///a.js:1:2)')
})

test('recognizes Safari and Firefox stacks, including named and evaluated frames', () => {
  for (const stack of [
    'TypeError: x\nCounter@http://localhost:8081/app.js:1:2',
    'TypeError: x\nglobal code@http://localhost:8081/app.js:1:2',
    'TypeError: x\nf@http://localhost:8081/client.js line 79 > eval:3:5',
    'TypeError: x\n@http://localhost:8081/app.js:1:2',
  ]) {
    expect(report(stack)).toBe(stack)
  }
})
