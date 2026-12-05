import { join, resolve } from 'node:path'
import { readAppConfig } from './appConfig'
import { webLayoutEngine } from './layoutProvider'
import { packageDirectory } from './packageDirectory'

export async function start(root: string): Promise<void> {
  const config = await readAppConfig(root)
  const bundler = packageDirectory('nitro-ui-bundler', resolve(import.meta.dir, '..'))
  // Native apps don't need the web layout engine, so a missing one only stops the browser from loading the app.
  const webLayout = await webLayoutEngine(root, config).then((path) => ['--web-layout', path], (error: unknown) => {
    console.warn(error instanceof Error ? error.message : String(error))
    return []
  })
  const server = Bun.spawn([
    process.execPath, join(bundler, 'src/dev.ts'), resolve(root, config.entry),
    '--ios-project', resolve(root, config.ios.project),
    '--ios-scheme', config.ios.scheme,
    '--react-compiler', String(config.reactCompiler),
    '--root', root,
    '--plugins', JSON.stringify(config.bundler.plugins),
    ...webLayout,
  ], { cwd: root, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
  process.exitCode = await server.exited
}
