import { spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'darwin') {
  throw new Error('Swift callback tests require macOS and Xcode with Swift 6.4.')
}

const testDirectory = path.dirname(fileURLToPath(import.meta.url))
const repositoryRoot = path.resolve(testDirectory, '../../..')
const workspace = mkdtempSync(path.join(tmpdir(), 'nitro-swift-callbacks-'))
cpSync(path.join(testDirectory, 'fixtures/swift-callbacks'), workspace, {
  recursive: true,
})

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: { ...process.env, NITRO_TEST_REPOSITORY_ROOT: repositoryRoot },
  })
  if (result.error) throw result.error
  if (result.status !== 0) {
    throw new Error(`${command} failed; test workspace preserved at ${workspace}`)
  }
}

run(process.execPath, [
  path.join(testDirectory, 'helpers/swiftCallbacks.ts'),
  path.join(workspace, 'Generated'),
])
run('swift', ['run', '--package-path', workspace, 'Probe'])
rmSync(workspace, { recursive: true, force: true })
