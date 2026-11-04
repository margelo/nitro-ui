import { createHash } from 'node:crypto'
import { readFile, readdir, rm } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { isMissingFile, linkDirectory, writeChanged } from './files'
import { packageDirectory } from './packageDirectory'
import { run } from './run'

const identifier = z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/)
const versionSchema = z.object({ version: z.string() })
const moduleSchema = z.object({
  environment: z.literal('bare'),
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

export async function discoverModules(root: string, patterns: string[]): Promise<NativeModule[]> {
  const paths = new Set<string>()
  for (const pattern of patterns) {
    const configPattern = join(pattern, 'nitro.json')
    const glob = new Bun.Glob(configPattern)
    for await (const path of glob.scan({ cwd: root, absolute: true })) paths.add(path)
  }
  const sortedPaths = Array.from(paths)
  sortedPaths.sort()
  const names = new Set<string>()
  const namespaces = new Set<string>()
  const androidLibraries = new Set<string>()
  const modules: NativeModule[] = []
  for (const path of sortedPaths) {
    const contents: unknown = await Bun.file(path).json()
    const config = moduleSchema.parse(contents)
    const name = config.apple.moduleName
    const namespace = config.cxxNamespace.join('::')
    const wrapper = `app-${name.toLowerCase()}`
    if (name.startsWith('ReactNitro') || name.startsWith('NitroModules') || names.has(wrapper) || namespaces.has(namespace)) {
      throw new Error(`Local module ${path} must have a unique module name and C++ namespace, distinct from the framework.`)
    }
    names.add(wrapper)
    namespaces.add(namespace)
    const directory = resolve(path, '..')
    const androidLibrary = config.android.cxxLibName
    if (androidLibrary.startsWith('ReactNitro') || androidLibrary === 'NitroModules' || androidLibraries.has(androidLibrary)) throw new Error(`Reserved or duplicate Android library name: ${androidLibrary}`)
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
    const glob = new Bun.Glob('**/*.nitro.ts')
    const specs: string[] = []
    for await (const path of glob.scan({ cwd: module.directory })) {
      if (path.startsWith('node_modules/') || path.startsWith('nitrogen/')) continue
      specs.push(path)
    }
    specs.sort()
    const inputs = ['nitro.json', 'package.json', ...specs]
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
  }
}

export async function linkIOSModules(root: string, modules: NativeModule[]): Promise<void> {
  for (const module of modules) {
    const wrapper = join(root, '.nitro/native', module.wrapper)
    const manifestPath = join(module.directory, 'Package.swift')
    const manifest = await readFile(manifestPath, 'utf8')
    const destination = join(wrapper, 'Package.swift')
    await writeChanged(destination, manifest)
    const entries = await readdir(module.directory, { withFileTypes: true })
    const expected = new Set(['Package.swift'])
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue
      if (entry.isDirectory() === false && entry.isSymbolicLink() === false) continue
      expected.add(entry.name)
      const source = join(module.directory, entry.name)
      const link = join(wrapper, entry.name)
      await linkDirectory(link, source)
    }
    const linkedEntries = await readdir(wrapper)
    for (const entry of linkedEntries) {
      if (expected.has(entry)) continue
      const path = join(wrapper, entry)
      await rm(path, { recursive: true, force: true })
    }
  }
}
