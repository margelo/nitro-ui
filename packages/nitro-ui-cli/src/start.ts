import { join, resolve } from 'node:path'
import { readEnvFiles } from 'nitro-ui-bundler/env'
import { readAppConfig } from './appConfig'
import { writeEnvTypes } from './env'
import { packageDirectory } from './packageDirectory'

const stopSignals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const

export async function start(root: string, envFile: string | undefined): Promise<void> {
  const config = await readAppConfig(root)
  // A missing or malformed env file fails here, as in prepare, instead of when the app first asks for its bundle.
  if (envFile !== undefined) readEnvFiles(root, 'development', envFile)
  await writeEnvTypes(root)
  const bundler = packageDirectory('nitro-ui-bundler', resolve(import.meta.dir, '..'))
  const command = [
    process.execPath, join(bundler, 'src/dev.ts'), resolve(root, config.entry),
    '--ios-project', resolve(root, config.ios.project),
    '--ios-scheme', config.ios.scheme,
    '--react-compiler', String(config.reactCompiler),
    '--root', root,
    '--plugins', JSON.stringify(config.bundler.plugins),
  ]
  if (envFile !== undefined) command.push('--env-file', envFile)
  const server = Bun.spawn(command, { cwd: root, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  // Stop the dev server with the CLI so it doesn't keep the port. It handles each signal once, and a terminal's
  // Ctrl+C may already have sent it SIGINT, so it gets a single SIGTERM and repeats are ignored during its cleanup.
  let stopping = false
  const stop = () => {
    if (stopping === true) return
    stopping = true
    server.kill('SIGTERM')
  }
  for (const signal of stopSignals) process.on(signal, stop)
  process.exitCode = await server.exited
  for (const signal of stopSignals) process.off(signal, stop)
}
