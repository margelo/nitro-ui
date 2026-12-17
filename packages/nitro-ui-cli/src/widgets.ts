import { cp, mkdir, realpath, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { bundle, type BundleMode } from 'nitro-ui-bundler'
import { bundleReleaseWithOptions } from 'nitro-ui-bundler/release'
import { parseAst } from 'rolldown/parseAst'
import { z } from 'zod'
import { readAppConfig, type AppConfig } from './appConfig'
import { directoryExists, isMissingFile, writeChanged } from './files'
import { discoverModules, type NativeModule } from './nativeModules'
import { packageDirectory } from './packageDirectory'
import { updateXcodeSettings, xcodeEnvFile } from './xcodeSettings'

// Widgets compile their JSX against nitro-ui-widgets, have no React to compile, and run the app's own bundler plugins.
async function widgetBundleOptions(root: string, envFile: string | undefined) {
  const config = await readAppConfig(root)
  return {
    target: 'widget',
    platform: 'ios',
    reactCompiler: false,
    jsxImportSource: 'nitro-ui-widgets',
    appPlugins: { root: root, entries: config.bundler.plugins },
    envFile: envFile,
  } as const
}

const familySchema = z.enum(['small', 'medium', 'large', 'extraLarge', 'accessoryCircular', 'accessoryRectangular', 'accessoryInline'])
/** A string, or translations by locale, such as `{ en: 'Weather', de: 'Wetter' }`. */
const localizedSchema = z.union([z.string(), z.record(z.string().regex(/^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*$/), z.string()).refine((value) => Object.keys(value).length > 0, 'Add at least one translation.')])
export type LocalizedString = z.infer<typeof localizedSchema>

const reservedParameterNames = new Set(['nitroConfiguration', 'title', 'description'])
const swiftKeywords = new Set([
  'as', 'associatedtype', 'break', 'case', 'catch', 'class', 'continue', 'default', 'defer', 'deinit',
  'do', 'else', 'enum', 'extension', 'fallthrough', 'false', 'fileprivate', 'for', 'func', 'guard',
  'if', 'import', 'in', 'init', 'inout', 'internal', 'is', 'let', 'nil', 'open', 'operator', 'private',
  'protocol', 'public', 'repeat', 'rethrows', 'return', 'self', 'Self', 'static', 'struct', 'subscript',
  'super', 'switch', 'throw', 'throws', 'true', 'try', 'typealias', 'var', 'where', 'while',
])

function swiftIdentifier(name: string): string {
  if (swiftKeywords.has(name)) return `\`${name}\``
  return name
}

const colorSchema = z.union([
  z.string().min(1),
  z.object({
    light: z.string().min(1),
    dark: z.string().min(1),
  }),
])
export type WidgetColorLiteral = z.infer<typeof colorSchema>

function serializeColorLiteral(color: WidgetColorLiteral): string {
  if (typeof color === 'string') return color
  return `dynamic:${color.light}|${color.dark}`
}

const gradientSchema = z.object({
  colors: z.array(colorSchema).min(1),
  stops: z.array(z.number()).optional(),
  kind: z.enum(['linear', 'radial', 'angular']).optional(),
  direction: z.enum(['vertical', 'horizontal', 'diagonal']).optional(),
})

const recommendationSchema = z.object({
  description: localizedSchema,
  configuration: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])),
})

const parameterSchema = z.object({
  name: z.string()
    .regex(/^[a-z][A-Za-z0-9]*$/, 'Parameter names must be lowerCamelCase identifiers.')
    .refine((name) => reservedParameterNames.has(name) === false, 'Parameter name is reserved by the generated widget intent.'),
  title: localizedSchema,
  type: z.enum(['string', 'number', 'boolean', 'date', 'url', 'enum', 'enumArray', 'dynamic', 'entity', 'contact', 'location', 'file']),
  default: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]).optional(),
  options: z.array(z.object({ value: z.string().min(1), title: localizedSchema })).min(1).optional(),
}).superRefine((parameter, context) => {
  const issue = (message: string) => context.addIssue({ code: 'custom', message: `Parameter ${parameter.name}: ${message}` })
  if (parameter.type === 'enum' || parameter.type === 'enumArray') {
    if (parameter.options === undefined) return issue(`an ${parameter.type} needs options.`)
    const values = parameter.options.map((option) => option.value)
    if (new Set(values).size !== values.length) issue('option values must be unique.')
    if (parameter.default === undefined) return
    if (parameter.type === 'enum') {
      if (typeof parameter.default !== 'string' || values.includes(parameter.default) === false) issue('default must be one of the option values.')
    } else {
      if (Array.isArray(parameter.default) === false || parameter.default.some((item) => values.includes(item) === false)) {
        issue('default must be an array of option values.')
      }
    }
    return
  }
  if (parameter.options !== undefined) issue('only enum and enumArray parameters take options.')
  const runtimeManaged = parameter.type === 'dynamic' || parameter.type === 'entity' || parameter.type === 'contact' || parameter.type === 'location' || parameter.type === 'file'
  if (runtimeManaged && parameter.default !== undefined) issue(`defaults are not supported for ${parameter.type} parameters.`)
  if (parameter.default === undefined || runtimeManaged) return
  if (parameter.type === 'date' || parameter.type === 'url') {
    if (typeof parameter.default !== 'string') issue(`default must be a string for ${parameter.type}.`)
    return
  }
  if (typeof parameter.default !== parameter.type) issue(`default must be a ${parameter.type}.`)
})
export type WidgetParameter = z.infer<typeof parameterSchema>

const declarationSchema = z.object({
  kind: z.string().regex(/^[A-Za-z0-9._-]+$/).regex(/[A-Za-z0-9]/, 'Widget kind must contain a letter or digit.'),
  displayName: localizedSchema,
  description: localizedSchema,
  families: z.array(familySchema).min(1),
  background: colorSchema.optional(),
  backgroundGradient: gradientSchema.optional(),
  contentMarginsDisabled: z.boolean().optional(),
  containerBackgroundRemovable: z.boolean().optional(),
  push: z.boolean().optional(),
  /** Settings the user edits with Edit Widget, on iOS 17 and later. */
  parameters: z.array(parameterSchema).optional(),
  recommendations: z.array(recommendationSchema).optional(),
}).superRefine((declaration, context) => {
  const names = (declaration.parameters ?? []).map((parameter) => parameter.name)
  if (new Set(names).size !== names.length) context.addIssue({ code: 'custom', message: 'Parameter names must be unique.' })
})

export type WidgetDeclaration = z.infer<typeof declarationSchema>

const controlDeclarationSchema = z.object({
  kind: z.string().regex(/^[A-Za-z0-9._-]+$/).regex(/[A-Za-z0-9]/, 'Control kind must contain a letter or digit.'),
  displayName: localizedSchema,
  description: localizedSchema.optional(),
  type: z.enum(['button', 'toggle']),
  /** The SF Symbol the control shows until its JavaScript runs, and in the controls gallery. */
  icon: z.string().min(1),
  tint: colorSchema.optional(),
  parameters: z.array(parameterSchema).optional(),
  promptsForUserConfiguration: z.boolean().optional(),
  push: z.boolean().optional(),
}).superRefine((declaration, context) => {
  const names = (declaration.parameters ?? []).map((parameter) => parameter.name)
  if (new Set(names).size !== names.length) context.addIssue({ code: 'custom', message: 'Control parameter names must be unique.' })
})

export type ControlDeclaration = z.infer<typeof controlDeclarationSchema>
export type WidgetFamilyName = z.infer<typeof familySchema>

/** The app's `*.widget.tsx` files, sorted so generated code is stable. */
export async function findWidgetFiles(root: string, directory: string): Promise<string[]> {
  const glob = new Bun.Glob('**/*.widget.tsx')
  const files: string[] = []
  const widgetsDirectory = resolve(root, directory)
  try {
    for await (const path of glob.scan({ cwd: widgetsDirectory, absolute: true })) files.push(path)
  } catch (error) {
    if (isMissingFile(error)) return []
    throw error
  }
  return files.sort()
}

// Widget metadata is read from the syntax tree, so prepare never runs widget code, which may
// import Nitro modules that only load inside a runtime.
const literalSchema = z.object({ type: z.literal('Literal'), value: z.unknown() })
const unarySchema = z.object({
  type: z.literal('UnaryExpression'),
  operator: z.enum(['-', '+']),
  argument: z.unknown(),
})
const arraySchema = z.object({ type: z.literal('ArrayExpression'), elements: z.array(z.unknown()) })
const wrapperSchema = z.object({ type: z.enum(['TSAsExpression', 'TSSatisfiesExpression', 'ParenthesizedExpression']), expression: z.unknown() })
const keySchema = z.union([
  z.object({ type: z.literal('Identifier'), name: z.string() }),
  z.object({ type: z.literal('Literal'), value: z.string() }),
])
const propertySchema = z.object({ type: z.literal('Property'), computed: z.literal(false), key: keySchema, value: z.unknown() })
const exportDefaultSchema = z.object({
  type: z.literal('ExportDefaultDeclaration'),
  declaration: z.unknown(),
})
const defineCallSchema = z.object({
  type: z.literal('CallExpression'),
  callee: z.object({ type: z.literal('Identifier'), name: z.string() }),
  arguments: z.tuple([z.unknown()]),
})
const objectExpressionSchema = z.object({
  type: z.literal('ObjectExpression'),
  properties: z.array(z.unknown()),
})
const spreadElementSchema = z.object({ type: z.literal('SpreadElement') })
const computedPropertySchema = z.object({ type: z.literal('Property'), computed: z.literal(true) })
const programSchema = z.object({ body: z.array(z.unknown()) })
const metadataKeys = new Set([
  'kind',
  'displayName',
  'description',
  'families',
  'background',
  'backgroundGradient',
  'contentMarginsDisabled',
  'containerBackgroundRemovable',
  'push',
  'parameters',
  'recommendations',
])
const controlMetadataKeys = new Set(['kind', 'displayName', 'description', 'type', 'icon', 'tint', 'parameters', 'promptsForUserConfiguration', 'push'])
const objectSchema = z.object({ type: z.literal('ObjectExpression'), properties: z.array(z.unknown()) })

function unwrap(node: unknown): unknown {
  const wrapper = wrapperSchema.safeParse(node)
  if (wrapper.success) return unwrap(wrapper.data.expression)
  return node
}

function literalValue(node: unknown): unknown {
  const value = unwrap(node)
  const literal = literalSchema.safeParse(value)
  if (literal.success) return literal.data.value
  const unary = unarySchema.safeParse(value)
  if (unary.success) {
    const operand = literalValue(unary.data.argument)
    if (typeof operand === 'number') {
      if (unary.data.operator === '-') return -operand
      return operand
    }
    return undefined
  }
  const array = arraySchema.safeParse(value)
  if (array.success) {
    const items: unknown[] = []
    for (const element of array.data.elements) {
      const item = literalValue(element)
      if (item === undefined) return undefined
      items.push(item)
    }
    return items
  }
  const object = objectSchema.safeParse(value)
  if (object.success) {
    const result: Record<string, unknown> = {}
    for (const node of object.data.properties) {
      const property = propertySchema.safeParse(node)
      if (property.success === false) return undefined
      const key = property.data.key.type === 'Identifier' ? property.data.key.name : property.data.key.value
      const item = literalValue(property.data.value)
      if (item === undefined) return undefined
      result[key] = item
    }
    return result
  }
  return undefined
}

/** Reads the literal metadata of the file's `export default <callee>({ ... })`. */
async function readMetadata(file: string, callee: string, keys: Set<string>): Promise<Record<string, unknown>> {
  const source = await Bun.file(file).text()
  const lang = file.endsWith('.tsx') ? 'tsx' : 'ts'
  const program = programSchema.parse(parseAst(source, { lang: lang }, file))
  let options: z.infer<typeof objectExpressionSchema> | undefined
  for (const statement of program.body) {
    const exported = exportDefaultSchema.safeParse(statement)
    if (exported.success === false) continue
    const call = defineCallSchema.safeParse(unwrap(exported.data.declaration))
    if (call.success === false || call.data.callee.name !== callee) continue
    const parsedOptions = objectExpressionSchema.safeParse(unwrap(call.data.arguments[0]))
    if (parsedOptions.success) {
      options = parsedOptions.data
      break
    }
  }
  if (options === undefined) {
    throw new Error(`${file} must use \`export default ${callee}({ ... })\`.`)
  }
  const metadata: Record<string, unknown> = {}
  for (const node of options.properties) {
    if (spreadElementSchema.safeParse(node).success) {
      throw new Error(`${file}: write widget metadata properties directly instead of using object spread, so nitro-ui prepare can read them without running the widget.`)
    }
    if (computedPropertySchema.safeParse(node).success) {
      throw new Error(`${file}: write widget metadata property names as static keys, so nitro-ui prepare can read them without running the widget.`)
    }
    const property = propertySchema.safeParse(node)
    if (property.success === false) continue
    let key: string
    if (property.data.key.type === 'Identifier') {
      key = property.data.key.name
    } else {
      key = property.data.key.value
    }
    if (keys.has(key) === false) continue
    const value = literalValue(property.data.value)
    if (value === undefined) throw new Error(`${file}: write \`${key}\` as a literal, so nitro-ui prepare can read it without running the file.`)
    metadata[key] = value
  }
  return metadata
}

async function readDeclaration(file: string): Promise<WidgetDeclaration> {
  const metadata = await readMetadata(file, 'defineWidget', metadataKeys)
  const parsed = declarationSchema.safeParse(metadata)
  if (parsed.success === false) throw new Error(`${file}: ${parsed.error.message}`)
  return parsed.data
}

/** Reads each widget's `defineWidget` metadata, which WidgetKit needs at build time. */
export async function readWidgetDeclarations(files: string[]): Promise<WidgetDeclaration[]> {
  const declarations: WidgetDeclaration[] = []
  const kinds = new Set<string>()
  const typeNames = new Set<string>()
  for (const file of files) {
    const declaration = await readDeclaration(file)
    if (kinds.has(declaration.kind)) throw new Error(`Two widgets use the kind "${declaration.kind}". Each kind must be unique.`)
    kinds.add(declaration.kind)
    const typeName = swiftTypeName(declaration.kind)
    if (typeNames.has(typeName)) {
      throw new Error(`Widget kind "${declaration.kind}" conflicts with another widget's generated Swift type "${typeName}".`)
    }
    typeNames.add(typeName)
    declarations.push(declaration)
  }
  return declarations
}

/** The app's `*.activity.tsx` files, which declare Live Activities, sorted so generated code is stable. */
export async function findActivityFiles(root: string, directory: string): Promise<string[]> {
  const glob = new Bun.Glob('**/*.activity.tsx')
  const files: string[] = []
  try {
    for await (const path of glob.scan({ cwd: resolve(root, directory), absolute: true })) files.push(path)
  } catch (error) {
    if (isMissingFile(error)) return []
    throw error
  }
  return files.sort()
}

/** The app's `*.control.ts` files, which declare Control Center controls, sorted so generated code is stable. */
export async function findControlFiles(root: string, directory: string): Promise<string[]> {
  const glob = new Bun.Glob('**/*.control.{ts,tsx}')
  const files: string[] = []
  try {
    for await (const path of glob.scan({ cwd: resolve(root, directory), absolute: true })) files.push(path)
  } catch (error) {
    if (isMissingFile(error)) return []
    throw error
  }
  return files.sort()
}

/** Reads each control's `defineControl` metadata, which iOS needs at build time. */
export async function readControlDeclarations(files: string[], widgets: WidgetDeclaration[]): Promise<ControlDeclaration[]> {
  const declarations: ControlDeclaration[] = []
  const kinds = new Set(widgets.map((widget) => widget.kind))
  const typeNames = new Set(widgets.map((widget) => swiftTypeName(widget.kind)))
  for (const file of files) {
    const parsed = controlDeclarationSchema.safeParse(await readMetadata(file, 'defineControl', controlMetadataKeys))
    if (parsed.success === false) throw new Error(`${file}: ${parsed.error.message}`)
    const declaration = parsed.data
    if (kinds.has(declaration.kind)) throw new Error(`Two widgets or controls use the kind "${declaration.kind}". Each kind must be unique.`)
    kinds.add(declaration.kind)
    const typeName = swiftControlTypeName(declaration.kind)
    if (typeNames.has(typeName)) throw new Error(`Control kind "${declaration.kind}" conflicts with another generated Swift type "${typeName}".`)
    typeNames.add(typeName)
    declarations.push(declaration)
  }
  return declarations
}

/** Writes the widget bundle's entry, which registers every widget, Live Activity and control with the native host. */
async function writeWidgetsEntry(root: string, files: string[], activityFiles: string[], controlFiles: string[]): Promise<string> {
  const config = await readAppConfig(root)
  const options: string[] = []
  if (config.scheme !== undefined) options.push(`scheme: ${JSON.stringify(config.scheme)}`)
  if (activityFiles.length > 0) options.push(`activities: [${activityFiles.map((_, index) => `activity${index}`).join(', ')}]`)
  if (controlFiles.length > 0) options.push(`controls: [${controlFiles.map((_, index) => `control${index}`).join(', ')}]`)
  const imports = [
    ...files.map((file, index) => `import widget${index} from ${JSON.stringify(file)}`),
    ...activityFiles.map((file, index) => `import activity${index} from ${JSON.stringify(file)}`),
    ...controlFiles.map((file, index) => `import control${index} from ${JSON.stringify(file)}`),
  ]
  const list = files.map((_, index) => `widget${index}`).join(', ')
  let optionsArg: string
  if (options.length === 0) {
    optionsArg = ''
  } else {
    optionsArg = `, { ${options.join(', ')} }`
  }
  const source = `// Generated by nitro-ui. Do not edit.
import { registerWidgets } from 'nitro-ui-widgets/register'
${imports.join('\n')}

registerWidgets([${list}]${optionsArg})
`
  const entry = join(root, '.nitro/widgets/index.ts')
  await writeChanged(entry, source)
  return entry
}

/** What `nitro-ui start` passes the dev server so it can hot reload widgets. Empty when the app has none. */
export async function widgetsDevServerArguments(root: string, envFile: string | undefined): Promise<string[]> {
  const config = await readAppConfig(root)
  const files = await findWidgetFiles(root, config.widgets)
  const activityFiles = await findActivityFiles(root, config.widgets)
  const controlFiles = await findControlFiles(root, config.widgets)
  if (files.length === 0 && activityFiles.length === 0 && controlFiles.length === 0) return []
  const entry = await writeWidgetsEntry(root, files, activityFiles, controlFiles)
  const args = [
    '--widgets-entry', entry,
    '--widgets-directory', resolve(root, config.widgets),
    '--widgets-options', JSON.stringify(await widgetBundleOptions(root, envFile)),
  ]
  if (config.scheme !== undefined) args.push('--widgets-scheme', config.scheme)
  return args
}

/**
 * Packages whose native code can't run in an app extension, for example because it uses
 * `UIApplication.shared`, set `"nitroUIAppExtension": false` in package.json.
 */
const appExtensionSchema = z.object({
  name: z.string().min(1).optional(),
  nitroUIAppExtension: z.boolean().optional(),
})

async function appExtensionManifest(directory: string) {
  let manifest: unknown
  try {
    manifest = await Bun.file(join(directory, 'package.json')).json()
  } catch (error) {
    // A package without a manifest doesn't opt out of the app extension.
    if (isMissingFile(error)) return {}
    throw error
  }
  return appExtensionSchema.parse(manifest)
}

/** Framework packages the widget extension links only when the widget bundle reaches them. */
export const optionalWidgetFrameworkModules = [
  { packageName: 'nitro-networking', name: 'NitroUINetworking', namespace: 'networking' },
  { packageName: 'nitro-ui-swiftui', name: 'NitroUISwiftUI', namespace: 'swiftui' },
] as const

export type OptionalWidgetFrameworkModule = (typeof optionalWidgetFrameworkModules)[number]

/** The native code the widget extension links: the app modules and framework packages the widget bundle imports. */
export interface WidgetNativeDependencies {
  modules: NativeModule[]
  frameworkModules: OptionalWidgetFrameworkModule[]
}

async function canonicalPath(path: string): Promise<string | undefined> {
  try {
    return await realpath(path)
  } catch (error) {
    if (isMissingFile(error)) return undefined
    throw error
  }
}

/** The directory of the nearest package.json above each file. */
async function packageDirectories(files: Iterable<string>): Promise<Set<string>> {
  const found = new Map<string, string | undefined>()
  const directories = new Set<string>()
  for (const file of files) {
    const visited: string[] = []
    let directory = dirname(file)
    let result: string | undefined
    for (;;) {
      if (found.has(directory)) {
        result = found.get(directory)
        break
      }
      visited.push(directory)
      if (await Bun.file(join(directory, 'package.json')).exists()) {
        result = directory
        break
      }
      const parent = dirname(directory)
      if (parent === directory) break
      directory = parent
    }
    for (const entry of visited) found.set(entry, result)
    if (result !== undefined) directories.add(result)
  }
  return directories
}

/**
 * Bundles the widgets without writing the result, and reads which Nitro module packages the
 * module graph reaches. Modules the widgets never import stay out of the extension, so the
 * linker can drop their code instead of keeping it alive through registration.
 */
export async function findWidgetNativeDependencies(options: {
  root: string
  frameworkDirectory: string
  files: string[]
  activityFiles: string[]
  controlFiles: string[]
  modules: NativeModule[]
  /** The builds to read. Defaults to both, because the extension links the same packages for Debug and Release. */
  modes?: BundleMode[]
  envFile: string | undefined
}): Promise<WidgetNativeDependencies> {
  const entry = await writeWidgetsEntry(options.root, options.files, options.activityFiles, options.controlFiles)
  // Debug builds ship the development bundle and Release builds the production one, and `__DEV__` can make them
  // import different code. So can the public environment.
  const bundleOptions = await widgetBundleOptions(options.root, options.envFile)
  const paths = new Set<string>()
  for (const mode of options.modes ?? ['development', 'production'] as const) {
    const output = await bundle(entry, undefined, { ...bundleOptions, mode: mode })
    for (const item of output.output) {
      if (item.type !== 'chunk') continue
      for (const id of item.moduleIds) {
        if (id.startsWith('\0')) continue
        const path = await canonicalPath(id)
        if (path !== undefined) paths.add(path)
      }
    }
  }
  function reaches(directory: string): boolean {
    let prefix: string
    if (directory.endsWith(sep)) {
      prefix = directory
    } else {
      prefix = `${directory}${sep}`
    }
    for (const path of paths) {
      if (path.startsWith(prefix)) return true
    }
    return false
  }
  const frameworkModules: OptionalWidgetFrameworkModule[] = []
  for (const module of optionalWidgetFrameworkModules) {
    const directory = await canonicalPath(packageDirectory(module.packageName, options.frameworkDirectory))
    if (directory !== undefined && reaches(directory)) frameworkModules.push(module)
  }
  const reachedModules: NativeModule[] = []
  for (const module of options.modules) {
    const directory = await canonicalPath(module.directory)
    if (directory !== undefined && reaches(directory)) reachedModules.push(module)
  }
  // Every package the bundle reaches, also one that only another package depends on.
  const unavailable = new Set<string>()
  for (const directory of await packageDirectories(paths)) {
    const manifest = await appExtensionManifest(directory)
    if (manifest.nitroUIAppExtension === false) unavailable.add(manifest.name ?? basename(directory))
  }
  if (unavailable.size > 0) {
    throw new Error(`Widgets import ${[...unavailable].sort().join(', ')}, which can't run in an app extension. Move that code out of the widget files and the modules they import.`)
  }
  return {
    modules: reachedModules,
    frameworkModules: frameworkModules,
  }
}

const linkedModulesPath = '.nitro/widgets/linked-modules.json'
const linkedModulesSchema = z.array(z.string())

/** The native packages the extension links, by package name, so a later bundle can check them. */
export function linkedModuleNames(dependencies: WidgetNativeDependencies): string[] {
  const names = [...dependencies.frameworkModules.map((module) => module.packageName), ...dependencies.modules.map((module) => module.wrapper)]
  return names.sort()
}

export async function writeLinkedWidgetModules(root: string, dependencies: WidgetNativeDependencies): Promise<void> {
  await writeChanged(join(root, linkedModulesPath), `${JSON.stringify(linkedModuleNames(dependencies), undefined, 2)}\n`)
}

// prepare decides what the extension links, but widget imports can change before the next build. This reads the build that ships.
async function checkLinkedWidgetModules(root: string, files: string[], activityFiles: string[], controlFiles: string[], mode: BundleMode, envFile: string | undefined): Promise<void> {
  let linked: string[]
  try {
    const contents: unknown = await Bun.file(join(root, linkedModulesPath)).json()
    linked = linkedModulesSchema.parse(contents)
  } catch (error) {
    if (isMissingFile(error)) throw new Error('Run nitro-ui prepare before bundling widgets.')
    throw error
  }
  const frameworkDirectory = resolve(import.meta.dir, '..')
  const modules: NativeModule[] = []
  for (const module of await discoverModules(root, (await readAppConfig(root)).modules)) {
    const header = join(module.directory, 'nitrogen/generated/apple/c++/include', module.name, `${module.name}Autolinking.hpp`)
    if (await Bun.file(header).exists()) modules.push(module)
  }
  const dependencies = await findWidgetNativeDependencies({ root: root, frameworkDirectory: frameworkDirectory, files: files, activityFiles: activityFiles, controlFiles: controlFiles, modules: modules, modes: [mode], envFile: envFile })
  const missing = linkedModuleNames(dependencies).filter((name) => linked.includes(name) === false)
  if (missing.length > 0) {
    const labels: string[] = []
    for (const name of missing) {
      const module = dependencies.modules.find((entry) => entry.wrapper === name)
      if (module === undefined) {
        labels.push(name)
      } else {
        const manifest = await appExtensionManifest(module.directory)
        labels.push(manifest.name ?? name)
      }
    }
    const command = envFile === undefined ? 'nitro-ui prepare' : `nitro-ui prepare --env-file ${envFile}`
    throw new Error(`Widgets now use ${labels.join(', ')}, which the widget extension doesn't link yet. Run ${command}, then build again.`)
  }
}

/** Bundles the widgets for the extension: plain JavaScript in Debug, Hermes bytecode in Release. */
export async function bundleWidgets(options: { root: string; xcode: boolean; release: boolean; output: string | undefined; envFile: string | undefined }): Promise<void> {
  const { root } = options
  const config = await readAppConfig(root)
  const files = await findWidgetFiles(root, config.widgets)
  const activityFiles = await findActivityFiles(root, config.widgets)
  const controlFiles = await findControlFiles(root, config.widgets)
  if (files.length === 0 && activityFiles.length === 0 && controlFiles.length === 0) {
    throw new Error(`No *.widget.tsx, *.activity.tsx or *.control.ts files in ${join(root, config.widgets)}.`)
  }
  let release: boolean
  let destination: string
  let envFile = options.envFile
  if (options.xcode) {
    const directory = process.env.TARGET_BUILD_DIR
    const resources = process.env.UNLOCALIZED_RESOURCES_FOLDER_PATH
    if (directory === undefined || resources === undefined) throw new Error('The --xcode option requires an Xcode build environment.')
    envFile ??= xcodeEnvFile(process.env)
    await updateXcodeSettings(root, envFile, process.env)
    release = process.env.CONFIGURATION !== 'Debug'
    destination = join(directory, resources, release ? 'widgets.hbc' : 'widgets.js')
  } else {
    if (options.output === undefined) throw new Error('Specify --output or --xcode.')
    release = options.release
    destination = resolve(root, options.output)
  }
  await checkLinkedWidgetModules(root, files, activityFiles, controlFiles, release ? 'production' : 'development', envFile)
  const entry = await writeWidgetsEntry(root, files, activityFiles, controlFiles)
  if (release) {
    await bundleReleaseWithOptions(entry, destination, await widgetBundleOptions(root, envFile))
  } else {
    await bundle(entry, destination, await widgetBundleOptions(root, envFile))
  }
  if (options.xcode) await copyWidgetResources(root, dirname(destination))
}

/** Copies `widgets/assets` and the fonts app.json lists into the extension, where `Image` and `fontFamily` find them. */
async function copyWidgetResources(root: string, resources: string): Promise<void> {
  const config = await readAppConfig(root)
  const assets = join(root, config.widgets, 'assets')
  const destination = join(resources, 'NitroWidgetAssets')
  await rm(destination, { recursive: true, force: true })
  if (await directoryExists(assets)) await cp(assets, destination, { recursive: true })
  const fontsDestination = join(resources, 'NitroWidgetFonts')
  await rm(fontsDestination, { recursive: true, force: true })
  if (config.fonts.length > 0) {
    await mkdir(fontsDestination, { recursive: true })
    for (const font of config.fonts) await cp(resolve(root, font), join(fontsDestination, basename(font)))
  }
}

const swiftFamilies: Record<WidgetFamilyName, string> = {
  small: '.systemSmall',
  medium: '.systemMedium',
  large: '.systemLarge',
  extraLarge: '.systemExtraLarge',
  accessoryCircular: '.accessoryCircular',
  accessoryRectangular: '.accessoryRectangular',
  accessoryInline: '.accessoryInline',
}

function swiftStringLiteral(value: string): string {
  let result = '"'
  for (const char of value) {
    const code = char.codePointAt(0)
    if (char === '\\') result += '\\\\'
    else if (char === '"') result += '\\"'
    else if (char === '\n') result += '\\n'
    else if (char === '\r') result += '\\r'
    else if (char === '\t') result += '\\t'
    else if (char === '\0') result += '\\0'
    else if (code !== undefined && code < 0x20) result += `\\u{${code.toString(16)}}`
    else result += char
  }
  return `${result}"`
}

function pascalCase(kind: string): string {
  const words = kind.split(/[^A-Za-z0-9]+/).filter((word) => word.length > 0)
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('')
}

function swiftTypeName(kind: string): string {
  const name = pascalCase(kind)
  if (/^[A-Za-z]/.test(name)) return `${name}Widget`
  return `Widget${name}`
}

function swiftControlTypeName(kind: string): string {
  const name = pascalCase(kind)
  if (/^[A-Za-z]/.test(name)) return `${name}Control`
  return `Control${name}`
}

function swiftString(value: string): string {
  return swiftStringLiteral(value)
}

/** The text Swift compiles in where it needs a literal, such as App Intent titles: English, or the first translation. */
function baseText(value: LocalizedString): string {
  if (typeof value === 'string') return value
  const english = Object.entries(value).find(([locale]) => locale === 'en' || locale.startsWith('en-') || locale.startsWith('en_'))
  const first = Object.values(value)[0]
  return english?.[1] ?? first ?? ''
}

/** A Swift expression that picks the translation for the user's preferred languages at runtime. */
function localizedExpression(value: LocalizedString): string {
  if (typeof value === 'string') return swiftString(value)
  const pairs = Object.entries(value).map(([locale, text]) => `(${swiftString(locale)}, ${swiftString(text)})`)
  return `nitroLocalized([${pairs.join(', ')}], fallback: ${swiftString(baseText(value))})`
}

function upperFirst(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1)
}

interface GeneratedIntent {
  name: string
  source: string
}

function parameterSwift(typeName: string, kind: string, parameter: WidgetParameter): { name: string; property: string; value: string; types: string } {
  const title = swiftString(baseText(parameter.title))
  const name = parameter.name
  const ident = swiftIdentifier(name)
  if (parameter.type === 'enum' || parameter.type === 'enumArray') {
    const enumName = `${typeName}${upperFirst(name)}Option`
    const options = parameter.options ?? []
    const cases = options.map((option, index) => `  case option${index} = ${swiftString(option.value)}`)
    const representations = options.map((option, index) => `    .option${index}: ${swiftString(baseText(option.title))}`)
    const types = `@available(iOS 17.0, *)
public enum ${enumName}: String, AppEnum {
${cases.join('\n')}

  public static let typeDisplayRepresentation: TypeDisplayRepresentation = ${title}
  public static let caseDisplayRepresentations: [Self: DisplayRepresentation] = [
${representations.join(',\n')}
  ]
}`
    if (parameter.type === 'enumArray') {
      const defaults = Array.isArray(parameter.default) ? parameter.default : []
      const defaultCases = defaults
        .map((val) => options.findIndex((option) => option.value === val))
        .filter((index) => index >= 0)
        .map((index) => `.option${index}`)
      const defaultExpr = defaultCases.length > 0 ? `, default: [${defaultCases.join(', ')}]` : ', default: []'
      return {
        name: name,
        property: `  @Parameter(title: ${title}${defaultExpr})\n  public var ${ident}: [${enumName}]`,
        value: `(try? String(data: JSONEncoder().encode(${ident}.map { $0.rawValue }), encoding: .utf8))`,
        types: types,
      }
    }
    if (parameter.default === undefined) {
      return {
        name: name,
        property: `  @Parameter(title: ${title})\n  public var ${ident}: ${enumName}?`,
        value: `${ident}?.rawValue`,
        types: types,
      }
    }
    const defaultIndex = Math.max(options.findIndex((option) => option.value === String(parameter.default)), 0)
    return {
      name: name,
      property: `  @Parameter(title: ${title}, default: .option${defaultIndex})\n  public var ${ident}: ${enumName}`,
      value: `${ident}.rawValue`,
      types: types,
    }
  }
  if (parameter.type === 'date') {
    return {
      name: name,
      property: `  @Parameter(title: ${title})\n  public var ${ident}: Date?`,
      value: `${ident}.map { ISO8601DateFormatter().string(from: $0) }`,
      types: '',
    }
  }
  if (parameter.type === 'url') {
    return {
      name: name,
      property: `  @Parameter(title: ${title})\n  public var ${ident}: URL?`,
      value: `${ident}?.absoluteString`,
      types: '',
    }
  }
  if (parameter.type === 'entity') {
    const entityName = `${typeName}${upperFirst(name)}Entity`
    const types = `@available(iOS 17.0, *)
public struct ${entityName}: AppEntity {
  public static let typeDisplayRepresentation: TypeDisplayRepresentation = ${title}
  public static let defaultQuery = ${entityName}Query()

  public let id: String
  public let title: String
  public let subtitle: String?
  public let image: String?
  public let rawJson: String

  public init(id: String, title: String, subtitle: String?, image: String?, rawJson: String) {
    self.id = id
    self.title = title
    self.subtitle = subtitle
    self.image = image
    self.rawJson = rawJson
  }

  public var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(
      title: "\\(title)",
      subtitle: subtitle.map { "\\($0)" },
      image: image.map { .init(systemName: $0) }
    )
  }
}

/// Lists the structured choices the app set with \`Widgets.setEntityOptions\`.
@available(iOS 17.0, *)
public struct ${entityName}Query: EntityQuery {
  public init() {}

  public func entities(for identifiers: [String]) async throws -> [${entityName}] {
    return try await suggestedEntities().filter { identifiers.contains($0.id) }
  }

  public func suggestedEntities() async throws -> [${entityName}] {
    return NitroWidgetParameterOptions.entities(kind: ${swiftString(kind)}, parameter: ${swiftString(name)}).map {
      ${entityName}(id: $0.id, title: $0.title, subtitle: $0.subtitle, image: $0.image, rawJson: $0.rawJson)
    }
  }

  public func defaultResult() async -> ${entityName}? {
    return try? await suggestedEntities().first
  }
}`
    return { name: name, property: `  @Parameter(title: ${title})\n  public var ${ident}: ${entityName}?`, value: `${ident}?.rawJson`, types: types }
  }
  if (parameter.type === 'contact') {
    return {
      name: name,
      property: `  @Parameter(title: ${title})\n  public var ${ident}: IntentPerson?`,
      value: `NitroWidgetSystemParameterEncoding.encodeContact(${ident})`,
      types: '',
    }
  }
  if (parameter.type === 'location') {
    return {
      name: name,
      property: `  @Parameter(title: ${title})\n  public var ${ident}: CLPlacemark?`,
      value: `NitroWidgetSystemParameterEncoding.encodeLocation(${ident})`,
      types: '',
    }
  }
  if (parameter.type === 'file') {
    return {
      name: name,
      property: `  @Parameter(title: ${title})\n  public var ${ident}: IntentFile?`,
      value: `NitroWidgetSystemParameterEncoding.encodeFile(${ident})`,
      types: '',
    }
  }
  if (parameter.type === 'dynamic') {
    const entityName = `${typeName}${upperFirst(name)}Entity`
    const types = `@available(iOS 17.0, *)
public struct ${entityName}: AppEntity {
  public static let typeDisplayRepresentation: TypeDisplayRepresentation = ${title}
  public static let defaultQuery = ${entityName}Query()

  public let id: String
  public let title: String

  public init(id: String, title: String) {
    self.id = id
    self.title = title
  }

  public var displayRepresentation: DisplayRepresentation {
    DisplayRepresentation(title: "\\(title)")
  }
}

/// Lists the choices the app set with \`Widgets.setParameterOptions\`.
@available(iOS 17.0, *)
public struct ${entityName}Query: EntityQuery {
  public init() {}

  public func entities(for identifiers: [String]) async throws -> [${entityName}] {
    return try await suggestedEntities().filter { identifiers.contains($0.id) }
  }

  public func suggestedEntities() async throws -> [${entityName}] {
    return NitroWidgetParameterOptions.options(kind: ${swiftString(kind)}, parameter: ${swiftString(name)}).map { ${entityName}(id: $0.value, title: $0.title) }
  }

  public func defaultResult() async -> ${entityName}? {
    return try? await suggestedEntities().first
  }
}`
    return { name: name, property: `  @Parameter(title: ${title})\n  public var ${ident}: ${entityName}?`, value: `${ident}?.id`, types: types }
  }
  const swiftTypes = { string: 'String', number: 'Double', boolean: 'Bool' } as const
  const swiftType = swiftTypes[parameter.type]
  if (parameter.default === undefined) {
    return { name: name, property: `  @Parameter(title: ${title})\n  public var ${ident}: ${swiftType}?`, value: `${ident}.map { String(describing: $0) }`, types: '' }
  }
  let defaultValue: string
  if (typeof parameter.default === 'string') {
    defaultValue = swiftString(parameter.default)
  } else {
    defaultValue = String(parameter.default)
  }
  return { name: name, property: `  @Parameter(title: ${title}, default: ${defaultValue})\n  public var ${ident}: ${swiftType}`, value: `String(describing: ${ident})`, types: '' }
}

function recommendationAssignmentSwift(parameter: WidgetParameter, raw: string | number | boolean | string[]): string | undefined {
  const ident = swiftIdentifier(parameter.name)
  if (parameter.type === 'string' && typeof raw === 'string') return `      intent.${ident} = ${swiftString(raw)}`
  if (parameter.type === 'number' && typeof raw === 'number') return `      intent.${ident} = ${raw}`
  if (parameter.type === 'boolean' && typeof raw === 'boolean') return `      intent.${ident} = ${raw}`
  if (parameter.type === 'url' && typeof raw === 'string') return `      intent.${ident} = URL(string: ${swiftString(raw)})`
  if (parameter.type === 'date' && typeof raw === 'string') return `      intent.${ident} = ISO8601DateFormatter().date(from: ${swiftString(raw)})`
  if (parameter.type === 'enum' && typeof raw === 'string') {
    const index = (parameter.options ?? []).findIndex((option) => option.value === raw)
    if (index >= 0) return `      intent.${ident} = .option${index}`
  }
  if (parameter.type === 'enumArray' && Array.isArray(raw)) {
    const cases = raw
      .map((val) => (parameter.options ?? []).findIndex((option) => option.value === val))
      .filter((index) => index >= 0)
      .map((index) => `.option${index}`)
    return `      intent.${ident} = [${cases.join(', ')}]`
  }
  return undefined
}

function intentSwift(declaration: WidgetDeclaration, typeName: string): GeneratedIntent | undefined {
  const parameters = declaration.parameters ?? []
  if (parameters.length === 0) return undefined
  const name = `${typeName}Intent`
  const generated = parameters.map((parameter) => parameterSwift(typeName, declaration.kind, parameter))
  const values = generated.map((item) => `      ${swiftString(item.name)}: ${item.value},`)
  const recommendations = declaration.recommendations ?? []
  let recommendationsBody = ''
  if (recommendations.length > 0) {
    const items = recommendations.map((rec) => {
      const assignments: string[] = []
      for (const parameter of parameters) {
        const raw = rec.configuration[parameter.name]
        if (raw === undefined) continue
        const line = recommendationAssignmentSwift(parameter, raw)
        if (line !== undefined) assignments.push(line)
      }
      return `    {
      let intent = ${name}()
${assignments.join('\n')}
      return AppIntentRecommendation(intent: intent, description: ${localizedExpression(rec.description)})
    }()`
    })
    recommendationsBody = `\n\n  public static var nitroRecommendations: [AppIntentRecommendation<Self>] {\n    return [\n${items.join(',\n')}\n    ]\n  }`
  }
  const source = `@available(iOS 17.0, *)
public struct ${name}: NitroWidgetIntent {
  public static let title: LocalizedStringResource = ${swiftString(baseText(declaration.displayName))}
  public static let description = IntentDescription(${swiftString(baseText(declaration.description))})

  public init() {}

${generated.map((item) => item.property).join('\n\n')}

  public var nitroConfiguration: [String: String] {
    let values: [String: String?] = [
${values.join('\n')}
    ]
    return values.compactMapValues { $0 }
  }${recommendationsBody}
}
${generated.map((item) => item.types).filter((types) => types !== '').join('\n\n')}`
  return { name: name, source: source }
}

/** Writes the widget extension's entry point into its target folder. */
export async function writeWidgetBundle(root: string, config: AppConfig, declarations: WidgetDeclaration[], hasActivities: boolean, controls: ControlDeclaration[] = []): Promise<void> {
  const directory = join(dirname(resolve(root, config.ios.project)), config.ios.widgetExtension)
  if (await directoryExists(directory) === false) {
    console.warn(`The app has widgets, but ${directory} doesn't exist. Run nitro-ui add-widgets, or set ios.widgetExtension in app.json to the widget extension's folder.`)
    return
  }
  await writeChanged(join(directory, 'NitroUIWidgetBundle.swift'), widgetsSwiftSource(declarations, hasActivities, controls))
}

/**
 * The widget extension's entry point, which declares each widget to WidgetKit. It's written into the
 * extension target's folder rather than the NitroUIAppWidgets package, because Xcode extracts App Intent
 * metadata, which Edit Widget needs, only from the extension's own sources.
 */
export function widgetsSwiftSource(declarations: WidgetDeclaration[], hasActivities = false, controls: ControlDeclaration[] = []): string {
  const intents: string[] = []
  const structs: string[] = []
  const modern: string[] = []
  const legacy: string[] = []
  for (const declaration of declarations) {
    const typeName = swiftTypeName(declaration.kind)
    const families = declaration.families.map((family) => swiftFamilies[family]).join(', ')
    let background: string
    if (declaration.background === undefined) {
      background = ''
    } else {
      background = `,\n      background: ${swiftString(serializeColorLiteral(declaration.background))}`
    }
    let backgroundGradient = ''
    if (declaration.backgroundGradient !== undefined) {
      const grad = declaration.backgroundGradient
      const colors = grad.colors.map((color) => swiftString(serializeColorLiteral(color))).join(', ')
      const stopsArg = grad.stops === undefined ? '' : `, stops: [${grad.stops.join(', ')}]`
      const kindArg = grad.kind === undefined ? '' : `, kind: ${swiftString(grad.kind)}`
      const dirArg = grad.direction === undefined ? '' : `, direction: ${swiftString(grad.direction)}`
      backgroundGradient = `,\n      backgroundGradient: NitroWidgetBackgroundGradient(colors: [${colors}]${stopsArg}${kindArg}${dirArg})`
    }
    let removableArg = ''
    if (declaration.containerBackgroundRemovable === false) {
      removableArg = ',\n      containerBackgroundRemovable: false'
    }
    const modifiers: string[] = []
    if (declaration.contentMarginsDisabled === true) modifiers.push('\n    .contentMarginsDisabled()')
    if (declaration.push === true) modifiers.push('\n    .nitroWidgetPushHandler()')
    const modifierChain = modifiers.join('')
    const widgetStruct = (name: string, header: string, intentArgument: string) => `${header}struct ${name}: Widget {
  var body: some WidgetConfiguration {
    NitroWidgetConfiguration.make(
      kind: ${swiftString(declaration.kind)},
      displayName: ${localizedExpression(declaration.displayName)},
      description: ${localizedExpression(declaration.description)},
      families: [${families}]${background}${backgroundGradient}${removableArg}${intentArgument},
      modules: NitroUIAppWidgets.modules
    )${modifierChain}
  }
}`
    const intent = intentSwift(declaration, typeName)
    if (intent === undefined) {
      structs.push(widgetStruct(typeName, '', ''))
      modern.push(typeName)
      legacy.push(typeName)
      continue
    }
    intents.push(intent.source)
    structs.push(widgetStruct(typeName, '@available(iOS 17.0, *)\n', `,\n      intent: ${intent.name}.self`))
    // Before iOS 17 the widget can't be edited, so it renders with its parameters' defaults.
    structs.push(widgetStruct(`${typeName}Static`, '', ''))
    modern.push(typeName)
    legacy.push(`${typeName}Static`)
  }
  // Live Activities need iOS 16.2. The bundle that only runs on iOS 17 includes them directly.
  const activity = 'NitroLiveActivityWidget()'
  // Controls need iOS 18, so every bundle guards them.
  const controlLines: string[] = []
  if (controls.length > 0) {
    controlLines.push(`    if #available(iOS 18.0, *) {\n${controls.map((control) => `      ${swiftControlTypeName(control.kind)}()`).join('\n')}\n    }`)
  }
  const withActivities = (widgets: string[], guarded: boolean) => {
    const entries = widgets.map((widget) => `    ${widget}()`)
    if (hasActivities) {
      if (guarded) {
        entries.push(`    if #available(iOS 16.2, *) {\n      ${activity}\n    }`)
      } else {
        entries.push(`    ${activity}`)
      }
    }
    return [...entries, ...controlLines]
  }
  const bundle = (name: string, widgets: string[], header: string, guarded = true) => `${header}struct ${name}: WidgetBundle {
  init() {
    // WidgetKit creates the bundle on the main thread.
    MainActor.assumeIsolated { nitroInstallActions() }
  }

  var body: some Widget {
${withActivities(widgets, guarded).join('\n')}
  }
}`
  // Edit Widget needs App Intent configurations, which arrived in iOS 17. A widget bundle can't pick
  // between two configurations of the same kind, so the entry point picks between two bundles.
  let entry: string
  if (intents.length === 0) {
    entry = bundle('NitroUIWidgetBundle', modern, '@main\n')
  } else {
    entry = `@main
enum NitroUIWidgetBundle {
  static func main() {
    if #available(iOS 17.0, *) {
      NitroUIConfigurableWidgetBundle.main()
    } else {
      NitroUIStaticWidgetBundle.main()
    }
  }
}

${bundle('NitroUIConfigurableWidgetBundle', modern, '@available(iOS 17.0, *)\n', false)}

${bundle('NitroUIStaticWidgetBundle', legacy, '')}`
  }
  const controlConfigIntents: string[] = []
  const controlStructs = controls.map((control) => {
    const typeName = swiftControlTypeName(control.kind)
    const intent = control.type === 'toggle' ? 'NitroControlToggleIntent' : 'NitroControlButtonIntent'
    let tint = ''
    if (control.tint !== undefined) {
      tint = `, tint: ${swiftString(serializeColorLiteral(control.tint))}`
    }
    const modifiers: string[] = []
    if (control.description !== undefined) {
      modifiers.push(`\n    .nitroDescription(${localizedExpression(control.description)})`)
    }
    if (control.promptsForUserConfiguration === true) {
      modifiers.push('\n    .promptsForUserConfiguration()')
    }
    if (control.push === true) {
      modifiers.push('\n    .nitroControlPushHandler()')
    }
    const modifierChain = modifiers.join('')
    const parameters = control.parameters ?? []
    if (parameters.length > 0) {
      const configIntentName = `${typeName}ConfigIntent`
      const generated = parameters.map((parameter) => parameterSwift(typeName, control.kind, parameter))
      const values = generated.map((item) => `      ${swiftString(item.name)}: ${item.value},`)
      controlConfigIntents.push(`@available(iOS 18.0, *)
public struct ${configIntentName}: NitroControlIntent {
  public static let title: LocalizedStringResource = ${swiftString(baseText(control.displayName))}

  public init() {}

${generated.map((item) => item.property).join('\n\n')}

  public var nitroConfiguration: [String: String] {
    let values: [String: String?] = [
${values.join('\n')}
    ]
    return values.compactMapValues { $0 }
  }
}
${generated.map((item) => item.types).filter((types) => types !== '').join('\n\n')}`)
      const method = control.type === 'toggle' ? 'configurableToggle' : 'configurableButton'
      return `@available(iOS 18.0, *)
struct ${typeName}: ControlWidget {
  var body: some ControlWidgetConfiguration {
    NitroControlConfiguration.${method}(
      kind: ${swiftString(control.kind)},
      displayName: ${localizedExpression(control.displayName)},
      fallback: NitroControlValue(title: ${localizedExpression(control.displayName)}, icon: ${swiftString(control.icon)}${tint}),
      intent: ${configIntentName}.self,
      action: { configuration in ${intent}(kind: ${swiftString(control.kind)}, configuration: configuration) },
      modules: NitroUIAppWidgets.modules
    )${modifierChain}
  }
}`
    }
    const type = control.type === 'toggle' ? 'toggle' : 'button'
    return `@available(iOS 18.0, *)
struct ${typeName}: ControlWidget {
  var body: some ControlWidgetConfiguration {
    NitroControlConfiguration.${type}(
      kind: ${swiftString(control.kind)},
      displayName: ${localizedExpression(control.displayName)},
      fallback: NitroControlValue(title: ${localizedExpression(control.displayName)}, icon: ${swiftString(control.icon)}${tint}),
      action: ${intent}(kind: ${swiftString(control.kind)}),
      modules: NitroUIAppWidgets.modules
    )${modifierChain}
  }
}`
  })
  let controlIntents = ''
  if (controls.length > 0) {
    const configIntentSection = controlConfigIntents.length > 0 ? `\n${controlConfigIntents.join('\n\n')}\n` : ''
    controlIntents = `
/// Runs a Control Center button's \`perform\` in the extension.
@available(iOS 18.0, *)
struct NitroControlButtonIntent: AppIntent {
  static let title: LocalizedStringResource = "Control button"
  static let isDiscoverable = false

  @Parameter(title: "Control")
  var kind: String

  @Parameter(title: "Configuration")
  var configuration: String?

  init() {}

  init(kind: String, configuration: String? = nil) {
    self.kind = kind
    self.configuration = configuration
  }

  func perform() async throws -> some IntentResult {
    try await NitroControls.perform(kind: kind, value: nil, configurationJSON: configuration)
    return .result()
  }
}

/// Runs a Control Center toggle's \`perform\` in the extension, with its new value.
@available(iOS 18.0, *)
struct NitroControlToggleIntent: SetValueIntent {
  static let title: LocalizedStringResource = "Control toggle"
  static let isDiscoverable = false

  @Parameter(title: "Control")
  var kind: String

  @Parameter(title: "On")
  var value: Bool

  @Parameter(title: "Configuration")
  var configuration: String?

  init() {}

  init(kind: String, configuration: String? = nil) {
    self.kind = kind
    self.configuration = configuration
  }

  func perform() async throws -> some IntentResult {
    try await NitroControls.perform(kind: kind, value: value, configurationJSON: configuration)
    return .result()
  }
}
${configIntentSection}
${controlStructs.join('\n\n')}
`
  }
  let intentSection: string
  if (intents.length === 0) {
    intentSection = ''
  } else {
    intentSection = `\n${intents.join('\n\n')}\n`
  }
  const needsCoreLocation = declarations.some((declaration) => (declaration.parameters ?? []).some((parameter) => parameter.type === 'location'))
    || controls.some((control) => (control.parameters ?? []).some((parameter) => parameter.type === 'location'))
  const locationImport = needsCoreLocation ? 'import CoreLocation\n' : ''
  return `// Generated by nitro-ui prepare from the app's *.widget.tsx and *.control.ts files. Do not edit.
import AppIntents
${locationImport}import NitroUIAppWidgets
import SwiftUI
import WidgetKit

${entry}

/// Configures the widget host and lets widget \`Button\`s and \`Toggle\`s run their actions on iOS 17+.
@MainActor
private func nitroInstallActions() {
  NitroWidgetHost.configure(modules: NitroUIAppWidgets.modules)
  guard #available(iOS 17.0, *) else { return }
  NitroWidgetActions.install(
    modules: NitroUIAppWidgets.modules,
    button: { kind, action, label in
      AnyView(Button(intent: NitroWidgetButtonIntent(kind: kind, action: action)) { label }.buttonStyle(.plain))
    },
    toggle: { kind, action, isOn, label in
      AnyView(Toggle(isOn: isOn, intent: NitroWidgetToggleIntent(kind: kind, action: action, value: !isOn)) { label })
    }
  )
}

/// Performs a widget \`Button\`'s action in the extension.
@available(iOS 17.0, *)
struct NitroWidgetButtonIntent: AppIntent {
  static let title: LocalizedStringResource = "Widget button"
  static let isDiscoverable = false

  @Parameter(title: "Widget")
  var kind: String

  @Parameter(title: "Action")
  var action: String

  init() {}

  init(kind: String, action: String) {
    self.kind = kind
    self.action = action
  }

  func perform() async throws -> some IntentResult {
    try await NitroWidgetActions.perform(kind: kind, action: action, value: nil)
    return .result()
  }
}

/// Performs a widget \`Toggle\`'s action in the extension, with its new value.
@available(iOS 17.0, *)
struct NitroWidgetToggleIntent: AppIntent {
  static let title: LocalizedStringResource = "Widget toggle"
  static let isDiscoverable = false

  @Parameter(title: "Widget")
  var kind: String

  @Parameter(title: "Action")
  var action: String

  @Parameter(title: "On")
  var value: Bool

  init() {}

  init(kind: String, action: String, value: Bool) {
    self.kind = kind
    self.action = action
    self.value = value
  }

  func perform() async throws -> some IntentResult {
    try await NitroWidgetActions.perform(kind: kind, action: action, value: value)
    return .result()
  }
}

/// Picks the translation for the user's preferred languages, by language and then by language code.
private func nitroLocalized(_ translations: [(locale: String, text: String)], fallback: String) -> String {
  for preferred in Locale.preferredLanguages {
    let normalized = preferred.replacingOccurrences(of: "_", with: "-")
    if let text = translations.first(where: { $0.locale.replacingOccurrences(of: "_", with: "-").caseInsensitiveCompare(normalized) == .orderedSame })?.text {
      return text
    }
    let language = normalized.split(separator: "-").first.map(String.init) ?? normalized
    if let text = translations.first(where: {
      guard let candidate = $0.locale.split(whereSeparator: { $0 == "-" || $0 == "_" }).first.map(String.init) else { return false }
      return candidate.caseInsensitiveCompare(language) == .orderedSame
    })?.text {
      return text
    }
  }
  return fallback
}

${structs.join('\n\n')}
${intentSection}${controlIntents}`
}
