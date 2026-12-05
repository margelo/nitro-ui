// Loads a built web app in headless Chrome and checks that a screen rendered, which needs the host, the layout engine, and the app bundle to work together.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [directoryArgument, expected] = process.argv.slice(2)
if (directoryArgument === undefined || expected === undefined) throw new Error('Usage: bun .github/scripts/web-smoke.ts <web build directory> <text the first screen shows>')
const directory = resolve(directoryArgument)

const server = Bun.serve({
  port: 0,
  async fetch(request) {
    let path = decodeURIComponent(new URL(request.url).pathname)
    if (path === '/') path = '/index.html'
    const file = Bun.file(join(directory, path))
    if (await file.exists()) return new Response(file)
    return new Response('Not found', { status: 404 })
  },
})

const chrome = process.env.CHROME_PATH ?? 'google-chrome'
const profile = await mkdtemp(join(tmpdir(), 'nitro-web-smoke-'))
try {
  const child = Bun.spawn([
    chrome, '--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`,
    '--enable-logging=stderr', '--v=0', '--virtual-time-budget=20000', '--dump-dom', server.url.href,
  ], { stdout: 'pipe', stderr: 'pipe' })
  const [dom, log] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()])
  const exitCode = await child.exited
  for (const line of log.split('\n')) {
    if (line.includes(':CONSOLE')) console.log(line)
  }
  if (exitCode !== 0) throw new Error(`Chrome exited with code ${exitCode}.\n${log}`)
  if (dom.includes(`>${expected}<`) === false) throw new Error(`The page never showed "${expected}". Rendered page:\n${dom}`)
  console.log(`The web build rendered "${expected}".`)
} finally {
  await server.stop(true)
  await rm(profile, { recursive: true, force: true })
}
