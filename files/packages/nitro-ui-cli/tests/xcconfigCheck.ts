import { readFileSync } from 'node:fs'

const [expectedPath, xcconfigPath, releasePath, debugPath] = process.argv.slice(2)
const expected = JSON.parse(readFileSync(expectedPath, 'utf8')) as { production: Record<string, string>; development: Record<string, string> }
const unsupported = /[$\r\n]|^\s|\s$|\\$/
const skipped = new Set([...Object.entries(expected.production), ...Object.entries(expected.development)].filter(([, v]) => unsupported.test(v)).map(([k]) => k))
const fingerprint = readFileSync(xcconfigPath, 'utf8').split('\n').find((l) => l.startsWith('NITRO_ENV_FINGERPRINT = '))?.slice('NITRO_ENV_FINGERPRINT = '.length)

function parse(path: string) {
  const m = new Map<string, string>()
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const r = /^\s+(NITRO_[A-Z0-9_]+) = ?(.*)$/.exec(line)
    if (r) m.set(r[1], r[2])
  }
  return m
}

let failures = 0
function report(ok: boolean, label: string) {
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}`)
  if (!ok) failures++
}

const keys = [...new Set([...Object.keys(expected.production), ...Object.keys(expected.development)])].sort()
for (const [config, path, env] of [['Release', releasePath, expected.production], ['Debug', debugPath, expected.development]] as const) {
  const actual = parse(path)
  for (const key of keys) {
    const got = actual.get(key)
    if (skipped.has(key)) {
      report(got === undefined, `${config} ${key} left out (got ${JSON.stringify(got)})`)
    } else {
      const want = env[key] ?? ''
      const ok = got === want || (want === '' && got === undefined)
      report(ok, `${config} ${key} want ${JSON.stringify(want)} got ${JSON.stringify(got)}`)
    }
  }
  report(fingerprint !== undefined && actual.get('NITRO_ENV_FINGERPRINT') === fingerprint, `${config} NITRO_ENV_FINGERPRINT want ${fingerprint} got ${JSON.stringify(actual.get('NITRO_ENV_FINGERPRINT'))}`)
  const envFile = actual.get('NITRO_ENV_FILE')
  report(envFile === '' || envFile === undefined, `${config} NITRO_ENV_FILE empty (got ${JSON.stringify(envFile)})`)
}
console.log(`${failures} failure(s)`)
process.exit(failures ? 1 : 0)
