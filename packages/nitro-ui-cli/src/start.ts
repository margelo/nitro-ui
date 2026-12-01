import { join, resolve } from 'node:path'
import { readAppConfig } from './appConfig'
import { writeEnvTypes } from './env'
import { packageDirectory } from './packageDirectory'

export async function start(root: string, envFile: string | undefined): Promise<void> {
  const config = await readAppConfig(root)
  await writeEnvTypes(root)
  const bundler = packageDirectory('nitro-ui-bundler', resolve(import.meta.dir, '..'))
  const command = [
    process.execPath, join(bundler, 'src/dev.ts'), resolve(root, config.entry),
    '--ios-project', resolve(root, config.ios.project),
    '--ios-scheme', config.ios.scheme,
  ]
  if (envFile !== undefined) command.push('--env-file', envFile)
  const server = Bun.spawn(command, { cwd: root, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  process.exitCode = await server.exited
}
