import 'nitro-ui-runtime'

function probe(fn: () => unknown) {
  try { return { ok: fn() } } catch (error) { return { error: String(error) } }
}

const key = 'NODE' + '_ENV'
;(globalThis as any).__result = {
  typeofEnv: probe(() => typeof process.env),
  inDebug: probe(() => 'DEBUG' in process.env),
  inNodeEnv: probe(() => 'NODE_ENV' in process.env),
  indirect: probe(() => (process.env as any)[key]),
  missing: probe(() => (process.env as any)['DEBUG']),
  destructured: probe(() => { const { NODE_ENV } = process.env as any; return NODE_ENV }),
  spread: probe(() => JSON.stringify({ ...(process.env as any) })),
  keys: probe(() => Object.keys(process.env).join(',')),
  direct: probe(() => process.env.NODE_ENV),
}
