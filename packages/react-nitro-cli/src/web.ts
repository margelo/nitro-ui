import { join, resolve } from 'node:path'
import { readAppConfig } from './appConfig'
import { packageDirectory } from './packageDirectory'

/** Starts the dev server and opens the app in the default browser. */
export async function web(root: string): Promise<void> {
  const config = await readAppConfig(root)
  const bundler = packageDirectory('react-nitro-bundler', resolve(import.meta.dir, '..'))
  const server = Bun.spawn([
    process.execPath, join(bundler, 'src/dev.ts'), resolve(root, config.entry),
    '--ios-project', resolve(root, config.ios.project),
    '--ios-scheme', config.ios.scheme,
    '--open-web',
  ], { cwd: root, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  process.exitCode = await server.exited
}
