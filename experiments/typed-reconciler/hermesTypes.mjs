// Prototype Rolldown plugin: carry TypeScript annotations through bundling so that
// `hermesc -typed -parse-flow` can compile the bundle with Static Hermes type information.
//
// transform (pre, before Rolldown strips TypeScript): translate the annotations Hermes'
//   typed mode supports into Flow type strings and store them in a side table. Leave a
//   marker in the code: a directive ("hermes:fN") at the start of a typed function body,
//   or a call statement (__hermesClass / __hermesVar) after a typed class or variable.
//   Class names used in types are passed as arguments, so Rolldown keeps the imports alive
//   and renames them together with their bindings.
// generateBundle: find the markers in the bundled code, drop any entry that refers to a class
//   that did not end up typed, write the Flow annotations back in, and remove the markers.
//
// Anything outside the supported subset leaves that function/class untyped (all or nothing).

import { readFileSync } from 'node:fs'
import { dirname, resolve as resolvePath } from 'node:path'
import { parseSync } from './rolldown.mjs'

class Unsupported extends Error {}

function walk(node, visit, parent) {
  if (node === null || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const child of node) walk(child, visit, parent); return }
  if (typeof node.type === 'string' && visit(node, parent) === false) return
  for (const key in node) {
    if (key === 'parent') continue
    const value = node[key]
    if (value !== null && typeof value === 'object') walk(value, visit, node)
  }
}

const isFunction = (node) => node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression'

/** Exported classes and type aliases of a module, for resolving imported type names. */
function scanExports(file) {
  const code = readFileSync(file, 'utf8')
  const { program } = parseSync(file, code, { lang: 'ts' })
  const classes = new Set()
  const aliases = new Map()
  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' ? statement.declaration : null
    if (declaration === null || declaration === undefined) continue
    if (declaration.type === 'ClassDeclaration') classes.add(declaration.id.name)
    if (declaration.type === 'TSTypeAliasDeclaration') aliases.set(declaration.id.name, declaration.typeAnnotation)
    if (declaration.type === 'TSInterfaceDeclaration') aliases.set(declaration.id.name, { type: 'TSTypeLiteral', members: declaration.body.body })
  }
  return { classes, aliases }
}

function resolveImport(importer, source) {
  if (!source.startsWith('.')) return null
  const base = resolvePath(dirname(importer), source)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
    try { readFileSync(candidate); return candidate } catch {}
  }
  return null
}

/** Module-level knowledge needed to translate a type reference. */
function moduleScope(id, program) {
  const classes = new Set()
  const aliases = new Map()
  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement
    if (declaration.type === 'ClassDeclaration') classes.add(declaration.id.name)
    if (declaration.type === 'TSTypeAliasDeclaration') aliases.set(declaration.id.name, declaration.typeAnnotation)
    if (declaration.type === 'TSInterfaceDeclaration') aliases.set(declaration.id.name, { type: 'TSTypeLiteral', members: declaration.body.body })
    if (statement.type === 'ImportDeclaration') {
      const file = resolveImport(id, statement.source.value)
      if (file === null) continue
      const exports = scanExports(file)
      for (const specifier of statement.specifiers) {
        if (specifier.type !== 'ImportSpecifier') continue
        const imported = specifier.imported.name
        if (exports.classes.has(imported)) {
          // A class imported only for its type: `import type` would be erased with no value left to reference.
          if (statement.importKind === 'type' || specifier.importKind === 'type') continue
          classes.add(specifier.local.name)
        }
        if (exports.aliases.has(imported)) aliases.set(specifier.local.name, exports.aliases.get(imported))
      }
    }
  }
  return { classes, aliases }
}

/** Translate a TS type node into a Flow type string. Class references become \u0001N\u0001 placeholders. */
function translate(node, scope, refs, seen = new Set()) {
  if (node === null || node === undefined) throw new Unsupported('missing type')
  switch (node.type) {
    case 'TSNumberKeyword': return 'number'
    case 'TSStringKeyword': return 'string'
    case 'TSBooleanKeyword': return 'boolean'
    case 'TSVoidKeyword': case 'TSUndefinedKeyword': return 'void'
    case 'TSNullKeyword': return 'null'
    case 'TSAnyKeyword': return 'any'
    case 'TSUnknownKeyword': return 'mixed'
    case 'TSBigIntKeyword': return 'bigint'
    case 'TSParenthesizedType': return translate(node.typeAnnotation, scope, refs, seen)
    case 'TSArrayType': return `${wrap(node.elementType, translate(node.elementType, scope, refs, seen))}[]`
    case 'TSLiteralType': {
      const value = node.literal.value
      if (typeof value === 'string') return JSON.stringify(value)
      if (typeof value === 'number' || typeof value === 'boolean') return String(value)
      throw new Unsupported('literal')
    }
    case 'TSUnionType': return node.types.map((t) => wrap(t, translate(t, scope, refs, seen))).join(' | ')
    case 'TSFunctionType': {
      const params = node.params.map((p) => {
        if (p.type !== 'Identifier' || p.optional) throw new Unsupported('function type param')
        return `${p.name}: ${translate(p.typeAnnotation?.typeAnnotation, scope, refs, seen)}`
      })
      return `(${params.join(', ')}) => ${translate(node.returnType?.typeAnnotation, scope, refs, seen)}`
    }
    case 'TSTypeLiteral': {
      const fields = node.members.map((m) => {
        // Hermes' typed objects are exact and have no optional properties.
        if (m.type !== 'TSPropertySignature' || m.optional || m.computed || m.key.type !== 'Identifier') throw new Unsupported('object member')
        return `${m.readonly ? '+' : ''}${m.key.name}: ${translate(m.typeAnnotation?.typeAnnotation, scope, refs, seen)}`
      })
      return `{${fields.join(', ')}}`
    }
    case 'TSTypeReference': {
      if (node.typeName.type !== 'Identifier') throw new Unsupported('qualified name')
      const name = node.typeName.name
      const args = node.typeArguments?.params ?? []
      if (name === 'Map' && args.length === 2) return `Map<${translate(args[0], scope, refs, seen)}, ${translate(args[1], scope, refs, seen)}>`
      if (name === 'Array' && args.length === 1) return `${wrap(args[0], translate(args[0], scope, refs, seen))}[]`
      if (args.length > 0) throw new Unsupported('generic reference')
      if (scope.aliases.has(name)) {
        if (seen.has(name)) throw new Unsupported('recursive alias')
        return translate(scope.aliases.get(name), scope, refs, new Set([...seen, name]))
      }
      if (scope.classes.has(name)) {
        let index = refs.indexOf(name)
        if (index < 0) index = refs.push(name) - 1
        return `\u0001${index}\u0001`
      }
      throw new Unsupported(`unknown type ${name}`)
    }
    default: throw new Unsupported(node.type)
  }
}

function wrap(node, text) {
  return node.type === 'TSUnionType' || node.type === 'TSFunctionType' ? `(${text})` : text
}

function paramTypes(params, scope, refs) {
  return params.map((p) => {
    const target = p.type === 'AssignmentPattern' ? p.left : p
    if (target.type !== 'Identifier' || target.optional) throw new Unsupported('param pattern')
    if (target.typeAnnotation === undefined || target.typeAnnotation === null) throw new Unsupported('unannotated param')
    return translate(target.typeAnnotation.typeAnnotation, scope, refs)
  })
}

/** Annotated `let`/`const` declarators in a function body, by their index among all declarators (nested functions excluded). */
function localTypes(body, scope, refs) {
  const locals = []
  const seenNames = new Map()
  let newIndex = 0
  walk(body, (node) => {
    if (isFunction(node)) return false
    // `new Map<K, V>()`: Hermes needs the type arguments, which Rolldown strips with the other types.
    if (node.type === 'NewExpression') {
      if (node.typeArguments) {
        const args = node.typeArguments.params.map((t) => translate(t, scope, refs))
        locals.push({ newIndex, type: `<${args.join(', ')}>` })
      }
      newIndex++
      return
    }
    if (node.type !== 'VariableDeclarator') return
    // Rolldown inlines some single-use locals, so declarators are matched by name and occurrence, not position.
    if (node.id.type !== 'Identifier') return
    const occurrence = seenNames.get(node.id.name) ?? 0
    seenNames.set(node.id.name, occurrence + 1)
    if (node.id.typeAnnotation) {
      locals.push({ name: node.id.name, occurrence, type: translate(node.id.typeAnnotation.typeAnnotation, scope, refs) })
    }
  })
  return locals
}

function functionEntry(fn, scope) {
  const refs = []
  const params = paramTypes(fn.params, scope, refs)
  const returns = fn.returnType ? translate(fn.returnType.typeAnnotation, scope, refs) : null
  if (returns === null && fn.type !== 'ArrowFunctionExpression' && fn.kind !== 'constructor' && fn.params.length === 0) {
    // A function with no annotation at all would stay untyped in Hermes anyway.
  }
  return { params, returns, locals: localTypes(fn.body, scope, refs), refs }
}

function classEntry(node, scope) {
  if (node.superClass || node.typeParameters || node.implements?.length) throw new Unsupported('class shape')
  // The class itself is reference 0, so the marker call names it first.
  const refs = [node.id.name]
  const fields = []
  const methods = []
  for (const member of node.body.body) {
    if (member.computed || member.key.type !== 'Identifier') throw new Unsupported('computed member')
    if (member.type === 'PropertyDefinition') {
      if (member.static) throw new Unsupported('static field')
      const type = member.typeAnnotation ? translate(member.typeAnnotation.typeAnnotation, scope, refs) : 'any'
      fields.push({ name: member.key.name, type })
    } else if (member.type === 'MethodDefinition') {
      if (member.static || member.value.async || member.value.generator || member.kind === 'get' || member.kind === 'set') throw new Unsupported('method kind')
      if (member.value.params.some((p) => p.type === 'TSParameterProperty')) throw new Unsupported('parameter property')
      const params = paramTypes(member.value.params, scope, refs)
      const returns = member.kind === 'constructor' ? null : member.value.returnType ? translate(member.value.returnType.typeAnnotation, scope, refs) : 'void'
      methods.push({ name: member.key.name, kind: member.kind, params, returns, locals: localTypes(member.value.body, scope, refs) })
    } else {
      throw new Unsupported(member.type)
    }
  }
  return { fields, methods, refs }
}

export function hermesTypes({ include = /\.tsx?$/, log = false } = {}) {
  const entries = new Map()
  let nextId = 0
  const stats = { functions: 0, classes: 0, vars: 0, skipped: [] }

  return {
    name: 'hermes-types',
    transform: {
      order: 'pre',
      filter: include instanceof RegExp ? { id: include } : undefined,
      handler(code, id) {
        if (!(include instanceof RegExp) && !include.test(id)) return null
        const { program, errors } = parseSync(id, code, { lang: id.endsWith('x') ? 'tsx' : 'ts' })
        if (errors.length > 0) return null
        const scope = moduleScope(id, program)
        const inserts = []

        const add = (entry, markerAt, marker) => {
          const n = nextId++
          entries.set(n, entry)
          inserts.push([markerAt, marker(n, entry.refs.join(', '))])
        }

        for (const statement of program.body) {
          const declaration = statement.type === 'ExportNamedDeclaration' && statement.declaration ? statement.declaration : statement
          try {
            if (declaration.type === 'FunctionDeclaration' && !declaration.async && !declaration.generator && !declaration.typeParameters) {
              const entry = { kind: 'function', ...functionEntry(declaration, scope) }
              add(entry, declaration.body.start + 1, (n, refs) => `"hermes:f${n}";${refs ? ` __hermesRefs(${refs});` : ''}`)
              stats.functions++
            } else if (declaration.type === 'ClassDeclaration') {
              const entry = { kind: 'class', ...classEntry(declaration, scope) }
              add(entry, statement.end, (n, refs) => `\n__hermesClass(${n}, ${refs});`)
              stats.classes++
            } else if (declaration.type === 'VariableDeclaration' && declaration.declarations.length === 1) {
              const declarator = declaration.declarations[0]
              if (declarator.id.type === 'Identifier' && declarator.id.typeAnnotation) {
                const refs = [declarator.id.name]
                const type = translate(declarator.id.typeAnnotation.typeAnnotation, scope, refs)
                add({ kind: 'var', type, refs }, statement.end, (n, r) => `\n__hermesVar(${n}, ${r});`)
                stats.vars++
              }
            }
          } catch (error) {
            if (!(error instanceof Unsupported)) throw error
            stats.skipped.push(`${id.split('/').pop()}: ${declaration.id?.name ?? declaration.type} (${error.message})`)
          }
        }
        if (inserts.length === 0) return null
        inserts.sort((a, b) => b[0] - a[0])
        let output = code
        for (const [at, text] of inserts) output = output.slice(0, at) + text + output.slice(at)
        return { code: output, map: null }
      },
    },

    // Rolldown re-parses renderChunk output as JavaScript, so the Flow annotations go in after that.
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue
        // Typed mode's `Object` class has no defineProperty. Rolldown's CommonJS exports use it, so route
        // those calls through the untyped global object.
        chunk.code = annotate(chunk.code.replaceAll('\nObject.defineProperty(exports,', '\nglobalThis.Object.defineProperty(exports,'))
      }
    },
  }

  function annotate(code) {
      const typedFunctions = new Map()
      const { program } = parseSync('chunk.js', code)
      const found = [] // { n, entry, names, node, edits }
      const removals = []

      walk(program, (node) => {
        // Statement-level markers: the declaration they describe is the previous sibling.
        const body = node.type === 'Program' || node.type === 'BlockStatement' || node.type === 'StaticBlock' ? node.body : null
        if (body !== null) {
          body.forEach((statement, i) => {
            const call = statement.type === 'ExpressionStatement' && statement.expression.type === 'CallExpression' ? statement.expression : null
            const callee = call?.callee.type === 'Identifier' ? call.callee.name : null
            if (callee !== '__hermesClass' && callee !== '__hermesVar') return
            const n = call.arguments[0].value
            removals.push([statement.start, statement.end])
            found.push({ n, entry: entries.get(n), names: call.arguments.slice(1).map((a) => a.name), node: body[i - 1] })
          })
        }
        if (isFunction(node) && node.body.type === 'BlockStatement') {
          const [first, second] = node.body.body
          const directive = first?.type === 'ExpressionStatement' && typeof first.directive === 'string' ? first.directive : null
          if (directive === null || !directive.startsWith('hermes:f')) return
          const n = Number(directive.slice('hermes:f'.length))
          removals.push([first.start, first.end])
          let names = []
          if (second?.type === 'ExpressionStatement' && second.expression.type === 'CallExpression' && second.expression.callee.name === '__hermesRefs') {
            names = second.expression.arguments.map((a) => a.name)
            removals.push([second.start, second.end])
          }
          found.push({ n, entry: entries.get(n), names, node })
        }
      })

      // Classes that made it into the chunk as typed. Drop entries that refer to any other class, until stable.
      let live = found.filter((f) => f.entry !== undefined)
      for (;;) {
        const typedClasses = new Set(live.filter((f) => f.entry.kind === 'class').map((f) => f.names[0]))
        const next = live.filter((f) => {
          const classRefs = f.entry.kind === 'function' ? f.names : f.names.slice(1)
          return classRefs.every((name) => typedClasses.has(name))
        })
        if (next.length === live.length) break
        live = next
      }

      const edits = removals.map(([start, end]) => ({ start, end, text: '' }))
      const insert = (at, text) => edits.push({ start: at, end: at, text })
      const resolve = (type, names) => type.replace(/\u0001(\d+)\u0001/g, (_, i) => names[Number(i)])
      const closeParen = (fn) => code.lastIndexOf(')', fn.body.start)

      const annotateFunction = (fn, types, names) => {
        fn.params.forEach((p, i) => {
          const target = p.type === 'AssignmentPattern' ? p.left : p
          insert(target.end, `: ${resolve(types.params[i], names)}`)
        })
        if (types.returns !== null) insert(closeParen(fn) + 1, `: ${resolve(types.returns, names)}`)
        const seenNames = new Map()
        let newIndex = 0
        walk(fn.body, (node) => {
          if (isFunction(node)) return false
          if (node.type === 'NewExpression') {
            const typeArgs = types.locals.find((l) => l.newIndex === newIndex)
            if (typeArgs !== undefined) insert(node.callee.end, resolve(typeArgs.type, names))
            newIndex++
            return
          }
          if (node.type !== 'VariableDeclarator') return
          if (node.id.type !== 'Identifier') return
          const occurrence = seenNames.get(node.id.name) ?? 0
          seenNames.set(node.id.name, occurrence + 1)
          const local = types.locals.find((l) => l.name === node.id.name && l.occurrence === occurrence)
          if (local !== undefined) insert(node.id.end, `: ${resolve(local.type, names)}`)
        })
      }

      for (const f of live) {
        const { entry, names, node } = f
        if (entry.kind === 'function') {
          annotateFunction(node, entry, names)
          if (node.id) typedFunctions.set(node.id.name, entry)
        } else if (entry.kind === 'var') {
          const declarator = node?.declarations?.find((d) => d.id.name === names[0])
          if (declarator !== undefined) insert(declarator.id.end, `: ${resolve(entry.type, names)}`)
        } else {
          // Rolldown emits top-level classes as `var X = class { ... };`. Typed mode needs a declaration.
          let classNode = node
          if (node.type === 'VariableDeclaration') {
            classNode = node.declarations[0].init
            edits.push({ start: node.start, end: classNode.body.start, text: `class ${names[0]} ` })
            edits.push({ start: classNode.end, end: node.end, text: '' })
          }
          for (const member of classNode.body.body) {
            if (member.type === 'PropertyDefinition') {
              const field = entry.fields.find((x) => x.name === member.key.name)
              if (field !== undefined) insert(member.key.end, `: ${resolve(field.type, names)}`)
            } else if (member.type === 'MethodDefinition') {
              const method = entry.methods.find((x) => x.name === member.key.name && x.kind === member.kind)
              if (method !== undefined) annotateFunction(member.value, method, names)
            }
          }
        }
      }

      edits.sort((a, b) => b.start - a.start || b.end - a.end)
      let output = code
      for (const { start, end, text } of edits) output = output.slice(0, start) + text + output.slice(end)
      if (log) {
        console.error(`[hermes-types] typed: ${live.length}/${found.length} markers, functions ${stats.functions}, classes ${stats.classes}, vars ${stats.vars}`)
        for (const skip of stats.skipped) console.error(`[hermes-types] untyped: ${skip}`)
      }
      return guardExports(output, typedFunctions)
  }

  // Hermes does not check the arguments of a typed function called from untyped code. An untyped
  // wrapper makes the compiler insert checked casts, which are exact for primitives only: a plain JS
  // array or object passes the "is an object" check and is then read as a typed layout.
  function guardExports(code, typedFunctions) {
    const primitive = /^(number|string|boolean|void|bigint|any|mixed)$/
    const wrappers = []
    const guarded = code.replace(/get: function\(\) \{\s*return (\w+);\s*\}/g, (match, local) => {
      const entry = typedFunctions.get(local)
      if (entry === undefined) return match
      const bad = entry.params.find((type) => !primitive.test(type))
      if (bad !== undefined) throw new Error(`[hermes-types] ${local} is exported from the typed unit but takes ${bad}; untyped callers can only pass primitives safely.`)
      const params = entry.params.map((_, i) => `a${i}`).join(', ')
      wrappers.push(`const ${local}$checked = function (${params}) { return ${local}(${params}); };`)
      return `get: function() { return ${local}$checked; }`
    })
    if (wrappers.length === 0) return code
    const at = guarded.indexOf('\nglobalThis.Object.defineProperty(exports,')
    const insertAt = at < 0 ? guarded.length : at
    return guarded.slice(0, insertAt) + '\n' + wrappers.join('\n') + guarded.slice(insertAt)
  }
}
