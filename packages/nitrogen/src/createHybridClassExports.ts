import { createFileMetadataString } from './syntax/helpers.js'
import { indent } from './utils.js'

export interface HybridClassModule {
  sourceFile: string
  classNames: string[]
}

interface GeneratedModuleFile {
  name: string
  content: string
}

interface GeneratedHybridClassModule {
  directory: string
  files: GeneratedModuleFile[]
}

export function createHybridClassExports(
  modules: HybridClassModule[]
): GeneratedHybridClassModule[] {
  const names = new Set<string>()
  const moduleSources = new Map<string, string>()
  const generatedModules: GeneratedHybridClassModule[] = []
  for (const { sourceFile, classNames } of modules) {
    // Generated modules must not overwrite each other on case-insensitive filesystems.
    const moduleKey = sourceFile.toLowerCase()
    const moduleSource = moduleSources.get(moduleKey)
    if (moduleSource != null && moduleSource !== sourceFile) {
      throw new Error(
        `Cannot generate HybridObject modules for both "${moduleSource}" and "${sourceFile}" on case-insensitive filesystems.`
      )
    }
    moduleSources.set(moduleKey, sourceFile)

    for (const name of classNames) {
      if (names.has(name)) {
        throw new Error(`Cannot export two HybridObject classes named "${name}".`)
      }
      names.add(name)
    }

    const directory = sourceFile.replace(/\.d\.ts$/, '')
    let runtimeCode: string
    if (classNames.length > 0) {
      const getters = classNames.map((name) => {
        const quotedName = JSON.stringify(name)
        const getterCode = `
get ${name}() {
  const value = NitroModules.getHybridClass(${quotedName})
  Object.defineProperty(hybrids, ${quotedName}, { value, enumerable: true })
  return value
}
`.trim()
        return getterCode
      })
      runtimeCode = `
const { NitroModules } = require('nitro-modules')

const hybrids = {
  ${indent(getters.join(',\n'), '  ')}
}

module.exports = hybrids
`.trim()
    } else {
      runtimeCode = `
module.exports = {}
`.trim()
    }
    const javascriptCode = `
${createFileMetadataString('index.js')}

${indent(runtimeCode, '')}
`.trim()
    const packageCode = `
{
  "type": "commonjs",
  "main": "./index.js"
}
`.trim()
    generatedModules.push({
      directory,
      files: [
        { name: 'index.js', content: javascriptCode },
        { name: 'package.json', content: packageCode },
      ],
    })
  }
  return generatedModules
}
