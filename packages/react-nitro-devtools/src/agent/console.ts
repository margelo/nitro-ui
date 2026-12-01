import { rpcParams, type ConsoleLevel, type RPCResult } from '../protocol'
import { serialize } from './serialize'
import { registerRPC, send } from './transport'

let sequence = 0
let emitting = false

// Drops "Error", callerStack, emit and the console wrapper.
function callerStack() {
  return new Error().stack?.split('\n').slice(4).join('\n')
}

function emit(level: ConsoleLevel, args: unknown[]) {
  // Serializing can run getters that log; those must not recurse.
  if (emitting) return
  emitting = true
  try {
    sequence += 1
    send({
      type: 'console',
      data: {
        id: sequence,
        level: level,
        ts: Date.now(),
        args: args.map((arg) => serialize(arg)),
        stack: level === 'warn' || level === 'error' ? callerStack() : undefined,
      },
    })
  } catch {
  } finally {
    emitting = false
  }
}

function wrap(level: ConsoleLevel) {
  const original = console[level]
  // The agent is part of the dev client bundle, which the dev server does not source-map, so
  // the error overlay skips this frame and still points at the caller.
  console[level] = (...args: unknown[]) => {
    emit(level, args)
    original(...args)
  }
}

interface Evaluation {
  result: unknown
  topLevelAwait: boolean
}

// Indirect eval runs in global scope, like the browser console. Code with top-level `await` does
// not parse as a script, so it runs again in an async function, first as an expression and then
// as statements. Nothing runs when parsing fails, so retrying is safe.
function evaluate(code: string): Evaluation {
  const run = globalThis.eval
  try {
    return { result: run(code), topLevelAwait: false }
  } catch (error) {
    if (!(error instanceof SyntaxError) || !/\bawait\b/.test(code)) throw error
  }
  try {
    return { result: run(`(async () => (${code}\n))()`), topLevelAwait: true }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  return { result: run(`(async () => {${code}\n})()`), topLevelAwait: true }
}

export function installConsole() {
  for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) wrap(level)
  const assert = console.assert
  console.assert = (condition?: unknown, ...args: unknown[]) => {
    if (!condition) emit('error', ['Assertion failed:', ...args])
    assert(condition, ...args)
  }

  registerRPC('console.eval', async (params): Promise<RPCResult<'console.eval'>> => {
    const { code } = rpcParams['console.eval'].parse(params)
    let evaluation: Evaluation
    try {
      evaluation = evaluate(code)
    } catch (error) {
      return { error: serialize(error), promise: false }
    }
    const { result, topLevelAwait } = evaluation
    const promise = !topLevelAwait && result instanceof Promise
    try {
      const value: unknown = result instanceof Promise ? await result : result
      Reflect.set(globalThis, '$_', value)
      return { value: serialize(value, { depth: 6, maxKeys: 200 }), promise: promise }
    } catch (error) {
      return { error: serialize(error), promise: promise }
    }
  })
}
