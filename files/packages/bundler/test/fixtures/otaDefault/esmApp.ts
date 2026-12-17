import greet, { named } from 'nitro-ui-core/esm'
export function run() {
  return { type: typeof greet, value: typeof greet === 'function' ? greet('x') : null, named: named }
}
