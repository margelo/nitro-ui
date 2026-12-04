// Installs wasi-sdk and points the layout providers' `build:web` scripts at it through `WASM_CXX` and `WASI_SYSROOT`.
import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const version = '34.0'
const architectures: Partial<Record<string, string>> = { x64: 'x86_64', arm64: 'arm64' }
const systems: Partial<Record<string, string>> = { linux: 'linux', darwin: 'macos', win32: 'windows' }
const architecture = architectures[process.arch]
const system = systems[process.platform]
if (architecture === undefined || system === undefined) throw new Error(`wasi-sdk has no build for ${process.platform} ${process.arch}.`)

const temporary = process.env.RUNNER_TEMP
const environmentFile = process.env.GITHUB_ENV
if (temporary === undefined || environmentFile === undefined) throw new Error('Run this script in a GitHub Actions job.')

const name = `wasi-sdk-${version}-${architecture}-${system}`
const url = `https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-${version.split('.')[0]}/${name}.tar.gz`
const response = await fetch(url)
if (response.ok === false) throw new Error(`Downloading ${url} failed with status ${response.status}.`)
const directory = join(temporary, 'wasi-sdk')
await mkdir(directory, { recursive: true })
await Bun.write(join(directory, 'wasi-sdk.tar.gz'), response)
// A relative path, because GNU tar on Windows reads `C:` in a path as a remote host.
const extract = Bun.spawn(['tar', '-xzf', 'wasi-sdk.tar.gz', '--strip-components=1'], { cwd: directory, stdout: 'inherit', stderr: 'inherit' })
if (await extract.exited !== 0) throw new Error(`Could not extract ${name}.tar.gz.`)

let compiler = join(directory, 'bin', 'clang++')
if (system === 'windows') compiler += '.exe'
await appendFile(environmentFile, `WASM_CXX=${compiler}\nWASI_SYSROOT=${join(directory, 'share', 'wasi-sysroot')}\n`)
console.log(`Installed ${name} in ${directory}`)
