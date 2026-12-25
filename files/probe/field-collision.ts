import { expect } from '../packages/nitro-ui-harness/src/expect'

let failures = 0
let controls = 0
function assert(label: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${detail}`)
  if (!ok) failures++
}
function attempt(fn: () => unknown): string | undefined {
  try { fn(); return undefined } catch (error) {
    return error instanceof Error ? `${error.constructor.name}: ${error.message.split('\n')[0]}` : String(error)
  }
}

const extend: unknown = Reflect.get(expect, 'extend')
if (typeof extend !== 'function') {
  console.log('BASELINE expect.extend is not available at this revision; collision assertions not applicable')
  process.exit(3)
}
const callExtend = (matchers: Record<string, unknown>) => Reflect.apply(extend, expect, [matchers])
const callMatcher = (name: string) => {
  const assertion = expect(1)
  const method: unknown = Reflect.get(assertion, name)
  if (typeof method !== 'function') throw new TypeError(`expect(1).${name} is ${typeof method}, not a function`)
  return Reflect.apply(method, assertion, [])
}

const ran: string[] = []
const make = (name: string) => function (received: unknown) {
  ran.push(name)
  return { pass: received === 1, message: () => `${name} failed` }
}

// Controls
const ctlReg = attempt(() => callExtend({ toBeOneProbe: make('toBeOneProbe') }))
const ctlCall = attempt(() => callMatcher('toBeOneProbe'))
assert('control: ordinary matcher registers and runs', ctlReg === undefined && ctlCall === undefined && ran.includes('toBeOneProbe'), `register=${ctlReg ?? 'ok'} call=${ctlCall ?? 'ok'}`)
if (ctlReg === undefined && ctlCall === undefined) controls++
const builtin = attempt(() => callExtend({ toBe: make('toBe') }))
assert('control: built-in toBe rejected', builtin !== undefined && builtin.includes('cannot replace the built-in'), builtin ?? 'no error')
if (builtin !== undefined) controls++

// Expected behavior: a name that extend accepts must be callable; otherwise extend must reject it.
for (const name of ['isNot', 'received', 'runner']) {
  const reg = attempt(() => callExtend({ [name]: make(name) }))
  if (reg !== undefined) {
    assert(`${name}: rejected at registration`, true, reg)
    continue
  }
  const call = attempt(() => callMatcher(name))
  assert(`${name}: accepted by expect.extend, so the matcher must run`, call === undefined && ran.includes(name), `register=ok call=${call ?? 'ok'} matcherRan=${ran.includes(name)}`)
}
console.log(`RESULT controls=${controls}/2 failures=${failures}`)
process.exit(failures === 0 ? 0 : 1)
