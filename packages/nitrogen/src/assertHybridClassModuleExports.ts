import { Node, SymbolFlags, SyntaxKind, type SourceFile } from 'ts-morph'

interface HybridClassModuleExportsOptions {
  sourceFile: SourceFile
  classNames: readonly string[]
}

/** Ensures every runtime export is implemented by the generated module. */
export function assertHybridClassModuleExports({
  sourceFile,
  classNames,
}: HybridClassModuleExportsOptions): void {
  const generatedClasses = new Set(classNames)
  for (const statement of sourceFile.getStatements()) {
    const location = `${sourceFile.getBaseName()}:${statement.getStartLineNumber()}`
    if (Node.isExportDeclaration(statement)) {
      if (statement.isTypeOnly()) continue
      const namedExports = statement.getNamedExports()
      if (
        namedExports.length > 0 &&
        namedExports.every((entry) => entry.isTypeOnly())
      ) {
        continue
      }
      if (namedExports.length === 0 && !statement.hasModuleSpecifier()) continue
      throw new Error(
        `${location}: Export clauses in .nitro.d.ts specs must be type-only. Use export type for referenced types, and export HybridObject classes directly with export declare class.`
      )
    }
    if (Node.isExportAssignment(statement)) {
      throw new Error(
        `${location}: HybridObject modules do not support default exports or export assignments. Use named export declare class declarations.`
      )
    }
    if (
      !Node.isModifierable(statement) ||
      !statement.hasModifier(SyntaxKind.ExportKeyword)
    ) {
      continue
    }
    if (
      Node.isInterfaceDeclaration(statement) ||
      Node.isTypeAliasDeclaration(statement)
    ) {
      continue
    }
    if (Node.isClassDeclaration(statement) && !statement.isDefaultExport()) {
      const name = statement.getName()
      if (name != null && generatedClasses.has(name)) continue
    }
    throw new Error(
      `${location}: This export has no generated runtime implementation. Only HybridObject classes can be exported as values from a .nitro.d.ts spec. Move enums, constants, functions, and other runtime code to an ordinary .ts file.`
    )
  }

  // Ambient declarations can be exported implicitly without an export keyword.
  for (const symbol of sourceFile.getExportSymbols()) {
    if ((symbol.getFlags() & SymbolFlags.Value) === 0) continue
    for (const declaration of symbol.getDeclarations()) {
      if (declaration.getSourceFile() !== sourceFile) continue
      if (Node.isInterfaceDeclaration(declaration)) continue
      if (
        Node.isClassDeclaration(declaration) &&
        generatedClasses.has(symbol.getName())
      ) {
        continue
      }
      const location = `${sourceFile.getBaseName()}:${declaration.getStartLineNumber()}`
      throw new Error(
        `${location}: ${symbol.getName()} is exported as a value by this declaration file but has no generated runtime implementation. Only HybridObject classes can be exported as values from a .nitro.d.ts spec. Move other value declarations to an ordinary .ts file.`
      )
    }
  }
}
