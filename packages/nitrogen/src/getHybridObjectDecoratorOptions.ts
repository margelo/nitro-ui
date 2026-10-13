import fs from 'fs'
import path from 'path'
import { Node, SyntaxKind, type Decorator } from 'ts-morph'
import { z } from 'zod'
import type { Platform } from './getPlatformSpecs.js'

type LiteralValue = string | boolean | LiteralValue[] | LiteralOptions
interface LiteralOptions {
  [name: string]: LiteralValue
}
type DecoratorOptions = Partial<Record<Platform, LiteralOptions>>

const packageSchema = z.object({ name: z.string() })
const packageOwners = new Map<string, boolean>()
const optionNames = new Set([
  'language',
  'implementation',
  'allowInheritance',
  'allowMultipleImplementations',
])

export function belongsToNitroModules(declaration: Node): boolean {
  const sourcePath = declaration.getSourceFile().getFilePath()
  const cached = packageOwners.get(sourcePath)
  if (cached != null) return cached

  let directory = path.dirname(sourcePath)
  while (true) {
    const packagePath = path.join(directory, 'package.json')
    if (fs.existsSync(packagePath)) {
      const json: unknown = JSON.parse(fs.readFileSync(packagePath, 'utf8'))
      const parsed = packageSchema.safeParse(json)
      const isNitroModules =
        parsed.success && parsed.data.name === 'nitro-modules'
      packageOwners.set(sourcePath, isNitroModules)
      return isNitroModules
    }
    const parent = path.dirname(directory)
    if (parent === directory) {
      packageOwners.set(sourcePath, false)
      return false
    }
    directory = parent
  }
}

function getDecoratorPlatform(decorator: Decorator): Platform | undefined {
  const expression =
    decorator.getCallExpression()?.getExpression() ?? decorator.getExpression()
  let symbol = expression.getSymbol()
  if (symbol?.isAlias()) symbol = symbol.getAliasedSymbol()
  if (symbol == null) return undefined

  let platform: Platform
  switch (symbol.getName()) {
    case 'iOS':
      platform = 'ios'
      break
    case 'Android':
      platform = 'android'
      break
    default:
      return undefined
  }
  const isNativeDecorator = symbol
    .getDeclarations()
    .some(
      (declaration) =>
        Node.isFunctionDeclaration(declaration) &&
        belongsToNitroModules(declaration)
    )
  return isNativeDecorator ? platform : undefined
}

function getLiteralValue(node: Node, name: string): LiteralValue {
  if (
    Node.isStringLiteral(node) ||
    Node.isNoSubstitutionTemplateLiteral(node)
  ) {
    return node.getLiteralText()
  }
  if (Node.isTrueLiteral(node) || Node.isFalseLiteral(node)) {
    return node.getLiteralValue()
  }
  if (Node.isArrayLiteralExpression(node)) {
    return node.getElements().map((element) => getLiteralValue(element, name))
  }
  if (Node.isObjectLiteralExpression(node)) {
    const names = new Set<string>()
    const entries = node.getProperties().map(
      (property): [string, LiteralValue] => {
        if (!Node.isPropertyAssignment(property)) {
          throw new Error(
            `${name}: Platform decorator options must use explicit property assignments. Spreads, shorthand properties, methods and accessors are not supported.`
          )
        }
        const nameNode = property.getNameNode()
        if (!Node.isIdentifier(nameNode) && !Node.isStringLiteral(nameNode)) {
          throw new Error(
            `${name}: Platform decorator option names must be identifiers or string literals. Computed names are not supported.`
          )
        }
        const propertyName = Node.isStringLiteral(nameNode)
          ? nameNode.getLiteralText()
          : nameNode.getText()
        if (names.has(propertyName)) {
          throw new Error(
            `${name}: Platform decorator option "${propertyName}" is declared more than once.`
          )
        }
        names.add(propertyName)
        return [
          propertyName,
          getLiteralValue(
            property.getInitializerOrThrow(),
            `${name}.${propertyName}`
          ),
        ]
      }
    )
    return Object.fromEntries(entries)
  }
  throw new Error(
    `${name}: Platform decorator options must use string or boolean literals, arrays, and literal objects. Expressions and references are not evaluated.`
  )
}

function getLiteralOptions(decorator: Decorator, name: string): LiteralOptions {
  const argumentsList = decorator.getArguments()
  const options = argumentsList.at(0)
  if (
    argumentsList.length !== 1 ||
    options == null ||
    !Node.isObjectLiteralExpression(options)
  ) {
    throw new Error(
      `${name}: Platform decorators require one literal object, for example @iOS({ language: 'swift', implementation: { module: 'MyModule', className: 'Hybrid${name}' } }).`
    )
  }
  const result = getLiteralValue(options, name)
  if (typeof result !== 'object' || Array.isArray(result)) {
    throw new Error(
      `${name}: Platform decorator options must be a literal object.`
    )
  }
  for (const propertyName of Object.keys(result)) {
    if (!optionNames.has(propertyName)) {
      throw new Error(
        `${name}: Unknown platform decorator option "${propertyName}". Use language, implementation, allowInheritance or allowMultipleImplementations.`
      )
    }
  }
  return result
}

export function getHybridObjectDecoratorOptions(
  declaration: Node,
  name: string
): DecoratorOptions | undefined {
  const decorators = declaration.getDescendantsOfKind(SyntaxKind.Decorator)
  if (decorators.length === 0) return undefined

  const result: DecoratorOptions = {}
  for (const decorator of decorators) {
    if (
      !Node.isClassDeclaration(declaration) ||
      decorator.getParent() !== declaration
    ) {
      throw new Error(
        `${name}: Platform decorators are supported only on HybridObject classes, not interfaces or members.`
      )
    }
    const platform = getDecoratorPlatform(decorator)
    if (platform == null) {
      throw new Error(
        `${name}: Unsupported decorator "${decorator.getName()}". Import iOS or Android from 'nitro-modules'.`
      )
    }
    if (result[platform] != null) {
      throw new Error(
        `${name}: Platform ${platform} is configured by more than one decorator.`
      )
    }
    result[platform] = getLiteralOptions(decorator, name)
  }
  return result
}
