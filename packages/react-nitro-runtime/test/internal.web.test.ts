import { afterAll, describe, expect, test } from 'bun:test'

const original = { warn: console.warn, error: console.error }
console.warn = () => {}
console.error = () => {}
const { addConsoleWarningAndErrorListener, describeError, stackAfter } = await import('../src/internal.web')

afterAll(() => {
  console.warn = original.warn
  console.error = original.error
})

function errorWithStack(message: string, stack: string, type = Error): Error {
  const error = new type(message)
  error.stack = stack
  return error
}

describe('describeError', () => {
  test('keeps V8 stacks, which start with the message', () => {
    const stack = 'Error: Count hit four\n    at Counter (http://localhost:8081/app.js:1:2)'
    expect(describeError(errorWithStack('Count hit four', stack))).toBe(stack)
  })

  test('adds the message to Safari and Firefox stacks, which leave it out', () => {
    const error = errorWithStack('x is undefined', 'Counter@http://localhost:8081/app.js:1:2', TypeError)
    expect(describeError(error)).toBe('TypeError: x is undefined\nCounter@http://localhost:8081/app.js:1:2')
  })

  test('falls back to the message without a stack', () => {
    expect(describeError(errorWithStack('boom', ''))).toBe('Error: boom')
  })

  test('tolerates a stack that is not a string', () => {
    const error = new Error('boom')
    Object.defineProperty(error, 'stack', { value: 42 })
    expect(describeError(error)).toBe('Error: boom')
  })
})

describe('stackAfter', () => {
  test('drops the V8 header line before counting frames', () => {
    expect(stackAfter('Error\n    at wrapper (a.js:1:1)\n    at caller (b.js:2:2)', 1)).toBe('    at caller (b.js:2:2)')
  })

  test('counts frames from the first line in Safari and Firefox, which have no header', () => {
    expect(stackAfter('wrapper@http://localhost/a.js:1:1\ncaller@http://localhost/b.js:2:2\n', 1)).toBe('caller@http://localhost/b.js:2:2')
  })
})

describe('console listeners', () => {
  test('start values after an error on a new line, so its last frame stays a frame', () => {
    const messages: string[] = []
    const remove = addConsoleWarningAndErrorListener((_level, message) => messages.push(message))
    const error = errorWithStack('boom', 'Error: boom\n    at Counter (http://localhost:8081/app.js:1:2)')
    console.error('React Nitro Renderer Error:', error, { componentStack: '\n    in Counter' })
    remove()
    expect(messages).toEqual(['React Nitro Renderer Error: Error: boom\n    at Counter (http://localhost:8081/app.js:1:2)\n {"componentStack":"\\n    in Counter"}'])
  })

  test('substitute format specifiers and name functions like the native console', () => {
    const messages: string[] = []
    const remove = addConsoleWarningAndErrorListener((_level, message) => messages.push(message))
    console.error('Each child in a list should have a unique "key" prop.%s%s See docs.', '\n\nCheck the render method of `App`.', '', function render() {})
    const circular: Record<string, unknown> = {}
    circular.self = circular
    const hostile = new Proxy({}, { ownKeys: () => { throw new Error('no keys') } })
    console.error('values', circular, hostile)
    remove()
    expect(messages).toEqual([
      'Each child in a list should have a unique "key" prop.\n\nCheck the render method of `App`. See docs. [Function: render]',
      'values {"self":"[Circular]"} [Unserializable value]',
    ])
  })

  test('keep the percent signs of an error logged first, which is not a format string', () => {
    const messages: string[] = []
    const remove = addConsoleWarningAndErrorListener((_level, message) => messages.push(message))
    console.error(errorWithStack("LIKE '%foo%' at 100%%", "Error: LIKE '%foo%' at 100%%\n    at query (http://localhost:8081/app.js:1:2)"), { userId: 7 })
    remove()
    expect(messages).toEqual(["Error: LIKE '%foo%' at 100%%\n    at query (http://localhost:8081/app.js:1:2)\n {\"userId\":7}"])
  })

  test('report the frames that called the console method, starting with the caller', () => {
    const stacks: string[] = []
    const remove = addConsoleWarningAndErrorListener((level, _message, stack) => {
      if (level === 'warn') stacks.push(stack)
    })
    function warnFromHere() {
      console.warn('careful')
    }
    warnFromHere()
    remove()
    expect(stacks[0]?.split('\n')[0]).toContain('warnFromHere')
  })
})
