import { ScopeTracker, walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin } from 'rolldown'
import { parseSync, type ESTree } from 'rolldown/utils'
import { inlineTextCss, viewCss, type TypographyProps } from 'react-nitro-renderer/web/css'

type Kind = 'view' | 'content' | 'text'

const exported: Record<string, Kind> = { View: 'view', ScrollViewContent: 'content', Text: 'text' }
const classNames: Record<Kind, string> = { view: 'rn', content: 'rn rn-scroll-content', text: 'rn rn-text' }
const typographyProps = new Set(['color', 'fontSize', 'fontWeight', 'lineHeight', 'textAlign', 'numberOfLines', 'ellipsizeMode', 'font'])

type Static = { ok: true; value: unknown } | { ok: false }

/** Evaluates literal JSON-like expressions, so styles that never change can be converted at build time. */
function evaluate(node: ESTree.Expression): Static {
  switch (node.type) {
    case 'Literal':
      return typeof node.value === 'string' || typeof node.value === 'number' || typeof node.value === 'boolean' ? { ok: true, value: node.value } : { ok: false }
    case 'UnaryExpression': {
      if (node.operator !== '-' || node.argument.type !== 'Literal' || typeof node.argument.value !== 'number') return { ok: false }
      return { ok: true, value: -node.argument.value }
    }
    case 'TemplateLiteral':
      return node.expressions.length === 0 && node.quasis.length === 1 ? { ok: true, value: node.quasis[0]?.value.cooked ?? '' } : { ok: false }
    case 'TSAsExpression':
    case 'TSSatisfiesExpression':
      return evaluate(node.expression)
    case 'ArrayExpression': {
      const values: unknown[] = []
      for (const element of node.elements) {
        if (element === null || element.type === 'SpreadElement') return { ok: false }
        const result = evaluate(element)
        if (result.ok === false) return result
        values.push(result.value)
      }
      return { ok: true, value: values }
    }
    case 'ObjectExpression': {
      const value: Record<string, unknown> = {}
      for (const property of node.properties) {
        if (property.type !== 'Property' || property.computed || property.kind !== 'init' || property.method) return { ok: false }
        let key: string
        if (property.key.type === 'Identifier') key = property.key.name
        else if (property.key.type === 'Literal' && typeof property.key.value === 'string') key = property.key.value
        else return { ok: false }
        const result = evaluate(property.value)
        if (result.ok === false) return result
        value[key] = result.value
      }
      return { ok: true, value: value }
    }
    default:
      return { ok: false }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Array.isArray(value) === false
}

/** Reads typography values that `inlineTextCss` accepts, rejecting anything it would not. */
function typographyOf(values: Record<string, unknown>): TypographyProps | undefined {
  const typography: TypographyProps = {}
  for (const [name, value] of Object.entries(values)) {
    if (name === 'color' && (typeof value === 'string' || typeof value === 'number')) typography.color = value
    else if (name === 'fontSize' && typeof value === 'number') typography.fontSize = value
    else if (name === 'lineHeight' && typeof value === 'number') typography.lineHeight = value
    else if (name === 'numberOfLines' && typeof value === 'number') typography.numberOfLines = value
    else if (name === 'font' && typeof value === 'string') typography.font = value
    else if (name === 'fontWeight' && (value === 'regular' || value === 'medium' || value === 'semibold' || value === 'bold')) typography.fontWeight = value
    else if (name === 'textAlign' && (value === 'start' || value === 'center' || value === 'end')) typography.textAlign = value
    else if (name === 'ellipsizeMode' && (value === 'tail' || value === 'clip')) typography.ellipsizeMode = value
    else return undefined
  }
  return typography
}

/**
 * Compiles `<View>`, `<ScrollViewContent>` and `<Text>` elements that only set layout, style and typography into
 * plain host elements, removing a component per element. Styles that are literals are converted at build time.
 * Elements with refs, gestures, interaction changes or spread props keep the component.
 */
export function inlineHostComponents(): Plugin {
  return {
    name: 'react-nitro-inline-host-components',
    transform: {
      filter: { code: 'react-nitro-renderer', moduleType: ['jsx', 'tsx'] },
      handler(code, id, meta) {
        if (id.includes('/node_modules/')) return null
        const lang = meta.moduleType === 'tsx' ? 'tsx' : 'jsx'
        const { program } = parseSync(id, code, { lang: lang })
        const names = new Map<string, Kind>()
        let lastImportEnd = 0
        for (const statement of program.body) {
          if (statement.type !== 'ImportDeclaration') continue
          lastImportEnd = Math.max(lastImportEnd, statement.end)
          if (statement.source.value !== 'react-nitro-renderer' || statement.importKind === 'type') continue
          for (const specifier of statement.specifiers) {
            if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type' || specifier.imported.type !== 'Identifier') continue
            const kind = exported[specifier.imported.name]
            if (kind !== undefined) names.set(specifier.local.name, kind)
          }
        }
        if (names.size === 0) return null

        const output = new RolldownMagicString(code)
        const scopes = new ScopeTracker({ preserveExitedScopes: true })
        walk(program, { scopeTracker: scopes })
        scopes.freeze()
        const constants: string[] = []
        let usesViewHelper = false
        let usesTextHelper = false
        let usesMergeHelper = false

        walk(program, {
          scopeTracker: scopes,
          enter(node) {
            if (node.type !== 'JSXElement') return
            const opening = node.openingElement
            if (opening.name.type !== 'JSXIdentifier') return
            const kind = names.get(opening.name.name)
            if (kind === undefined || scopes.getDeclaration(opening.name.name)?.type !== 'Import') return
            const expressions = new Map<string, ESTree.Expression>()
            const keySources: string[] = []
            for (const attribute of opening.attributes) {
              if (attribute.type !== 'JSXAttribute' || attribute.name.type !== 'JSXIdentifier') return
              const name = attribute.name.name
              const value = attribute.value
              if (name === 'key') {
                keySources.push(code.slice(attribute.start, attribute.end))
                continue
              }
              const allowed = name === 'layout' || name === 'style' || (kind === 'text' && typographyProps.has(name))
              if (allowed === false || value === null) return
              if (value.type === 'Literal') {
                if (typeof value.value !== 'string') return
                expressions.set(name, value)
              } else if (value.type === 'JSXExpressionContainer' && value.expression.type !== 'JSXEmptyExpression') {
                expressions.set(name, value.expression)
              } else {
                return
              }
            }
            const source = (expression: ESTree.Expression | undefined) => expression === undefined ? 'undefined' : code.slice(expression.start, expression.end)
            const layout = expressions.get('layout')
            const style = expressions.get('style')
            const staticOf = (expression: ESTree.Expression | undefined): Static => expression === undefined ? { ok: true, value: undefined } : evaluate(expression)
            const layoutValue = staticOf(layout)
            const styleValue = staticOf(style)
            const typographyStatic: Record<string, unknown> = {}
            let typographyIsStatic = true
            for (const [name, expression] of expressions) {
              if (typographyProps.has(name) === false) continue
              const result = evaluate(expression)
              if (result.ok === false) {
                typographyIsStatic = false
                break
              }
              typographyStatic[name] = result.value
            }
            const asProps = (result: Static) => result.ok && (result.value === undefined || isRecord(result.value)) ? { ok: true as const, value: result.value === undefined ? undefined : result.value } : undefined
            const staticLayout = asProps(layoutValue)
            const staticStyle = asProps(styleValue)
            const hoist = (css: unknown) => {
              const name = `__rnCss${constants.length}`
              constants.push(`const ${name} = ${JSON.stringify(css)};`)
              return name
            }
            let styleSource: string | undefined
            try {
              if (kind === 'text') {
                const typography = typographyIsStatic ? typographyOf(typographyStatic) : undefined
                if (staticLayout !== undefined && staticStyle !== undefined && typography !== undefined) {
                  styleSource = hoist(inlineTextCss(staticLayout.value, staticStyle.value, typography))
                }
              } else if (staticLayout !== undefined && staticStyle !== undefined) {
                styleSource = hoist(viewCss(staticLayout.value, staticStyle.value))
              } else if (staticLayout !== undefined) {
                usesMergeHelper = true
                styleSource = `__rnMergeCss(${hoist(viewCss(staticLayout.value, undefined))}, undefined, ${source(style)})`
              } else if (staticStyle !== undefined) {
                usesMergeHelper = true
                styleSource = `__rnMergeCss(${hoist(viewCss(undefined, staticStyle.value))}, ${source(layout)}, undefined)`
              }
            } catch {
              styleSource = undefined
            }
            if (styleSource === undefined) {
              if (kind === 'text') {
                usesTextHelper = true
                const typography = [...expressions].filter(([name]) => typographyProps.has(name)).map(([name, expression]) => `${name}: ${source(expression)}`)
                styleSource = `__rnTextCss(${source(layout)}, ${source(style)}, { ${typography.join(', ')} })`
              } else {
                usesViewHelper = true
                styleSource = `__rnViewCss(${source(layout)}, ${source(style)})`
              }
            }
            const attributes = [`className=${JSON.stringify(classNames[kind])}`, `style={${styleSource}}`, ...keySources].join(' ')
            output.overwrite(opening.start, opening.end, opening.selfClosing ? `<div ${attributes} />` : `<div ${attributes}>`)
            const closing = node.closingElement
            if (closing !== null) output.overwrite(closing.start, closing.end, '</div>')
          },
        })
        if (output.hasChanged() === false) return null
        const helpers: string[] = []
        if (usesViewHelper) helpers.push('inlineViewCss as __rnViewCss')
        if (usesTextHelper) helpers.push('inlineTextCss as __rnTextCss')
        if (usesMergeHelper) helpers.push('inlineMergeCss as __rnMergeCss')
        const header = [
          helpers.length === 0 ? '' : `import { ${helpers.join(', ')} } from 'react-nitro-renderer/web';`,
          ...constants,
        ].filter((line) => line !== '').join('\n')
        if (header !== '') output.appendLeft(lastImportEnd, `\n${header}\n`)
        return { code: output.toString(), map: output.generateMap({ source: id, includeContent: true, hires: true }).toString() }
      },
    },
  }
}
