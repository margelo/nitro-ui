import { fileURLToPath } from 'node:url'
import { isReferenceIdentifier, ScopeTracker, walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import type { ESTree } from 'rolldown/utils'
import { propertyName } from './propertyName'
import { withoutTypes } from './withoutTypes'

const networkingEntry = 'nitro-networking/globals'
const networkingGlobals = new Set(['fetch', 'Headers', 'AbortController', 'AbortSignal', 'ReadableStream'])
const languages = ['js', 'jsx', 'ts', 'tsx'] as const

/**
 * Installs the networking globals in a widget bundle when its code uses one, such as `fetch`. An app always has them,
 * but native code can't be tree-shaken: the widget extension links nitro-networking only when the bundle reaches it.
 */
export function widgetNetworking(): Plugin {
  return {
    name: 'widget-networking',
    resolveId: {
      filter: { id: /^nitro-networking\/globals$/ },
      // The module that uses `fetch` may belong to a package that doesn't depend on nitro-networking.
      handler: () => fileURLToPath(import.meta.resolve(networkingEntry)),
    },
    transform: {
      filter: { code: /\b(?:fetch|Headers|AbortController|AbortSignal|ReadableStream)\b/, moduleType: [...languages] },
      handler(code, _id, meta) {
        const lang = languages.find((language) => language === meta.moduleType)
        if (lang === undefined) return null
        let program: ESTree.Program
        try {
          program = this.parse(code, { lang: lang })
        } catch {
          // Rolldown parses the module next and reports the syntax error with its location.
          return null
        }
        if (usesNetworking(program) === false) return null
        const source = JSON.stringify(networkingEntry)
        // An import would turn a CommonJS module into an ES module, which has no `module.exports`.
        const statement = isESModule(program) ? `import ${source};` : `require(${source});`
        const output = new RolldownMagicString(code)
        // On the first line, so every line keeps its number.
        output.prepend(statement)
        return { code: output }
      },
    },
  }
}

function isESModule(program: ESTree.Program): boolean {
  return program.body.some((statement) => {
    switch (statement.type) {
      case 'ImportDeclaration':
      case 'ExportAllDeclaration':
      case 'ExportDefaultDeclaration':
      case 'ExportNamedDeclaration':
        return true
      default:
        return false
    }
  })
}

function usesNetworking(program: ESTree.Program): boolean {
  const scopes = new ScopeTracker({ preserveExitedScopes: true })
  // The first walk collects every declaration, so a `var` or function declared later already counts.
  walk(program, { scopeTracker: scopes })
  scopes.freeze()

  const isGlobalObject = (node: ESTree.Node) => {
    const object = withoutTypes(node)
    return object.type === 'Identifier' && (object.name === 'globalThis' || object.name === 'global') && !scopes.isDeclared(object.name)
  }
  const isNetworkingProperty = (key: ESTree.PropertyKey) => {
    const name = propertyName(key)
    return name !== undefined && networkingGlobals.has(name)
  }

  let used = false
  walk(program, {
    scopeTracker: scopes,
    enter(node, parent) {
      if (used) return this.skip()
      switch (node.type) {
        // Types don't exist at runtime.
        case 'TSTypeReference':
        case 'TSTypeQuery':
        case 'TSClassImplements':
        case 'TSInterfaceHeritage':
          return this.skip()
        case 'ExportNamedDeclaration':
          // `export { fetch } from './fetch'` doesn't read the global.
          if (node.source !== null) this.skip()
          return
        case 'VariableDeclarator':
          // `const { fetch } = globalThis`
          if (node.id.type === 'ObjectPattern' && node.init !== null && isGlobalObject(node.init)) {
            used = node.id.properties.some((property) => property.type === 'Property' && !property.computed && isNetworkingProperty(property.key))
          }
          return
        case 'Identifier':
          if (!networkingGlobals.has(node.name) || !isReferenceIdentifier(node, parent) || scopes.isDeclared(node.name)) return
          break
        case 'MemberExpression':
          if (node.computed || !isNetworkingProperty(node.property) || !isGlobalObject(node.object)) return
          break
        default:
          return
      }
      // Assigning the global installs another implementation, and `typeof fetch` only checks for it.
      if (parent?.type === 'AssignmentExpression' && parent.left === node) return
      if (parent?.type === 'UnaryExpression' && parent.operator === 'typeof') return
      used = true
    },
  })
  return used
}
