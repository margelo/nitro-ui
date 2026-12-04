import { relative, resolve } from 'node:path'
import { buildWebLayout } from 'nitro-ui-layout/web/build'

const providerDirectory = resolve(import.meta.dir, '..')
// Matches the sources yoga/yoga/CMakeLists.txt globs for yogacore.
const glob = new Bun.Glob('yoga/yoga/**/*.cpp')
const yogaSources: string[] = []
for await (const file of glob.scan({ cwd: providerDirectory, absolute: true })) {
  yogaSources.push(relative(providerDirectory, file))
}
yogaSources.sort()

const output = await buildWebLayout(providerDirectory, {
  sources: ['Sources/Layout.cpp', ...yogaSources],
  includes: ['yoga'],
})
console.log(`Built ${output}`)
