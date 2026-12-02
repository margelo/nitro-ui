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

/** What a request asks for: the bundle or the manifest of a platform. */
interface RemoteRequest {
  platform: Platform
  manifest: boolean
}

// A manifest names its bundle relative to its own URL, as `<platform>/remote.js` next to `<platform>/mf-manifest.json`.
const bundleFileName = 'remote.js'
const manifestFileName = 'mf-manifest.json'

/** Reads `<anything>.<platform>.js`, `/<platform>/remote.js` or `/<platform>/mf-manifest.json`. */
function remoteRequest(pathname: string): RemoteRequest | undefined {
  for (const platform of platforms) {
    if (pathname.endsWith(`.${platform}.js`) || pathname === `/${platform}/${bundleFileName}`) {
      return { platform: platform, manifest: false }
    }

    if (pathname === `/${platform}/${manifestFileName}`) {
      return { platform: platform, manifest: true }
    }
  }

  return undefined
}

/** A build of the remote for one platform. */
interface RemoteBuild {
  bundle: Buffer
  /** The manifest that the build wrote, unless the remote turned manifests off. */
  manifest: string | undefined
}

/**
 * Serves a remote for development hosts, as `/<platform>/mf-manifest.json` next to `/<platform>/remote.js`,
 * and as `<anything>.<platform>.js` for hosts that list the bundle.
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
  let builds = new Map<Platform, Promise<RemoteBuild>>()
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

  async function build(platform: Platform, buildVersion: number): Promise<RemoteBuild> {
    // Each build writes to its own directory, so a build that starts after a change doesn't overwrite one that a host
    // still reads. The remote's manifest goes next to its bundle.
    const directory = join(outputDirectory, `${platform}-${buildVersion}`)
    const output = join(directory, bundleFileName)
    mkdirSync(directory, { recursive: true })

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
    let manifest: string | undefined
    try {
      const status = await child.exited
      if (status !== 0) {
        throw new Error(`The remote failed to build for ${platform}. See the dev server's output.`)
      }

      bundle = Buffer.from(await Bun.file(output).arrayBuffer())

      const manifestFile = Bun.file(join(directory, manifestFileName))
      if (await manifestFile.exists()) {
        manifest = await manifestFile.text()
      }
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }

    if (privateKey !== undefined) {
      bundle = signBundle(bundle, privateKey)
    }

    return { bundle: bundle, manifest: manifest }
  }

  function currentBuild(platform: Platform): Promise<RemoteBuild> {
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

      const remote = remoteRequest(url.pathname)
      if (remote === undefined) {
        return new Response('Request <name>.ios.js, /ios/mf-manifest.json or their Android versions.', { status: 404 })
      }

      try {
        const result = await currentBuild(remote.platform)
        if (!remote.manifest) {
          return new Response(result.bundle, { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/javascript' } })
        }

        if (result.manifest === undefined) {
          return new Response('The remote turns manifests off with "manifest": false.', { status: 404 })
        }

        return new Response(result.manifest, { headers: { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' } })
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        return new Response(message, { status: 500 })
      }
    },
  })

  const kind = release ? 'Hermes bytecode' : 'development JavaScript'
  const server = `http://localhost:${port}`
  console.log(`Serving the remote as ${kind} at ${server}/[platform]/mf-manifest.json.`)
  console.log(`Hosts that list the bundle instead load ${server}/<name>.[platform].js.`)
}
