import { describe, it, expect as bexpect } from 'bun:test'
import { expect as hexpect } from '../packages/nitro-ui-harness/src/expect.ts'

function outcome(fn: () => void): 'pass' | 'fail' {
  try { fn(); return 'pass' } catch { return 'fail' }
}

describe('harness toMatch with stateful regex', () => {
  it('/g three times with same pattern', () => {
    const p = /a/g
    const r = [0, 1, 2].map(() => outcome(() => hexpect('a').toMatch(p)))
    console.log('G_RESULTS', JSON.stringify(r), 'lastIndex', p.lastIndex)
    bexpect(r).toEqual(['pass', 'pass', 'pass'])
  })

  it('/y three times with same pattern', () => {
    const p = /a/y
    const r = [0, 1, 2].map(() => outcome(() => hexpect('a').toMatch(p)))
    console.log('Y_RESULTS', JSON.stringify(r), 'lastIndex', p.lastIndex)
    bexpect(r).toEqual(['pass', 'pass', 'pass'])
  })

  it('lastIndex is left alone, including a preset nonzero value', () => {
    const p = /a/g
    hexpect('a').toMatch(p)
    bexpect(p.lastIndex).toBe(0)
    const q = /a/g
    q.lastIndex = 5
    const r = outcome(() => hexpect('a').toMatch(q))
    console.log('PRESET', r, 'lastIndex', q.lastIndex)
    bexpect(r).toBe('pass')
    bexpect(q.lastIndex).toBe(5)
  })

  it('.not.toMatch with /g is consistent', () => {
    const p = /b/g
    const r = [0, 1].map(() => outcome(() => hexpect('a').not.toMatch(p)))
    const p2 = /a/g
    const r2 = [0, 1, 2].map(() => outcome(() => hexpect('a').not.toMatch(p2)))
    console.log('NOT_RESULTS', JSON.stringify(r), JSON.stringify(r2))
    bexpect(r).toEqual(['pass', 'pass'])
    bexpect(r2).toEqual(['fail', 'fail', 'fail'])
  })

  it('failure message still shows original pattern with flags', () => {
    let msg = ''
    try { hexpect('b').toMatch(/a/gi) } catch (e) { msg = (e as Error).message }
    console.log('MSG', JSON.stringify(msg))
    bexpect(msg).toContain('/a/gi')
  })
})
