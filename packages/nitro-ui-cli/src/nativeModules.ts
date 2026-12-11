import { createHash } from 'node:crypto'
import { readFile, readdir, realpath, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { isMissingFile, linkPath, writeChanged } from './files'
import { nativePackages } from './nativePackages'
import { packageDirectory, readPackageManifest } from './packageDirectory'
import { run } from './run'
import { writeSwiftBridgeUnity } from './swiftBridgeUnity'

const identifier = z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/)
const versionSchema = z.object({ version: z.string() })
const packageNameSchema = z.object({ name: z.string() })
const dependencySchema = z.record(z.string(), z.string())
const appDependenciesSchema = z.object({
  dependencies: dependencySchema.optional(),
  optionalDependencies: dependencySchema.optional(),
})
const bareModuleSchema = z.object({ environment: z.literal('bare') })
const moduleSchema = bareModuleSchema.extend({
  cxxNamespace: z.array(identifier).min(1),
  apple: z.object({ moduleName: identifier }),
  android: z.object({ cxxLibName: identifier }),
})

export interface NativeModule {
  directory: string
  name: string
  wrapper: string
  namespace: string
  androidLibrary: string
}

async function findDependencyManifest(name: string, searchPaths: string[]): Promise<string | undefined> {
  for (const searchPath of searchPaths) {
    const path = join(searchPath, name, 'package.json')
    const manifest = Bun.file(path)
    if (await manifest.exists()) return path
  }
  return undefined
}

async function findModuleDirectories(root: string, patterns: string[]) {
  const manifestPath = join(root, 'package.json')
  const manifestContents = await readPackageManifest(manifestPath)
  const { dependencies, optionalDependencies } = appDependenciesSchema.parse(manifestContents)
  const require = createRequire(manifestPath)
  const directories = new Map<string, 'dependency' | 'configured'>()
  const dependencyNames = Object.keys({ ...dependencies, ...optionalDependencies })
  for (const name of dependencyNames) {
    const searchPaths = require.resolve.paths(`${name}/package.json`) ?? []
    const packagePath = await findDependencyManifest(name, searchPaths)
    if (packagePath === undefined) {
      if (optionalDependencies?.[name] !== undefined) continue
      throw new Error(`Cannot find app dependency ${name}. Run bun install before preparing the app.`)
    }
    const directory = dirname(packagePath)
    const path = join(directory, 'nitro.json')
    const file = Bun.file(path)
    if (await file.exists() === false) continue
    const packageContents = await readPackageManifest(packagePath)
    const installed = packageNameSchema.parse(packageContents)
    if (nativePackages.some((item) => item.name === installed.name)) continue
    const canonicalDirectory = await realpath(directory)
    directories.set(canonicalDirectory, 'dependency')
  }
  for (const pattern of patterns) {
    const configPattern = join(pattern, 'nitro.json')
    const glob = new Bun.Glob(configPattern)
    for await (const path of glob.scan({ cwd: root, absolute: true })) {
      const directory = dirname(path)
      const canonicalDirectory = await realpath(directory)
      directories.set(canonicalDirectory, 'configured')
    }
  }
  return directories
}

export async function discoverModules(root: string, patterns: string[]): Promise<NativeModule[]> {
  const directories = await findModuleDirectories(root, patterns)
  const moduleDirectories = directories.keys()
  const sortedDirectories = Array.from(moduleDirectories)
  sortedDirectories.sort()
  const names = new Set<string>()
  const namespaces = new Set<string>()
  const androidLibraries = new Set<string>()
  const modules: NativeModule[] = []
  for (const directory of sortedDirectories) {
    const path = join(directory, 'nitro.json')
    const file = Bun.file(path)
    const contents: unknown = await file.json()
    if (directories.get(directory) === 'dependency') {
      const bare = bareModuleSchema.safeParse(contents)
      if (bare.success === false) continue
    }
    const config = moduleSchema.parse(contents)
    const name = config.apple.moduleName
    const namespace = config.cxxNamespace.join('::')
    const wrapper = `app-${name.toLowerCase()}`
    if (name.startsWith('NitroUI') || name.startsWith('NitroModules') || names.has(wrapper) || namespaces.has(namespace)) {
      throw new Error(`Native module ${path} must have a unique module name and C++ namespace, distinct from the framework.`)
    }
    names.add(wrapper)
    namespaces.add(namespace)
    const androidLibrary = config.android.cxxLibName
    if (androidLibrary.startsWith('NitroUI') || androidLibrary === 'NitroModules' || androidLibraries.has(androidLibrary)) throw new Error(`Reserved or duplicate Android library name: ${androidLibrary}`)
    androidLibraries.add(androidLibrary)
    modules.push({ directory: directory, name: name, wrapper: wrapper, namespace: namespace, androidLibrary: androidLibrary })
  }
  return modules
}

export async function generateModules(options: {
  root: string
  frameworkDirectory: string
  modules: NativeModule[]
  clean: boolean
}): Promise<void> {
  const { root, frameworkDirectory, modules, clean } = options
  const nitrogen = packageDirectory('nitrogen', frameworkDirectory)
  const nitrogenManifest = join(nitrogen, 'package.json')
  const nitrogenVersion = await readFile(nitrogenManifest, 'utf8')
  const frameworkManifestPath = join(frameworkDirectory, 'package.json')
  const frameworkManifest = await readFile(frameworkManifestPath, 'utf8')
  const generator = join(nitrogen, 'bin/nitrogen.js')
  const nitroCore = packageDirectory('nitro-core', frameworkDirectory)
  const coreManifestPath = join(nitroCore, 'package.json')
  const coreContents: unknown = await Bun.file(coreManifestPath).json()
  const coreManifest = versionSchema.parse(coreContents)
  for (const module of modules) {
    const moduleCore = packageDirectory('nitro-core', module.directory)
    const moduleCorePath = join(moduleCore, 'package.json')
    const moduleCoreContents: unknown = await Bun.file(moduleCorePath).json()
    const moduleCoreManifest = versionSchema.parse(moduleCoreContents)
    if (moduleCoreManifest.version !== coreManifest.version) {
      throw new Error(`${module.name} resolves nitro-core@${moduleCoreManifest.version}. Update its dependency to ${coreManifest.version} and run bun install to match the SDK's native sources.`)
    }
    const hash = createHash('sha256')
    hash.update(nitrogenVersion)
    hash.update(frameworkManifest)
    const glob = new Bun.Glob('**/*.{ts,tsx}')
    const sources: string[] = []
    for await (const path of glob.scan({ cwd: module.directory })) {
      if (path.startsWith('node_modules/') || path.startsWith('nitrogen/')) continue
      sources.push(path)
    }
    sources.sort()
    const inputs = ['nitro.json', 'package.json', ...sources]
    for (const input of inputs) {
      const path = join(module.directory, input)
      const contents = await readFile(path, 'utf8')
      hash.update(input)
      hash.update(contents)
    }
    const fingerprint = hash.digest('hex')
    const marker = join(root, '.nitro/codegen', `${module.wrapper}.sha256`)
    let previous: string | undefined
    try {
      previous = await readFile(marker, 'utf8')
    } catch (error) {
      if (isMissingFile(error) === false) throw error
    }
    const generated = join(module.directory, 'nitrogen/generated')
    const generatedManifest = join(generated, 'hybrid-classes.json')
    const hasGenerated = await Bun.file(generatedManifest).exists()
    if (clean || previous !== fingerprint || hasGenerated === false) {
      await run([process.execPath, generator, '.', '--out', generated], module.directory)
      await writeChanged(marker, fingerprint)
    }
    await writeSwiftBridgeUnity(module.directory)
  }
}

export async function linkIOSModules(root: string, modules: NativeModule[]): Promise<void> {
  for (const module of modules) {
    const wrapper = join(root, '.nitro/native', module.wrapper)
    await linkSwiftPackage(wrapper, module.directory, false)
  }
}

export async function linkSwiftPackage(wrapper: string, sourceDirectory: string, includeFiles: boolean): Promise<void> {
  const manifestPath = join(sourceDirectory, 'Package.swift')
  const manifest = await readFile(manifestPath, 'utf8')
  const destination = join(wrapper, 'Package.swift')
  await writeChanged(destination, manifest)
  const entries = await readdir(sourceDirectory, { withFileTypes: true })
  const expected = new Set(['Package.swift'])
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'Package.swift') continue
    if (entry.isDirectory() === false && entry.isSymbolicLink() === false && includeFiles === false) continue
    expected.add(entry.name)
    const source = join(sourceDirectory, entry.name)
    const link = join(wrapper, entry.name)
    await linkPath(link, source)
  }
  const linkedEntries = await readdir(wrapper)
  for (const entry of linkedEntries) {
    if (expected.has(entry)) continue
    const path = join(wrapper, entry)
    await rm(path, { recursive: true, force: true })
  }
}
