import { mkdirSync, rmSync, watch } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { hotChangesPath } from '../protocol'
import { signBundle } from './sign'

/** Tells the remote's build the version that the dev server serves, so that hosts can watch for a newer one. */
export const hotVersionVariable = 'NITRO_UI_MF_HOT_VERSION'

// A host's poll waits this long for a change before the server answers with the current version.
const pollTimeout = 25_000

// Changes within this time of each other start one rebuild.
const changeDelay = 100

const platforms = ['ios', 'android'] as const
type Platform = (typeof platforms)[number]

export interface DevServerOptions {
  /** The remote's project directory, which holds its app.json. */
  root: string
  port: number
  /** Builds Hermes bytecode for Release hosts instead of JavaScript. */
  release: boolean
  /** Signs each build for hosts with `signing`. */
  privateKey: string | undefined
}

// Top-level directories whose changes don't change the remote: build output and the native projects.
const ignoredRootDirectories = ['dist', 'build', 'ios', 'android']

/** Whether a changed file leaves the remote as it is, such as a dependency, build output or a hidden file. */
function isIgnored(file: string): boolean {
  const segments = file.split(sep)
  const [first] = segments
  if (first !== undefined && ignoredRootDirectories.includes(first)) {
    return true
  }

  return segments.some((segment) => segment === 'node_modules' || segment.startsWith('.'))
}

/** Finds the nitro-ui CLI that the remote's project installs. */
function cliPath(root: string): string {
  const manifest = Bun.resolveSync('nitro-ui-cli/package.json', root)
  return join(dirname(manifest), 'src', 'bin.js')
}

function requestPlatform(pathname: string): Platform | undefined {
  for (const platform of platforms) {
    if (pathname.endsWith(`.${platform}.js`)) {
      return platform
    }
  }

  return undefined
}

/**
 * Serves a remote for development hosts, as `<anything>.ios.js` and `<anything>.android.js`.
 * It rebuilds the remote after a file changes and answers hosts that poll for changes, which then reload it.
 */
export function startDevServer(options: DevServerOptions): void {
  const { root, port, release, privateKey } = options
  const cli = cliPath(root)

  // Builds write here and remove their file. A server stopped during a build leaves its file behind.
  const outputDirectory = join(root, '.nitro', 'nitro-ui-mf')
  rmSync(outputDirectory, { recursive: true, force: true })

  // Versions start at the server's start time, so a host still sees changes after the server restarts.
  let version = Date.now()
  let builds = new Map<Platform, Promise<Buffer>>()
  let waiting: (() => void)[] = []
  let changeTimer: ReturnType<typeof setTimeout> | undefined
  const changedFiles = new Set<string>()

  function changed() {
    changeTimer = undefined
    version += 1
    builds = new Map()

    const waiters = waiting
    waiting = []
    for (const resolve of waiters) {
      resolve()
    }

    const files = [...changedFiles].join(', ')
    changedFiles.clear()
    console.log(`${files} changed. Hosts reload version ${version} of the remote.`)
  }

  watch(root, { recursive: true }, (_event, file) => {
    if (file === null || isIgnored(file)) {
      return
    }

    changedFiles.add(file)
    if (changeTimer !== undefined) {
      clearTimeout(changeTimer)
    }

    changeTimer = setTimeout(changed, changeDelay)
  })

  async function build(platform: Platform, buildVersion: number): Promise<Buffer> {
    // Each build writes its own file, so a build that starts after a change doesn't overwrite one that a host still reads.
    const output = join(outputDirectory, `remote.${platform}.${buildVersion}.js`)
    mkdirSync(outputDirectory, { recursive: true })

    const command = [process.execPath, cli, 'bundle', '--root', root, '--platform', platform, '--output', output]
    if (release) {
      command.push('--release')
    }

    const child = Bun.spawn(command, {
      cwd: root,
      env: { ...process.env, [hotVersionVariable]: String(buildVersion) },
      stdout: 'inherit',
      stderr: 'inherit',
    })

    let bundle: Buffer
    try {
      const status = await child.exited
      if (status !== 0) {
        throw new Error(`The remote failed to build for ${platform}. See the dev server's output.`)
      }

      bundle = Buffer.from(await Bun.file(output).arrayBuffer())
    } finally {
      rmSync(output, { force: true })
    }

    if (privateKey === undefined) {
      return bundle
    }

    return signBundle(bundle, privateKey)
  }

  function currentBuild(platform: Platform): Promise<Buffer> {
    const existing = builds.get(platform)
    if (existing !== undefined) {
      return existing
    }

    const started = build(platform, version)
    builds.set(platform, started)

    // A failed build runs again on the next request.
    started.catch(() => {
      if (builds.get(platform) === started) {
        builds.delete(platform)
      }
    })

    return started
  }

  /** Waits for the next change, or until a poll should answer without one. */
  function nextChange(): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        waiting = waiting.filter((waiter) => waiter !== done)
        resolve()
      }

      const timer = setTimeout(done, pollTimeout)
      waiting.push(done)
    })
  }

  async function changes(after: number): Promise<Response> {
    if (version <= after) {
      await nextChange()
    }

    return Response.json({ version: version }, { headers: { 'Cache-Control': 'no-store' } })
  }

  Bun.serve({
    port: port,
    idleTimeout: 0,
    async fetch(request) {
      const url = new URL(request.url)

      if (url.pathname === hotChangesPath) {
        const after = Number(url.searchParams.get('after') ?? '0')
        return changes(after)
      }

      const platform = requestPlatform(url.pathname)
      if (platform === undefined) {
        return new Response('Request <name>.ios.js or <name>.android.js.', { status: 404 })
      }

      try {
        const bundle = await currentBuild(platform)
        return new Response(bundle, { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' } })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return new Response(message, { status: 500 })
      }
    },
  })

  const kind = release ? 'Hermes bytecode' : 'development JavaScript'
  console.log(`Serving the remote as ${kind} at http://localhost:${port}/<name>.ios.js and http://localhost:${port}/<name>.android.js.`)
}
