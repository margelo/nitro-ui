// Points a generated app at the archives that `bun scripts/release.ts` packed, so CI builds it from this checkout instead of npm.
import { readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'

// A file URL such as file:///D:/a/… isn't a dependency path Bun reads on Windows, so use forward slashes.
function archiveSpecifier(archive: string): string {
  return `file:${archive.replaceAll('\\', '/')}`
}

const manifestSchema = z.object({ name: z.string(), version: z.string() }).passthrough()
const appSchema = z.object({ dependencies: z.record(z.string(), z.string()) }).passthrough()

const [appArgument] = process.argv.slice(2)
if (appArgument === undefined) throw new Error('Usage: bun .github/scripts/use-packed-packages.ts <app directory>')
const releaseDirectory = resolve(import.meta.dir, '../../.release')
const entries = await readdir(releaseDirectory, { withFileTypes: true })
const archives: Record<string, string> = {}
for (const entry of entries) {
  if (entry.isDirectory() === false || entry.name === 'compilers') continue
  const contents: unknown = await Bun.file(join(releaseDirectory, entry.name, 'package.json')).json()
  const manifest = manifestSchema.parse(contents)
  const archive = join(releaseDirectory, `${entry.name}-${manifest.version}.tgz`)
  if (await Bun.file(archive).exists() === false) throw new Error(`Missing ${archive}. Run bun scripts/release.ts first.`)
  archives[manifest.name] = archiveSpecifier(archive)
}
// `bun scripts/hermesCompilers.ts --pack .release/compilers` packs this host's compilers, which npm may not have yet.
const compilerDirectory = join(releaseDirectory, 'compilers')
const compilerEntries = await readdir(compilerDirectory)
for (const entry of compilerEntries) {
  if (entry.endsWith('.tgz') === false) continue
  const archive = join(compilerDirectory, entry)
  // A relative path, because GNU tar on Windows reads `C:` in a path as a remote host.
  const query = Bun.spawn(['tar', '-xzOf', entry, 'package/package.json'], { cwd: compilerDirectory, stdout: 'pipe', stderr: 'inherit' })
  const contents: unknown = await new Response(query.stdout).json()
  if (await query.exited !== 0) throw new Error(`Could not read ${archive}.`)
  const manifest = manifestSchema.parse(contents)
  archives[manifest.name] = archiveSpecifier(archive)
}
const appManifestPath = join(resolve(appArgument), 'package.json')
const appContents: unknown = await Bun.file(appManifestPath).json()
const appManifest = appSchema.parse(appContents)
for (const name of Object.keys(appManifest.dependencies)) {
  const archive = archives[name]
  if (archive !== undefined) appManifest.dependencies[name] = archive
}
appManifest.overrides = archives
await Bun.write(appManifestPath, `${JSON.stringify(appManifest, undefined, 2)}\n`)
console.log(`Using ${Object.keys(archives).length} packed packages in ${appManifestPath}`)
