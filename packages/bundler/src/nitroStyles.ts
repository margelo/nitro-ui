import { normalizeColor } from 'nitro-ui-renderer/color'
import { ScopeTracker, walk } from 'oxc-walker'
import { RolldownMagicString, type Plugin, type TransformPluginContext } from 'rolldown'
import type { ESTree } from 'rolldown/utils'

const NITRO_CSS_PACKAGE = 'nitro-ui-css'
const NITRO_CSS_RUNTIME = 'nitro-ui-css/runtime'

const STYLE_DEP_NONE = 0
const STYLE_DEP_THEME = 1
const STYLE_DEP_BREAKPOINT = 2
const STYLE_DEP_SAFE_AREA = 4

const LAYOUT_KEYS = new Set<string>([
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'flex',
  'flexDirection',
  'flexWrap',
  'gap',
  'rowGap',
  'columnGap',
  'flexShrink',
  'flexGrow',
  'justifyContent',
  'alignItems',
  'alignSelf',
  'width',
  'height',
  'aspectRatio',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'margin',
  'marginHorizontal',
  'marginVertical',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'padding',
  'paddingTop',
  'paddingBottom',
  'paddingLeft',
  'paddingRight',
  'paddingHorizontal',
  'paddingVertical',
  'overflow',
  'borderWidth',
])

const STYLE_KEYS = new Set<string>([
  'opacity',
  'background',
  'backgroundColor',
  'borderColor',
  'borderRadius',
  'cornerRadius',
  'cornerCurve',
  'maskedCorners',
  'translateX',
  'translateY',
  'translateZ',
  'scale',
  'scaleX',
  'scaleY',
  'rotate',
  'boxShadow',
  'androidBoxShadowRenderer',
  'filter',
  'tintColor',
])

const TEXT_KEYS = new Set<string>([
  'color',
  'fontSize',
  'fontWeight',
  'font',
  'lineHeight',
  'textAlign',
  'ellipsizeMode',
  'numberOfLines',
])

const DIRECT_COLOR_KEYS = new Set<string>([
  'backgroundColor',
  'borderColor',
  'tintColor',
  'color',
])

// Nodes whose statements run one after another, so a leading `;` avoids joining with the previous line.
const STATEMENT_LISTS = new Set<string>([
  'Program',
  'BlockStatement',
  'StaticBlock',
  'SwitchCase',
  'TSModuleBlock',
])

interface HelperNames {
  readonly compiledStyle: string
  readonly checkDynamic: string
  readonly packColor: string
  readonly packBackground: string
  readonly packBoxShadows: string
  readonly packFilters: string
  readonly markDynamicRule: string
}

interface UsedHelpers {
  compiledStyle: boolean
  checkDynamic: boolean
  packColor: boolean
  packBackground: boolean
  packBoxShadows: boolean
  packFilters: boolean
  markDynamicRule: boolean
}

interface ImportBindings {
  readonly defineStyles: Set<string>
  readonly defineThemes: Set<string>
  readonly safeArea: Set<string>
  readonly namespaces: Set<string>
}

interface TextEdit {
  readonly start: number
  readonly end: number
  readonly content: string
}

interface DeclarationContext {
  readonly code: string
  readonly context: TransformPluginContext
  readonly helpers: HelperNames
  readonly usedHelpers: UsedHelpers
  readonly safeAreaStarts: ReadonlySet<number>
  readonly themeParam: string | undefined
  readonly dynamicParams: ReadonlySet<string>
  readonly isDynamicRule: boolean
}

interface DeclarationAnalysis {
  readonly hasBreakpoint: boolean
  readonly hasSafeArea: boolean
  readonly canPreSplit: boolean
  readonly isFullyAnalyzable: boolean
  readonly layout: Map<string, string>
  readonly style: Map<string, string>
  readonly text: Map<string, string>
  readonly inPlaceEdits: TextEdit[]
}

/**
 * Compiles `nitro-ui-css` stylesheets at build time for NitroUI bundles:
 * - Pre-splits static and dynamic rules into frozen `{ layout, style, text }` descriptors.
 * - Pre-packs static CSS color literals into `0xRRGGBBAA` integers.
 * - Lowers CSS aliases (`backgroundColor` -> `background`, `borderRadius` -> `cornerRadius`).
 * - Stamps exact `__deps` bitmasks when all rules are statically analyzable so runtime skips scanning.
 * - Reports unsupported style properties, invalid static colors, reactive values in dynamic rules,
 *   and function theme tokens at build time.
 */
export function nitroStyles(): Plugin {
  return {
    name: 'nitro-styles',
    transform: {
      filter: {
        code: /defineStyles|defineThemes/,
        moduleType: ['js', 'jsx', 'ts', 'tsx'],
      },
      handler(code, _id, meta) {
        const lang = meta.moduleType
        if (lang !== 'js' && lang !== 'jsx' && lang !== 'ts' && lang !== 'tsx') {
          return null
        }

        let program: ESTree.Program
        try {
          program = this.parse(code, { lang: lang })
        } catch {
          // Rolldown parses the module next and reports the syntax error with its source location.
          return null
        }

        const imports = collectImportBindings(program)
        if (
          imports.defineStyles.size === 0 &&
          imports.defineThemes.size === 0 &&
          imports.namespaces.size === 0
        ) {
          return null
        }

        const scopes = new ScopeTracker({ preserveExitedScopes: true })
        const statementStarts = new Set<number>()
        const usedIdentifiers = new Set<string>()
        walk(program, {
          scopeTracker: scopes,
          enter(node, parent) {
            if (node.type === 'Identifier') {
              usedIdentifiers.add(node.name)
            }
            if (
              node.type === 'ExpressionStatement' &&
              parent !== null &&
              STATEMENT_LISTS.has(parent.type)
            ) {
              statementStarts.add(node.start)
            }
          },
        })
        scopes.freeze()

        // Locate every live reference to `safeArea` imported from `nitro-ui-css`, respecting scope shadowing.
        const safeAreaStarts = new Set<number>()
        const defineStylesCalls: ESTree.CallExpression[] = []
        const defineThemesCalls: ESTree.CallExpression[] = []
        walk(program, {
          scopeTracker: scopes,
          enter(node) {
            if (
              node.type === 'Identifier' &&
              imports.safeArea.has(node.name) &&
              scopes.getDeclaration(node.name)?.type === 'Import'
            ) {
              safeAreaStarts.add(node.start)
            } else if (
              node.type === 'MemberExpression' &&
              !node.computed &&
              node.object.type === 'Identifier' &&
              imports.namespaces.has(node.object.name) &&
              scopes.getDeclaration(node.object.name)?.type === 'Import' &&
              node.property.type === 'Identifier' &&
              node.property.name === 'safeArea'
            ) {
              safeAreaStarts.add(node.start)
            } else if (node.type === 'CallExpression') {
              if (isImportCallee(node.callee, imports.defineStyles, imports.namespaces, 'defineStyles', scopes)) {
                defineStylesCalls.push(node)
              } else if (
                isImportCallee(node.callee, imports.defineThemes, imports.namespaces, 'defineThemes', scopes)
              ) {
                defineThemesCalls.push(node)
              }
            }
          },
        })

        for (const call of defineThemesCalls) {
          validateDefineThemesCall(call, this)
        }

        if (defineStylesCalls.length === 0) {
          return null
        }

        const helpers: HelperNames = {
          compiledStyle: allocateIdentifier('__nu_cs', usedIdentifiers),
          checkDynamic: allocateIdentifier('__nu_cd', usedIdentifiers),
          packColor: allocateIdentifier('__nu_pc', usedIdentifiers),
          packBackground: allocateIdentifier('__nu_pb', usedIdentifiers),
          packBoxShadows: allocateIdentifier('__nu_ps', usedIdentifiers),
          packFilters: allocateIdentifier('__nu_pf', usedIdentifiers),
          markDynamicRule: allocateIdentifier('__nu_md', usedIdentifiers),
        }
        const usedHelpers: UsedHelpers = {
          compiledStyle: false,
          checkDynamic: false,
          packColor: false,
          packBackground: false,
          packBoxShadows: false,
          packFilters: false,
          markDynamicRule: false,
        }

        const output = new RolldownMagicString(code)
        for (const call of defineStylesCalls) {
          transformDefineStylesCall(
            call,
            code,
            this,
            output,
            helpers,
            usedHelpers,
            safeAreaStarts,
            statementStarts,
          )
        }

        if (!output.hasChanged()) {
          return null
        }

        const importSpecifiers: string[] = []
        if (usedHelpers.compiledStyle) {
          importSpecifiers.push(`COMPILED_STYLE as ${helpers.compiledStyle}`)
        }
        if (usedHelpers.checkDynamic) {
          importSpecifiers.push(`checkDynamic as ${helpers.checkDynamic}`)
        }
        if (usedHelpers.packColor) {
          importSpecifiers.push(`packColor as ${helpers.packColor}`)
        }
        if (usedHelpers.packBackground) {
          importSpecifiers.push(`packBackground as ${helpers.packBackground}`)
        }
        if (usedHelpers.packBoxShadows) {
          importSpecifiers.push(`packBoxShadows as ${helpers.packBoxShadows}`)
        }
        if (usedHelpers.packFilters) {
          importSpecifiers.push(`packFilters as ${helpers.packFilters}`)
        }
        if (usedHelpers.markDynamicRule) {
          importSpecifiers.push(`markDynamicRule as ${helpers.markDynamicRule}`)
        }

        if (importSpecifiers.length > 0) {
          const insertPos = findImportInsertOffset(program)
          output.appendLeft(
            insertPos,
            `import { ${importSpecifiers.join(', ')} } from '${NITRO_CSS_RUNTIME}';\n`,
          )
        }

        return { code: output }
      },
    },
  }
}

function allocateIdentifier(base: string, used: Set<string>): string {
  let candidate = base
  let suffix = 1
  while (used.has(candidate)) {
    candidate = `${base}_${suffix}`
    suffix += 1
  }
  used.add(candidate)
  return candidate
}

function findImportInsertOffset(program: ESTree.Program): number {
  let offset = 0
  for (const statement of program.body) {
    if (
      statement.type === 'ExpressionStatement' &&
      'directive' in statement &&
      typeof statement.directive === 'string'
    ) {
      offset = statement.end
      continue
    }
    break
  }
  return offset
}

function collectImportBindings(program: ESTree.Program): ImportBindings {
  const bindings: ImportBindings = {
    defineStyles: new Set(),
    defineThemes: new Set(),
    safeArea: new Set(),
    namespaces: new Set(),
  }

  for (const statement of program.body) {
    if (statement.type !== 'ImportDeclaration') continue
    if (statement.importKind === 'type') continue
    if (statement.source.value !== NITRO_CSS_PACKAGE) continue
    for (const specifier of statement.specifiers) {
      if (specifier.type === 'ImportNamespaceSpecifier') {
        bindings.namespaces.add(specifier.local.name)
      } else if (specifier.type === 'ImportSpecifier' && specifier.importKind !== 'type') {
        let importedName: string
        if (specifier.imported.type === 'Identifier') {
          importedName = specifier.imported.name
        } else {
          importedName = specifier.imported.value
        }
        if (importedName === 'defineStyles') {
          bindings.defineStyles.add(specifier.local.name)
        } else if (importedName === 'defineThemes') {
          bindings.defineThemes.add(specifier.local.name)
        } else if (importedName === 'safeArea') {
          bindings.safeArea.add(specifier.local.name)
        }
      }
    }
  }

  return bindings
}

function isImportCallee(
  callee: ESTree.Expression,
  localNames: ReadonlySet<string>,
  namespaces: ReadonlySet<string>,
  exportName: string,
  scopes: ScopeTracker,
): boolean {
  const unwrapped = unwrapExpression(callee)
  if (unwrapped.type === 'Identifier') {
    return localNames.has(unwrapped.name) && scopes.getDeclaration(unwrapped.name)?.type === 'Import'
  }
  if (
    unwrapped.type === 'MemberExpression' &&
    !unwrapped.computed &&
    unwrapped.object.type === 'Identifier' &&
    namespaces.has(unwrapped.object.name) &&
    scopes.getDeclaration(unwrapped.object.name)?.type === 'Import' &&
    unwrapped.property.type === 'Identifier' &&
    unwrapped.property.name === exportName
  ) {
    return true
  }
  return false
}

function unwrapExpression(node: ESTree.Expression): ESTree.Expression {
  let current = node
  while (true) {
    if (current.type === 'ParenthesizedExpression') {
      current = current.expression
    } else if (
      current.type === 'TSAsExpression' ||
      current.type === 'TSSatisfiesExpression' ||
      current.type === 'TSNonNullExpression' ||
      current.type === 'TSTypeAssertion'
    ) {
      current = current.expression
    } else {
      return current
    }
  }
}

function getPropertyKeyName(key: ESTree.PropertyKey): string | undefined {
  if (key.type === 'Identifier') return key.name
  if (key.type === 'Literal' && typeof key.value === 'string') return key.value
  return undefined
}

function getStaticStringValue(node: ESTree.Expression): string | undefined {
  const expr = unwrapExpression(node)
  if (expr.type === 'Literal' && typeof expr.value === 'string') {
    return expr.value
  }
  if (expr.type === 'TemplateLiteral' && expr.expressions.length === 0) {
    const quasi = expr.quasis[0]
    if (quasi !== undefined && quasi.value.cooked !== null) {
      return quasi.value.cooked
    }
  }
  return undefined
}

function containsSafeAreaReference(
  node: ESTree.Node,
  safeAreaStarts: ReadonlySet<number>,
): boolean {
  for (const start of safeAreaStarts) {
    if (start >= node.start && start < node.end) {
      return true
    }
  }
  return false
}

function isSafeAreaExpression(
  node: ESTree.Expression,
  safeAreaStarts: ReadonlySet<number>,
): boolean {
  let current = unwrapExpression(node)
  while (
    current.type === 'CallExpression' &&
    current.callee.type === 'MemberExpression' &&
    !current.callee.computed &&
    current.callee.property.type === 'Identifier' &&
    current.callee.property.name === 'add'
  ) {
    current = unwrapExpression(current.callee.object)
  }
  if (
    current.type === 'MemberExpression' &&
    !current.computed &&
    current.property.type === 'Identifier' &&
    (current.property.name === 'top' ||
      current.property.name === 'right' ||
      current.property.name === 'bottom' ||
      current.property.name === 'left')
  ) {
    const target = unwrapExpression(current.object)
    return safeAreaStarts.has(target.start)
  }
  return false
}

function isLinearGradientObject(node: ESTree.ObjectExpression): boolean {
  for (const prop of node.properties) {
    if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
    if (getPropertyKeyName(prop.key) !== 'type') continue
    if (getStaticStringValue(prop.value) === 'linear-gradient') {
      return true
    }
  }
  return false
}

function isAstBreakpointMap(key: string, node: ESTree.Expression): boolean {
  const expr = unwrapExpression(node)
  if (expr.type !== 'ObjectExpression') return false
  if (key === 'background' && isLinearGradientObject(expr)) return false
  return true
}

function isThemeMemberAccess(node: ESTree.Expression, themeParam: string | undefined): boolean {
  if (themeParam === undefined) return false
  let current = unwrapExpression(node)
  if (current.type !== 'MemberExpression') return false
  while (current.type === 'MemberExpression') {
    current = unwrapExpression(current.object)
  }
  return current.type === 'Identifier' && current.name === themeParam
}

function isGuaranteedNonReactiveValue(
  key: string,
  node: ESTree.Expression,
  ctx: DeclarationContext,
): boolean {
  const expr = unwrapExpression(node)
  if (containsSafeAreaReference(expr, ctx.safeAreaStarts)) {
    return false
  }
  switch (expr.type) {
    case 'Literal':
    case 'TemplateLiteral':
    case 'UnaryExpression':
    case 'BinaryExpression':
      return true
    case 'ArrayExpression':
      return true
    case 'ObjectExpression':
      return key === 'background' && isLinearGradientObject(expr)
    case 'Identifier':
      return expr.name === 'undefined' || expr.name === 'NaN' || expr.name === 'Infinity'
    case 'ConditionalExpression':
      return (
        isGuaranteedNonReactiveValue(key, expr.consequent, ctx) &&
        isGuaranteedNonReactiveValue(key, expr.alternate, ctx)
      )
    case 'LogicalExpression':
      return (
        isGuaranteedNonReactiveValue(key, expr.left, ctx) &&
        isGuaranteedNonReactiveValue(key, expr.right, ctx)
      )
    default:
      return false
  }
}

function isStaticallyNonReactive(
  key: string,
  node: ESTree.Expression,
  ctx: DeclarationContext,
): boolean {
  if (isGuaranteedNonReactiveValue(key, node, ctx)) {
    return true
  }
  // Dynamic rules forbid breakpoint maps and safeArea by contract; runtime values from params or
  // theme tokens can still be pre-split and validated through `checkDynamic(...)`.
  if (!ctx.isDynamicRule) {
    return false
  }
  const expr = unwrapExpression(node)
  if (containsSafeAreaReference(expr, ctx.safeAreaStarts)) {
    return false
  }
  switch (expr.type) {
    case 'Identifier':
      return ctx.dynamicParams.has(expr.name)
    case 'MemberExpression':
      return isThemeMemberAccess(expr, ctx.themeParam)
    case 'ConditionalExpression':
      return (
        isStaticallyNonReactive(key, expr.consequent, ctx) &&
        isStaticallyNonReactive(key, expr.alternate, ctx)
      )
    case 'LogicalExpression':
      return (
        isStaticallyNonReactive(key, expr.left, ctx) &&
        isStaticallyNonReactive(key, expr.right, ctx)
      )
    default:
      return false
  }
}

function validateDefineThemesCall(
  call: ESTree.CallExpression,
  context: TransformPluginContext,
): void {
  const firstArg = call.arguments[0]
  if (firstArg === undefined || firstArg.type === 'SpreadElement') return
  const config = unwrapExpression(firstArg)
  if (config.type !== 'ObjectExpression') return
  for (const prop of config.properties) {
    if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
    if (getPropertyKeyName(prop.key) !== 'themes') continue
    const themesObj = unwrapExpression(prop.value)
    if (themesObj.type !== 'ObjectExpression') return
    for (const themeProp of themesObj.properties) {
      if (themeProp.type !== 'Property' || themeProp.computed) continue
      const themeName = getPropertyKeyName(themeProp.key)
      if (themeName === undefined) continue
      if (themeProp.method || themeProp.kind !== 'init') {
        context.error(
          `Theme token "${themeName}" cannot be a function. Theme tokens must be static values.`,
          themeProp.start,
        )
      }
      validateStaticThemeNode(themeProp.value, themeName, context)
    }
  }
}

function validateStaticThemeNode(
  node: ESTree.Expression,
  path: string,
  context: TransformPluginContext,
): void {
  const expr = unwrapExpression(node)
  if (expr.type === 'FunctionExpression' || expr.type === 'ArrowFunctionExpression') {
    context.error(
      `Theme token "${path}" cannot be a function. Theme tokens must be static values.`,
      expr.start,
    )
  }
  if (expr.type === 'ArrayExpression') {
    for (const [index, element] of expr.elements.entries()) {
      if (element === null || element.type === 'SpreadElement') continue
      validateStaticThemeNode(element, `${path}[${index}]`, context)
    }
    return
  }
  if (expr.type === 'ObjectExpression') {
    for (const prop of expr.properties) {
      if (prop.type !== 'Property' || prop.computed) continue
      const keyName = getPropertyKeyName(prop.key)
      if (keyName === undefined) continue
      const nextPath = `${path}.${keyName}`
      if (prop.method || prop.kind !== 'init') {
        context.error(
          `Theme token "${nextPath}" cannot be a function. Theme tokens must be static values.`,
          prop.start,
        )
      }
      validateStaticThemeNode(prop.value, nextPath, context)
    }
  }
}

function packColorLiteralOrError(
  key: string,
  node: ESTree.Expression,
  context: TransformPluginContext,
): number | undefined {
  const str = getStaticStringValue(node)
  if (str === undefined) return undefined
  const packed = normalizeColor(str)
  if (packed === null) {
    context.error(`Invalid color "${str}" for "${key}" in defineStyles().`, node.start)
  }
  return packed
}

function collectColorEditsInValue(
  key: string,
  node: ESTree.Expression,
  context: TransformPluginContext,
  edits: TextEdit[],
): void {
  const expr = unwrapExpression(node)

  // Breakpoint map: inspect every breakpoint entry recursively.
  if (expr.type === 'ObjectExpression' && isAstBreakpointMap(key, expr)) {
    for (const prop of expr.properties) {
      if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
      collectColorEditsInValue(key, prop.value, context, edits)
    }
    return
  }

  if (DIRECT_COLOR_KEYS.has(key)) {
    const packed = packColorLiteralOrError(key, expr, context)
    if (packed !== undefined) {
      edits.push({ start: node.start, end: node.end, content: String(packed) })
    }
    return
  }

  if (key === 'background') {
    const packed = packColorLiteralOrError(key, expr, context)
    if (packed !== undefined) {
      edits.push({ start: node.start, end: node.end, content: String(packed) })
      return
    }
    if (expr.type === 'ObjectExpression' && isLinearGradientObject(expr)) {
      for (const prop of expr.properties) {
        if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
        if (getPropertyKeyName(prop.key) !== 'colors') continue
        const colorsArr = unwrapExpression(prop.value)
        if (colorsArr.type !== 'ArrayExpression') continue
        for (const item of colorsArr.elements) {
          if (item === null || item.type === 'SpreadElement') continue
          const itemPacked = packColorLiteralOrError('background.colors', item, context)
          if (itemPacked !== undefined) {
            edits.push({ start: item.start, end: item.end, content: String(itemPacked) })
          }
        }
      }
    }
    return
  }

  if (key === 'boxShadow' && expr.type === 'ArrayExpression') {
    for (const item of expr.elements) {
      if (item === null || item.type === 'SpreadElement') continue
      const shadowObj = unwrapExpression(item)
      if (shadowObj.type !== 'ObjectExpression') continue
      for (const prop of shadowObj.properties) {
        if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
        if (getPropertyKeyName(prop.key) !== 'color') continue
        const colorPacked = packColorLiteralOrError('boxShadow.color', prop.value, context)
        if (colorPacked !== undefined) {
          edits.push({
            start: prop.value.start,
            end: prop.value.end,
            content: String(colorPacked),
          })
        }
      }
    }
    return
  }

  if (key === 'filter' && expr.type === 'ArrayExpression') {
    for (const item of expr.elements) {
      if (item === null || item.type === 'SpreadElement') continue
      const filterObj = unwrapExpression(item)
      if (filterObj.type !== 'ObjectExpression') continue
      for (const prop of filterObj.properties) {
        if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
        if (getPropertyKeyName(prop.key) !== 'dropShadow') continue
        const dropShadowObj = unwrapExpression(prop.value)
        if (dropShadowObj.type !== 'ObjectExpression') continue
        for (const dsProp of dropShadowObj.properties) {
          if (dsProp.type !== 'Property' || dsProp.computed || dsProp.kind !== 'init') continue
          if (getPropertyKeyName(dsProp.key) !== 'color') continue
          const colorPacked = packColorLiteralOrError('filter.dropShadow.color', dsProp.value, context)
          if (colorPacked !== undefined) {
            edits.push({
              start: dsProp.value.start,
              end: dsProp.value.end,
              content: String(colorPacked),
            })
          }
        }
      }
    }
  }
}

function wrapDynamicCheckIfNeeded(
  key: string,
  node: ESTree.Expression,
  formatted: string,
  ctx: DeclarationContext,
): string {
  if (!ctx.isDynamicRule || isGuaranteedNonReactiveValue(key, node, ctx)) {
    return formatted
  }
  ctx.usedHelpers.checkDynamic = true
  return `${ctx.helpers.checkDynamic}(${formatted}, ${JSON.stringify(key)})`
}

function formatPreSplitValue(
  key: string,
  node: ESTree.Expression,
  ctx: DeclarationContext,
): string {
  const expr = unwrapExpression(node)
  const rawSlice = ctx.code.slice(node.start, node.end)
  const checkedSlice = wrapDynamicCheckIfNeeded(key, node, rawSlice, ctx)

  if (DIRECT_COLOR_KEYS.has(key)) {
    const packed = packColorLiteralOrError(key, expr, ctx.context)
    if (packed !== undefined) return String(packed)
    if (expr.type === 'Literal' && typeof expr.value === 'number') return rawSlice
    ctx.usedHelpers.packColor = true
    return `${ctx.helpers.packColor}(${checkedSlice})`
  }

  if (key === 'background') {
    const packed = packColorLiteralOrError(key, expr, ctx.context)
    if (packed !== undefined) return String(packed)
    if (expr.type === 'Literal' && typeof expr.value === 'number') return rawSlice
    if (expr.type === 'ObjectExpression' && isLinearGradientObject(expr)) {
      const subEdits: TextEdit[] = []
      collectColorEditsInValue('background', expr, ctx.context, subEdits)
      const hasNonLiteralColor = gradientHasNonLiteralColor(expr)
      const rewritten = applyEditsToSlice(ctx.code, node.start, node.end, subEdits)
      if (!hasNonLiteralColor) return rewritten
      ctx.usedHelpers.packBackground = true
      return `${ctx.helpers.packBackground}(${rewritten})`
    }
    ctx.usedHelpers.packBackground = true
    return `${ctx.helpers.packBackground}(${checkedSlice})`
  }

  if (key === 'boxShadow') {
    if (expr.type === 'ArrayExpression') {
      const subEdits: TextEdit[] = []
      collectColorEditsInValue('boxShadow', expr, ctx.context, subEdits)
      const rewritten = applyEditsToSlice(ctx.code, node.start, node.end, subEdits)
      if (!boxShadowsHaveNonLiteralColor(expr)) return rewritten
      ctx.usedHelpers.packBoxShadows = true
      return `${ctx.helpers.packBoxShadows}(${rewritten})`
    }
    ctx.usedHelpers.packBoxShadows = true
    return `${ctx.helpers.packBoxShadows}(${checkedSlice})`
  }

  if (key === 'filter') {
    if (expr.type === 'ArrayExpression') {
      const subEdits: TextEdit[] = []
      collectColorEditsInValue('filter', expr, ctx.context, subEdits)
      const rewritten = applyEditsToSlice(ctx.code, node.start, node.end, subEdits)
      if (!filtersHaveNonLiteralColor(expr)) return rewritten
      ctx.usedHelpers.packFilters = true
      return `${ctx.helpers.packFilters}(${rewritten})`
    }
    ctx.usedHelpers.packFilters = true
    return `${ctx.helpers.packFilters}(${checkedSlice})`
  }

  return checkedSlice
}

function gradientHasNonLiteralColor(gradient: ESTree.ObjectExpression): boolean {
  for (const prop of gradient.properties) {
    if (prop.type === 'SpreadElement') return true
    if (prop.computed || prop.kind !== 'init') return true
    if (getPropertyKeyName(prop.key) !== 'colors') continue
    const colors = unwrapExpression(prop.value)
    if (colors.type !== 'ArrayExpression') return true
    for (const item of colors.elements) {
      if (item === null || item.type === 'SpreadElement') return true
      const unwrapped = unwrapExpression(item)
      if (getStaticStringValue(unwrapped) !== undefined) continue
      if (unwrapped.type === 'Literal' && typeof unwrapped.value === 'number') continue
      return true
    }
  }
  return false
}

function boxShadowsHaveNonLiteralColor(arr: ESTree.ArrayExpression): boolean {
  for (const item of arr.elements) {
    if (item === null || item.type === 'SpreadElement') return true
    const shadow = unwrapExpression(item)
    if (shadow.type !== 'ObjectExpression') return true
    for (const prop of shadow.properties) {
      if (prop.type === 'SpreadElement') return true
      if (prop.computed || prop.kind !== 'init') return true
      if (getPropertyKeyName(prop.key) !== 'color') continue
      const unwrapped = unwrapExpression(prop.value)
      if (getStaticStringValue(unwrapped) !== undefined) continue
      if (unwrapped.type === 'Literal' && typeof unwrapped.value === 'number') continue
      return true
    }
  }
  return false
}

function filtersHaveNonLiteralColor(arr: ESTree.ArrayExpression): boolean {
  for (const item of arr.elements) {
    if (item === null || item.type === 'SpreadElement') return true
    const filter = unwrapExpression(item)
    if (filter.type !== 'ObjectExpression') return true
    for (const prop of filter.properties) {
      if (prop.type === 'SpreadElement') return true
      if (prop.computed || prop.kind !== 'init') return true
      if (getPropertyKeyName(prop.key) !== 'dropShadow') continue
      const dropShadow = unwrapExpression(prop.value)
      if (dropShadow.type !== 'ObjectExpression') return true
      for (const dsProp of dropShadow.properties) {
        if (dsProp.type === 'SpreadElement') return true
        if (dsProp.computed || dsProp.kind !== 'init') return true
        if (getPropertyKeyName(dsProp.key) !== 'color') continue
        const unwrapped = unwrapExpression(dsProp.value)
        if (getStaticStringValue(unwrapped) !== undefined) continue
        if (unwrapped.type === 'Literal' && typeof unwrapped.value === 'number') continue
        return true
      }
    }
  }
  return false
}

function applyEditsToSlice(
  code: string,
  sliceStart: number,
  sliceEnd: number,
  edits: readonly TextEdit[],
): string {
  if (edits.length === 0) return code.slice(sliceStart, sliceEnd)
  const sorted = [...edits].sort((left, right) => left.start - right.start)
  let result = ''
  let cursor = sliceStart
  for (const edit of sorted) {
    result += code.slice(cursor, edit.start)
    result += edit.content
    cursor = edit.end
  }
  result += code.slice(cursor, sliceEnd)
  return result
}

function analyzeDeclarationObject(
  obj: ESTree.ObjectExpression,
  ctx: DeclarationContext,
  skipVariantMeta: boolean,
): DeclarationAnalysis {
  const layout = new Map<string, string>()
  const style = new Map<string, string>()
  const text = new Map<string, string>()
  const inPlaceEdits: TextEdit[] = []

  let hasBreakpoint = false
  let hasSafeArea = containsSafeAreaReference(obj, ctx.safeAreaStarts)
  let canPreSplit = !hasSafeArea
  let isFullyAnalyzable = true

  // Check if canonical keys coexist with their CSS aliases in the same object literal so in-place
  // alias lowering never emits duplicate keys in strict mode.
  const presentKeys = new Set<string>()
  for (const prop of obj.properties) {
    if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
    const keyName = getPropertyKeyName(prop.key)
    if (keyName !== undefined) presentKeys.add(keyName)
  }

  for (const prop of obj.properties) {
    if (prop.type === 'SpreadElement') {
      canPreSplit = false
      isFullyAnalyzable = false
      continue
    }
    if (prop.computed || prop.kind !== 'init' || prop.method) {
      canPreSplit = false
      isFullyAnalyzable = false
      continue
    }
    const key = getPropertyKeyName(prop.key)
    if (key === undefined) {
      canPreSplit = false
      isFullyAnalyzable = false
      continue
    }
    if (
      skipVariantMeta &&
      (key === 'variants' || key === 'compoundVariants' || key === 'defaultVariants')
    ) {
      continue
    }

    const isLayout = LAYOUT_KEYS.has(key)
    const isStyle = STYLE_KEYS.has(key)
    const isText = TEXT_KEYS.has(key)
    if (!isLayout && !isStyle && !isText) {
      ctx.context.error(`Unsupported style property "${key}" in defineStyles().`, prop.start)
    }

    const hasPropSafeArea = containsSafeAreaReference(prop.value, ctx.safeAreaStarts)
    if (hasPropSafeArea) {
      if (ctx.isDynamicRule) {
        ctx.context.error(
          `Dynamic style rule property "${key}" cannot return a safeArea token. Move safeArea values to a static or variant rule.`,
          prop.start,
        )
      }
      hasSafeArea = true
      canPreSplit = false
    }

    if (isAstBreakpointMap(key, prop.value)) {
      if (ctx.isDynamicRule) {
        ctx.context.error(
          `Dynamic style rule property "${key}" cannot return a breakpoint map. Move responsive breakpoints to a static or variant rule.`,
          prop.start,
        )
      }
      hasBreakpoint = true
      canPreSplit = false
    } else if (isSafeAreaExpression(prop.value, ctx.safeAreaStarts)) {
      if (ctx.isDynamicRule) {
        ctx.context.error(
          `Dynamic style rule property "${key}" cannot return a safeArea token. Move safeArea values to a static or variant rule.`,
          prop.start,
        )
      }
      hasSafeArea = true
      canPreSplit = false
    } else if (!isStaticallyNonReactive(key, prop.value, ctx)) {
      canPreSplit = false
      isFullyAnalyzable = false
    }

    // Collect in-place edits (alias lowering + static color packing) for non-pre-split output.
    if (key === 'backgroundColor' && !presentKeys.has('background')) {
      if (prop.shorthand) {
        inPlaceEdits.push({
          start: prop.start,
          end: prop.end,
          content: `background: ${ctx.code.slice(prop.value.start, prop.value.end)}`,
        })
      } else {
        inPlaceEdits.push({
          start: prop.key.start,
          end: prop.key.end,
          content: 'background',
        })
        collectColorEditsInValue(key, prop.value, ctx.context, inPlaceEdits)
      }
    } else if (key === 'borderRadius' && !presentKeys.has('cornerRadius')) {
      if (prop.shorthand) {
        inPlaceEdits.push({
          start: prop.start,
          end: prop.end,
          content: `cornerRadius: ${ctx.code.slice(prop.value.start, prop.value.end)}`,
        })
      } else {
        inPlaceEdits.push({
          start: prop.key.start,
          end: prop.key.end,
          content: 'cornerRadius',
        })
      }
    } else {
      collectColorEditsInValue(key, prop.value, ctx.context, inPlaceEdits)
    }
  }

  // Only format pre-split bucket expressions (and mark runtime helpers used) if this object
  // actually qualifies for pre-splitting (variant bases are merged at runtime, never pre-split).
  if (canPreSplit && !skipVariantMeta) {
    for (const prop of obj.properties) {
      if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init' || prop.method) continue
      const key = getPropertyKeyName(prop.key)
      if (key === undefined) continue

      if (LAYOUT_KEYS.has(key)) {
        layout.delete(key)
        const rawValue = ctx.code.slice(prop.value.start, prop.value.end)
        layout.set(key, wrapDynamicCheckIfNeeded(key, prop.value, rawValue, ctx))
      } else if (STYLE_KEYS.has(key)) {
        let targetKey: string
        if (key === 'backgroundColor') {
          targetKey = 'background'
        } else if (key === 'borderRadius') {
          targetKey = 'cornerRadius'
        } else {
          targetKey = key
        }
        style.delete(targetKey)
        style.set(targetKey, formatPreSplitValue(key, prop.value, ctx))
      } else if (TEXT_KEYS.has(key)) {
        text.delete(key)
        text.set(key, formatPreSplitValue(key, prop.value, ctx))
      }
    }
  }

  return {
    hasBreakpoint: hasBreakpoint,
    hasSafeArea: hasSafeArea,
    canPreSplit: canPreSplit,
    isFullyAnalyzable: isFullyAnalyzable,
    layout: layout,
    style: style,
    text: text,
    inPlaceEdits: inPlaceEdits,
  }
}

function formatBucketMap(entries: ReadonlyMap<string, string>): string {
  const parts: string[] = []
  for (const [key, value] of entries) {
    parts.push(`${key}: ${value}`)
  }
  return `{ ${parts.join(', ')} }`
}

function buildPreSplitDescriptor(
  analysis: DeclarationAnalysis,
  helpers: HelperNames,
  usedHelpers: UsedHelpers,
): string {
  usedHelpers.compiledStyle = true
  const fields: string[] = [`[${helpers.compiledStyle}]: true`]
  if (analysis.layout.size > 0) {
    fields.push(`layout: Object.freeze(${formatBucketMap(analysis.layout)})`)
  }
  if (analysis.style.size > 0) {
    fields.push(`style: Object.freeze(${formatBucketMap(analysis.style)})`)
  }
  if (analysis.text.size > 0) {
    fields.push(`text: Object.freeze(${formatBucketMap(analysis.text)})`)
  }
  return `Object.freeze({ ${fields.join(', ')} })`
}

function extractSingleReturnedObject(
  fn: ESTree.ArrowFunctionExpression | ESTree.Function,
): { readonly object: ESTree.ObjectExpression; readonly isExpressionBody: boolean } | undefined {
  if (fn.type === 'ArrowFunctionExpression' && fn.expression && fn.body.type !== 'BlockStatement') {
    const expr = unwrapExpression(fn.body)
    if (expr.type === 'ObjectExpression') {
      return { object: expr, isExpressionBody: true }
    }
    return undefined
  }
  if (fn.body !== null && fn.body.type === 'BlockStatement' && fn.body.body.length === 1) {
    const only = fn.body.body[0]
    if (only?.type === 'ReturnStatement' && only.argument !== null && only.argument !== undefined) {
      const expr = unwrapExpression(only.argument)
      if (expr.type === 'ObjectExpression') {
        return { object: expr, isExpressionBody: false }
      }
    }
  }
  return undefined
}

function collectSimpleParamNames(
  params: readonly ESTree.ParamPattern[],
): Set<string> {
  const names = new Set<string>()
  for (const param of params) {
    if (param.type === 'Identifier') {
      names.add(param.name)
    } else if (param.type === 'AssignmentPattern' && param.left.type === 'Identifier') {
      names.add(param.left.name)
    }
  }
  return names
}

function hasVariantsProperty(obj: ESTree.ObjectExpression): boolean {
  for (const prop of obj.properties) {
    if (prop.type === 'Property' && !prop.computed && prop.kind === 'init') {
      if (getPropertyKeyName(prop.key) === 'variants') return true
    }
  }
  return false
}

function analyzeVariantRuleObject(
  obj: ESTree.ObjectExpression,
  ctx: DeclarationContext,
): {
  readonly hasBreakpoint: boolean
  readonly hasSafeArea: boolean
  readonly isFullyAnalyzable: boolean
  readonly inPlaceEdits: TextEdit[]
} {
  const base = analyzeDeclarationObject(obj, ctx, true)
  let hasBreakpoint = base.hasBreakpoint
  let hasSafeArea = base.hasSafeArea
  let isFullyAnalyzable = base.isFullyAnalyzable
  const inPlaceEdits: TextEdit[] = [...base.inPlaceEdits]

  for (const prop of obj.properties) {
    if (prop.type !== 'Property' || prop.computed || prop.kind !== 'init') continue
    const key = getPropertyKeyName(prop.key)
    if (key === 'variants') {
      const variantsObj = unwrapExpression(prop.value)
      if (variantsObj.type !== 'ObjectExpression') {
        isFullyAnalyzable = false
        continue
      }
      for (const groupProp of variantsObj.properties) {
        if (groupProp.type !== 'Property' || groupProp.computed || groupProp.kind !== 'init') {
          isFullyAnalyzable = false
          continue
        }
        const groupObj = unwrapExpression(groupProp.value)
        if (groupObj.type !== 'ObjectExpression') {
          isFullyAnalyzable = false
          continue
        }
        for (const optionProp of groupObj.properties) {
          if (optionProp.type !== 'Property' || optionProp.computed || optionProp.kind !== 'init') {
            isFullyAnalyzable = false
            continue
          }
          const optionObj = unwrapExpression(optionProp.value)
          if (optionObj.type !== 'ObjectExpression') {
            isFullyAnalyzable = false
            continue
          }
          const analyzed = analyzeDeclarationObject(optionObj, ctx, false)
          if (analyzed.hasBreakpoint) hasBreakpoint = true
          if (analyzed.hasSafeArea) hasSafeArea = true
          if (!analyzed.isFullyAnalyzable) isFullyAnalyzable = false
          inPlaceEdits.push(...analyzed.inPlaceEdits)
        }
      }
    } else if (key === 'compoundVariants') {
      const compounds = unwrapExpression(prop.value)
      if (compounds.type !== 'ArrayExpression') {
        isFullyAnalyzable = false
        continue
      }
      for (const item of compounds.elements) {
        if (item === null || item.type === 'SpreadElement') {
          isFullyAnalyzable = false
          continue
        }
        const entry = unwrapExpression(item)
        if (entry.type !== 'ObjectExpression') {
          isFullyAnalyzable = false
          continue
        }
        for (const entryProp of entry.properties) {
          if (entryProp.type !== 'Property' || entryProp.computed || entryProp.kind !== 'init') {
            continue
          }
          if (getPropertyKeyName(entryProp.key) !== 'style') continue
          const styleObj = unwrapExpression(entryProp.value)
          if (styleObj.type !== 'ObjectExpression') {
            isFullyAnalyzable = false
            continue
          }
          const analyzed = analyzeDeclarationObject(styleObj, ctx, false)
          if (analyzed.hasBreakpoint) hasBreakpoint = true
          if (analyzed.hasSafeArea) hasSafeArea = true
          if (!analyzed.isFullyAnalyzable) isFullyAnalyzable = false
          inPlaceEdits.push(...analyzed.inPlaceEdits)
        }
      }
    }
  }

  return {
    hasBreakpoint: hasBreakpoint,
    hasSafeArea: hasSafeArea,
    isFullyAnalyzable: isFullyAnalyzable,
    inPlaceEdits: inPlaceEdits,
  }
}

interface CompiledRuleCandidate {
  readonly keyText: string
  readonly prop: ESTree.ObjectProperty
  readonly staticExpression?: string
  readonly reactiveReplacement?: TextEdit
  readonly inPlaceEdits: TextEdit[]
}

function transformDefineStylesCall(
  call: ESTree.CallExpression,
  code: string,
  context: TransformPluginContext,
  output: RolldownMagicString,
  helpers: HelperNames,
  usedHelpers: UsedHelpers,
  safeAreaStarts: ReadonlySet<number>,
  statementStarts: ReadonlySet<number>,
): void {
  const firstArg = call.arguments[0]
  if (firstArg === undefined || firstArg.type === 'SpreadElement') return
  const source = unwrapExpression(firstArg)

  let isThemeFunction = false
  let themeParam: string | undefined
  let rulesObj: ESTree.ObjectExpression | undefined

  if (source.type === 'ArrowFunctionExpression' || source.type === 'FunctionExpression') {
    isThemeFunction = true
    const firstParam = source.params[0]
    if (firstParam?.type === 'Identifier') {
      themeParam = firstParam.name
    }
    const extracted = extractSingleReturnedObject(source)
    if (extracted !== undefined) {
      rulesObj = extracted.object
    }
  } else if (source.type === 'ObjectExpression') {
    rulesObj = source
  } else {
    return
  }

  if (rulesObj === undefined) {
    // Multi-statement theme factory: still detect safeArea references if present, but stay conservative.
    return
  }

  let deps = isThemeFunction ? STYLE_DEP_THEME : STYLE_DEP_NONE
  let isFullyAnalyzable = true
  let allRulesStaticPreSplit = !isThemeFunction
  const candidates: CompiledRuleCandidate[] = []

  const baseCtx: DeclarationContext = {
    code: code,
    context: context,
    helpers: helpers,
    usedHelpers: usedHelpers,
    safeAreaStarts: safeAreaStarts,
    themeParam: themeParam,
    dynamicParams: new Set(),
    isDynamicRule: false,
  }

  for (const prop of rulesObj.properties) {
    if (prop.type === 'SpreadElement' || prop.computed || prop.kind !== 'init') {
      isFullyAnalyzable = false
      allRulesStaticPreSplit = false
      continue
    }

    const keyText = code.slice(prop.key.start, prop.key.end)
    const ruleValue = unwrapExpression(prop.value)

    if (ruleValue.type === 'ArrowFunctionExpression' || ruleValue.type === 'FunctionExpression') {
      const dynamicParams = collectSimpleParamNames(ruleValue.params)
      let dynamicThemeParam = themeParam
      if (dynamicThemeParam !== undefined && dynamicParams.has(dynamicThemeParam)) {
        dynamicThemeParam = undefined
      }
      const dynCtx: DeclarationContext = {
        ...baseCtx,
        themeParam: dynamicThemeParam,
        dynamicParams: dynamicParams,
        isDynamicRule: true,
      }
      const returned = extractSingleReturnedObject(ruleValue)
      if (returned === undefined) {
        if (containsSafeAreaReference(ruleValue, safeAreaStarts)) {
          context.error(
            'Dynamic style rules cannot return safeArea tokens. Move safeArea values to a static or variant rule.',
            ruleValue.start,
          )
        }
        allRulesStaticPreSplit = false
        continue
      }

      const analyzed = analyzeDeclarationObject(returned.object, dynCtx, false)
      // Dynamic rules forbid breakpoints/safeArea, so even when an expression cannot be pre-split,
      // it never adds StyleDep.Breakpoint or StyleDep.SafeArea to the enclosing stylesheet.

      if (analyzed.canPreSplit) {
        const descriptorCode = buildPreSplitDescriptor(analyzed, helpers, usedHelpers)
        let replacementObj: string
        if (returned.isExpressionBody && ruleValue.body === returned.object) {
          replacementObj = `(${descriptorCode})`
        } else {
          replacementObj = descriptorCode
        }
        const fnHeader = code.slice(ruleValue.start, returned.object.start)
        const fnTrailer = code.slice(returned.object.end, ruleValue.end)
        let fnSource: string
        if (prop.method) {
          fnSource = `function ${fnHeader}${replacementObj}${fnTrailer}`
        } else {
          fnSource = `${fnHeader}${replacementObj}${fnTrailer}`
        }
        let replacementStart = prop.value.start
        let replacementEnd = prop.value.end
        if (prop.method) {
          replacementStart = prop.start
          replacementEnd = prop.end
        }
        candidates.push({
          keyText: keyText,
          prop: prop,
          staticExpression: fnSource,
          reactiveReplacement: {
            start: replacementStart,
            end: replacementEnd,
            content: fnSource,
          },
          inPlaceEdits: [],
        })
      } else {
        allRulesStaticPreSplit = false
        candidates.push({
          keyText: keyText,
          prop: prop,
          inPlaceEdits: analyzed.inPlaceEdits,
        })
      }
      continue
    }

    if (ruleValue.type === 'ObjectExpression') {
      if (hasVariantsProperty(ruleValue)) {
        allRulesStaticPreSplit = false
        const analyzed = analyzeVariantRuleObject(ruleValue, baseCtx)
        if (analyzed.hasBreakpoint) deps |= STYLE_DEP_BREAKPOINT
        if (analyzed.hasSafeArea) deps |= STYLE_DEP_SAFE_AREA
        if (!analyzed.isFullyAnalyzable) isFullyAnalyzable = false
        candidates.push({
          keyText: keyText,
          prop: prop,
          inPlaceEdits: analyzed.inPlaceEdits,
        })
      } else {
        const analyzed = analyzeDeclarationObject(ruleValue, baseCtx, false)
        if (analyzed.hasBreakpoint) deps |= STYLE_DEP_BREAKPOINT
        if (analyzed.hasSafeArea) deps |= STYLE_DEP_SAFE_AREA
        if (!analyzed.isFullyAnalyzable) isFullyAnalyzable = false

        if (analyzed.canPreSplit) {
          const descriptorCode = buildPreSplitDescriptor(analyzed, helpers, usedHelpers)
          candidates.push({
            keyText: keyText,
            prop: prop,
            staticExpression: descriptorCode,
            reactiveReplacement: {
              start: prop.value.start,
              end: prop.value.end,
              content: descriptorCode,
            },
            inPlaceEdits: [],
          })
        } else {
          allRulesStaticPreSplit = false
          candidates.push({
            keyText: keyText,
            prop: prop,
            inPlaceEdits: analyzed.inPlaceEdits,
          })
        }
      }
      continue
    }

    isFullyAnalyzable = false
    allRulesStaticPreSplit = false
  }

  // Fastest path: purely static stylesheet with every rule pre-split into frozen descriptors.
  // Eliminates the runtime defineStyles() call completely.
  if (allRulesStaticPreSplit && isFullyAnalyzable && deps === STYLE_DEP_NONE && call.arguments.length === 1) {
    const entries: string[] = []
    for (const candidate of candidates) {
      if (candidate.staticExpression !== undefined) {
        entries.push(`${candidate.keyText}: ${candidate.staticExpression}`)
      }
    }
    const separator = statementStarts.has(call.start) ? ';' : ''
    output.overwrite(
      call.start,
      call.end,
      `${separator}({ __deps: 0, __static: Object.freeze({ ${entries.join(', ')} }) })`,
    )
    return
  }

  // Reactive or partially-dynamic stylesheet: apply per-rule pre-splitting, alias lowering, and color packing.
  for (const candidate of candidates) {
    if (candidate.reactiveReplacement !== undefined) {
      const ruleValue = unwrapExpression(candidate.prop.value)
      if (ruleValue.type === 'ArrowFunctionExpression' || ruleValue.type === 'FunctionExpression') {
        usedHelpers.markDynamicRule = true
        const wrapped = `${helpers.markDynamicRule}(${candidate.reactiveReplacement.content})`
        let content = wrapped
        if (candidate.prop.method) {
          content = `${candidate.keyText}: ${wrapped}`
        }
        output.overwrite(
          candidate.reactiveReplacement.start,
          candidate.reactiveReplacement.end,
          content,
        )
      } else {
        output.overwrite(
          candidate.reactiveReplacement.start,
          candidate.reactiveReplacement.end,
          candidate.reactiveReplacement.content,
        )
      }
    } else {
      for (const edit of candidate.inPlaceEdits) {
        output.overwrite(edit.start, edit.end, edit.content)
      }
    }
  }

  // Stamp exact precomputedDeps bitmask so runtime skips dependency scanning and knows dynamic-rule deps.
  if (isFullyAnalyzable && call.arguments.length === 1) {
    if (firstArg.end === call.end - 1) {
      output.appendLeft(call.end - 1, `, ${deps}`)
    } else {
      output.overwrite(firstArg.end, call.end - 1, `, ${deps}`)
    }
  }
}
