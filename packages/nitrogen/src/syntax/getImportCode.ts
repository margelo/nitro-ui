import type { SourceImport } from './SourceFile.js'

export function getImplementationInclude(sourceImport: SourceImport<'c++'>) {
  return (
    sourceImport.implementation ??
    ('name' in sourceImport.declaration ? sourceImport.declaration : undefined)
  )
}

export function getImportCode(
  sourceImport: SourceImport,
  context: 'declaration' | 'implementation' = 'declaration'
): string {
  switch (sourceImport.language) {
    case 'c++': {
      const declaration = sourceImport.declaration
      if (context === 'implementation') {
        const implementation = getImplementationInclude(sourceImport)
        return implementation == null
          ? ''
          : includeHeader(implementation.name, implementation.space)
      }
      return 'forwardDeclaration' in declaration
        ? declaration.forwardDeclaration
        : includeHeader(declaration.name, declaration.space)
    }
    case 'swift':
      if ('declaration' in sourceImport || 'forwardDeclaration' in sourceImport) {
        throw new Error(
          `Forward declarations are not supported in ${sourceImport.language}`
        )
      }
      return `import ${sourceImport.name}`
    case 'kotlin':
      if ('declaration' in sourceImport || 'forwardDeclaration' in sourceImport) {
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
