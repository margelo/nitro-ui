import { resolve } from 'node:path'
import { z } from 'zod'
import { buildWebLayout } from 'nitro-ui-layout/web/build'

const providerDirectory = resolve(import.meta.dir, '..')
const manifestSchema = z.object({ files: z.array(z.string()) })
const manifest = manifestSchema.parse(await Bun.file(resolve(providerDirectory, 'package.json')).json())
// The npm source list also fixes the exact engine translation units we compile, as in CMakeLists.txt.
const engineSources = manifest.files.filter((file) => /^lynx\/.*\.(c|cc|cpp)$/.test(file))

const output = await buildWebLayout(providerDirectory, {
  sources: ['Sources/Node.cpp', 'Sources/Style.cpp', ...engineSources],
  includes: ['Generated', 'lynx'],
  flags: ['-fvisibility=hidden'],
})
console.log(`Built ${output}`)
