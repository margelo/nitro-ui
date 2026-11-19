import { RolldownMagicString, type Plugin } from 'rolldown'
import { Visitor, type ESTree } from 'rolldown/utils'

export type BundlePlatform = 'ios' | 'android'

// Replaces `Platform.OS` with `platform`, and `Platform.select({ ios: a, android: b })` with the value for `platform`, so the bundle leaves out the other value.
export function inlinePlatform(platform: BundlePlatform): Plugin {
  return {
    name: 'inline-platform',
    transform: {
      filter: { code: 'react-nitro-core', moduleType: ['js', 'jsx', 'ts', 'tsx'] },
      handler(code, _id, meta) {
        const program = this.parse(code, { lang: meta.moduleType as 'js' | 'jsx' | 'ts' | 'tsx' })
        const names = new Set<string>()
        for (const statement of program.body) {
          if (statement.type !== 'ImportDeclaration' || statement.source.value !== 'react-nitro-core') continue
          for (const specifier of statement.specifiers) {
            if (specifier.type === 'ImportSpecifier' && specifier.imported.type === 'Identifier' && specifier.imported.name === 'Platform') {
              names.add(specifier.local.name)
            }
          }
        }
        if (names.size === 0) return null

        const output = new RolldownMagicString(code)
        new Visitor({
          MemberExpression(node) {
            if (node.computed || node.object.type !== 'Identifier' || !names.has(node.object.name)) return
            if (node.property.type !== 'Identifier' || node.property.name !== 'OS') return
            output.overwrite(node.start, node.end, JSON.stringify(platform))
          },
          CallExpression(node) {
            const callee = node.callee
            if (callee.type !== 'MemberExpression' || callee.computed) return
            if (callee.object.type !== 'Identifier' || !names.has(callee.object.name)) return
            if (callee.property.type !== 'Identifier' || callee.property.name !== 'select') return
            const values = node.arguments[0]
            if (node.arguments.length !== 1 || values?.type !== 'ObjectExpression') return
            for (const property of values.properties) {
              if (property.type !== 'Property' || property.computed || property.kind !== 'init' || property.method) return
            }
            const match = values.properties.find(property => property.type === 'Property' && propertyName(property.key) === platform)
            if (match === undefined || match.type !== 'Property') return
            output.overwrite(node.start, node.end, `(${code.slice(match.value.start, match.value.end)})`)
          },
        }).visit(program)
        if (!output.hasChanged()) return null
        return { code: output }
      },
    },
  }
}

function propertyName(key: ESTree.PropertyKey) {
  if (key.type === 'Identifier') return key.name
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value
  return undefined
}
