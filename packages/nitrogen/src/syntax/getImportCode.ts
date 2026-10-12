import type { SourceImport } from './SourceFile.js'

export function getImportCode(
  sourceImport: SourceImport,
  context: 'declaration' | 'implementation' = 'declaration'
): string {
  switch (sourceImport.language) {
    case 'c++':
      if (context === 'declaration' && sourceImport.forwardDeclaration != null) {
        return sourceImport.forwardDeclaration
      }
      return includeHeader(sourceImport.name, sourceImport.space)
    case 'swift':
      if (sourceImport.forwardDeclaration != null) {
        throw new Error(
          `Forward declarations are not supported in ${sourceImport.language}`
        )
      }
      return `import ${sourceImport.name}`
    case 'kotlin':
      if (sourceImport.forwardDeclaration != null) {
        throw new Error(
          `Forward declarations are not supported in ${sourceImport.language}`
        )
      }
      return `import ${sourceImport.name}`
  }
}

function includeHeader(name: string, space: 'user' | 'system'): string {
  switch (space) {
    case 'user':
      return `#include "${name}"`
    case 'system':
      return `#include <${name}>`
  }
}
