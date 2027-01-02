import { formatConsoleArguments } from '../packages/nitro-ui-runtime/src/formatConsoleArguments'

const circ: Record<string, unknown> = { a: 1 }
circ.self = circ
const cases: Array<[string, unknown[]]> = [
  ['pr-object', [{ ratio: NaN, max: Infinity, min: -Infinity, missing: undefined, ok: 1 }]],
  ['pr-array', [[1, undefined, NaN, Infinity]]],
  ['sparse', [[1, , 3]]],
  ['rootToJSONUndefined', [{ toJSON: () => undefined }]],
  ['rootToJSONFn', [{ toJSON: () => () => 1 }]],
  ['nestedToJSONUndefined', [{ a: { toJSON: () => undefined } }]],
  ['boxedNaN', [{ n: new Number(NaN) }]],
  ['circular', [circ]],
  ['percentO', ['v=%o', { x: NaN }]],
  ['topLevel', [NaN, undefined, Infinity, 'NaN']],
  ['stringNaN', [{ s: 'NaN', n: NaN }]],
  ['nestedFnSym', [{ f: function foo() {}, s: Symbol('q'), b: 2n }]],
  ['map', [new Map([[1, NaN]])]],
]
for (const [name, args] of cases) {
  const out = formatConsoleArguments(args)
  console.log(`CASE ${name} type=${typeof out} => ${out}`)
}
