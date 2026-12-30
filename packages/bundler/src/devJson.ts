import type { Plugin } from 'rolldown'

const reserved = new Set([
  'await', 'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'enum',
  'export', 'extends', 'false', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'new', 'null', 'return',
  'super', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'let', 'static',
  'implements', 'interface', 'package', 'private', 'protected', 'public', 'arguments', 'eval',
])

function identifier(key: string) {
  return /^[$A-Z_a-z][$\w]*$/.test(key) && !reserved.has(key)
}

/** Gives HMR patches the JSON exports Rolldown adds during a full build. */
export const devJson: Plugin = {
  name: 'nitro-dev-json',
  transform: {
    filter: { id: /\.json(?:\?.*)?$/ },
    handler(code) {
      const value: unknown = JSON.parse(code)
      const named = value !== null && typeof value === 'object' && !Array.isArray(value)
        ? Object.keys(value).filter((key) => key !== '__proto__' && key !== '__json' && identifier(key))
        : []
      const exports = named.map((key) => `export const ${key} = __json[${JSON.stringify(key)}]`).join('\n')
      const json = JSON.stringify(value)
      return { code: `const __json = JSON.parse(${JSON.stringify(json)})\nexport default __json${exports.length === 0 ? '' : `\n${exports}`}`, moduleType: 'js' }
    },
  },
}
