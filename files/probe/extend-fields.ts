import { expect, Assertion } from '../packages/nitro-ui-harness/src/expect'

let failures = 0
function check(label: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}: ${detail}`)
  if (!ok) failures++
}
function run(fn: () => unknown): { ok: true } | { ok: false; error: unknown } {
  try { fn(); return { ok: true } } catch (error) { return { ok: false, error: error } }
}
function describeError(r: { ok: true } | { ok: false; error: unknown }) {
  if (r.ok) return 'no error'
  const e = r.error
  return e instanceof Error ? `${e.constructor.name}: ${e.message.split('\n')[0]}` : String(e)
}

const ext: any = expect
const hasExtend = typeof ext.extend === 'function'
check('expect.extend exists', hasExtend, String(typeof ext.extend))
if (hasExtend) {
  const calls: string[] = []
  const make = (name: string) => function (this: unknown, received: unknown) { calls.push(name); return { pass: received === 1, message: () => `${name} failed` } }
  // Control: an ordinary name registers and runs the matcher.
  const ctlExtend = run(() => ext.extend({ toBeOneProbe: make('toBeOneProbe') }))
  check('control extend accepted', ctlExtend.ok, describeError(ctlExtend))
  const ctlCall = run(() => (expect(1) as any).toBeOneProbe())
  check('control matcher runs', ctlCall.ok && calls.includes('toBeOneProbe'), describeError(ctlCall))
  // Control: a built-in name is rejected with the documented error.
  const builtin = run(() => ext.extend({ toBe: make('toBe') }))
  check('built-in toBe rejected', !builtin.ok && describeError(builtin).includes('cannot replace the built-in'), describeError(builtin))
  for (const name of ['isNot', 'received', 'runner']) {
    const reg = run(() => ext.extend({ [name]: make(name) }))
    console.log(`OBSERVE extend(${name}): ${describeError(reg)}; on prototype: ${Object.prototype.hasOwnProperty.call(Assertion.prototype, name)}`)
    const call = run(() => (expect(1) as any)[name]())
    console.log(`OBSERVE expect(1).${name}(): ${describeError(call)}; matcher ran: ${calls.includes(name)}`)
    check(`defect ${name}: extend accepted silently but matcher unusable`, reg.ok && !call.ok && !calls.includes(name) && describeError(call).startsWith('TypeError'), `extend=${describeError(reg)} call=${describeError(call)}`)
  }
}
console.log(`RESULT failures=${failures}`)
process.exit(failures === 0 ? 0 : 1)
