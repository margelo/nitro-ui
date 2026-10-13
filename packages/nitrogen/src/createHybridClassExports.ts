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
  const generatedModules: GeneratedHybridClassModule[] = []
  for (const { sourceFile, classNames } of modules) {
    for (const name of classNames) {
      if (names.has(name)) {
        throw new Error(`Cannot export two HybridObject classes named "${name}".`)
      }
      names.add(name)
    }

    const directory = sourceFile.replace(/\.d\.ts$/, '')
    const getters = classNames.map((name) => {
      const quotedName = JSON.stringify(name)
      const getterCode = `
get ${name}() {
  const value = NitroModules.getHybridClass(${quotedName})
  Object.defineProperty(module.exports, ${quotedName}, { value: value, enumerable: true })
  return value
}
`.trim()
      return getterCode
    })
    const runtimeCode = `
const { NitroModules } = require('nitro-modules')

module.exports = {
  ${indent(getters.join(',\n'), '  ')}
}
`.trim()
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
      directory: directory,
      files: [
        { name: 'index.js', content: javascriptCode },
        { name: 'package.json', content: packageCode },
      ],
    })
  }
  return generatedModules
}
