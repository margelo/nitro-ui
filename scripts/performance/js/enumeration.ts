type Props = Record<string, number>
type Test = [string, () => number, number]

function sumIn(props: Props): number {
  let total = 0
  for (const key in props) {
    const value = props[key]
    if (value === undefined) throw new Error(key)
    total += value
  }
  return total
}

function sumKeys(props: Props): number {
  let total = 0
  const keys = Object.keys(props)
  for (const key of keys) {
    const value = props[key]
    if (value === undefined) throw new Error(key)
    total += value
  }
  return total
}

function repeated(run: () => number, count: number): number {
  let sum = 0
  for (let i = 0; i < count; ++i) sum += run()
  return sum
}

// Only compare loops on these fixed inputs. Inherited keys, holes and
// mutations during iteration would give the loops different semantics.
function measureEnumeration(reverse: boolean) {
  const values = [1, 2, 3, 4, 5, 6]
  const stable: Props = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 }
  const empty: Props = {}
  const single: Props = { a: 1 }

  function arrayIn(): number {
    let sum = 0
    for (const key in values) {
      const value = values[key]
      if (value === undefined) throw new Error(key)
      sum += value
    }
    return sum
  }

  function arrayOf(): number {
    let sum = 0
    for (const value of values) sum += value
    return sum
  }

  function arrayIndex(): number {
    let sum = 0
    for (let i = 0; i < values.length; ++i) {
      const value = values[i]
      if (value === undefined) throw new Error('missing array index')
      sum += value
    }
    return sum
  }

  const tests: Test[] = [
    ['arrayIn', arrayIn, 21],
    ['arrayOf', arrayOf, 21],
    ['arrayIndex', arrayIndex, 21],
    ['stableIn', () => sumIn(stable), 21],
    ['stableKeys', () => sumKeys(stable), 21],
    ['emptyIn', () => sumIn(empty), 0],
    ['emptyKeys', () => sumKeys(empty), 0],
    ['singleIn', () => sumIn(single), 1],
    ['singleKeys', () => sumKeys(single), 1],
  ]
  // The standalone Hermes CLI exposes a millisecond clock.
  const iterations = 1_000_000
  if (reverse) tests.reverse()
  for (const [name, run, expected] of tests) {
    const warm = repeated(run, 2_000)
    if (warm !== expected * 2_000) throw new Error(name)
    const start = Date.now()
    const result = repeated(run, iterations)
    const duration = Date.now() - start
    if (result !== expected * iterations) throw new Error(name)
    console.log(name, duration)
  }
}

measureEnumeration(false)
measureEnumeration(true)
