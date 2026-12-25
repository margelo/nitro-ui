import { expect, Assertion } from '../packages/nitro-ui-harness/src/expect'

function attempt(label: string, fn: () => unknown) {
  try {
    const r = fn()
    console.log(`${label}: ok ${typeof r}`)
  } catch (e) {
    console.log(`${label}: threw ${e instanceof Error ? e.constructor.name + ': ' + e.message.split('\n').join(' | ') : String(e)}`)
  }
}

const pass = () => ({ pass: true, message: () => 'm' })
for (const name of ['received', 'runner', 'isNot', 'check', 'constructor', 'toString']) {
  attempt(`extend ${name}`, () => (expect as any).extend({ [name]: pass }))
  attempt(`call ${name}`, () => (expect(1) as any)[name]())
}
attempt('extend returns undefined', () => (expect as any).extend({ toBeBad: () => undefined }))
attempt('call toBeBad', () => (expect(1) as any).toBeBad())
attempt('extend async', () => (expect as any).extend({ toBeAsync: async () => ({ pass: true, message: () => '' }) }))
attempt('call toBeAsync', () => (expect(1) as any).toBeAsync())
attempt('partial batch', () => (expect as any).extend({ toBeFirst: pass, toBe: pass }))
console.log('toBeFirst registered after failed batch:', 'toBeFirst' in Assertion.prototype)
