import cjsGreet from 'nitro-ui-core/cjs'
export function run() {
  return { type: typeof cjsGreet, value: typeof cjsGreet === 'function' ? cjsGreet('y') : null }
}
