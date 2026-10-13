import { Node, SymbolFlags, type SourceFile } from 'ts-morph'

interface HybridClassModuleExportsOptions {
  sourceFile: SourceFile
  classNames: readonly string[]
}

/** Ensures every runtime export is implemented by the generated module. */
export function assertHybridClassModuleExports({
  sourceFile,
  classNames,
}: HybridClassModuleExportsOptions): void {
  const valueExport = sourceFile.getExportDeclarations().find((declaration) => {
    if (declaration.isTypeOnly()) return false
    const namedExports = declaration.getNamedExports()
    if (namedExports.length > 0) {
      return namedExports.some((entry) => !entry.isTypeOnly())
    }
    return declaration.hasModuleSpecifier()
  })
  const unsupportedExport = valueExport ?? sourceFile.getExportAssignments()[0]
  if (unsupportedExport != null) {
    const location = `${sourceFile.getBaseName()}:${unsupportedExport.getStartLineNumber()}`
    throw new Error(
      `${location}: Export HybridObject classes directly with \`export declare class\`, and use \`export type\` for referenced types. Other value exports have no generated runtime implementation.`
    )
  }

  for (const symbol of sourceFile.getExportSymbols()) {
    const valueFlags = symbol.getFlags() & SymbolFlags.Value
    const declarations = symbol.getDeclarations()
    if (valueFlags === 0 && !declarations.some(Node.isImportEqualsDeclaration)) {
      continue
    }
    if (
      valueFlags === SymbolFlags.Class &&
      classNames.includes(symbol.getName())
    ) {
      continue
    }
    const declaration = declarations.find(
      (entry) => entry.getSourceFile() === sourceFile
    )
    // Type-only export stars can expose external value symbols to the checker.
    if (declaration == null) continue
    const location = `${sourceFile.getBaseName()}:${declaration.getStartLineNumber()}`
    throw new Error(
      `${location}: ${symbol.getName()} has no generated runtime implementation. Move other value declarations to an ordinary .ts file.`
    )
  }
}
