import { Project } from 'ts-morph'
import { mkdir, readdir, rename, writeFile as writeTextFile } from 'fs/promises'
import {
  isSomeHybridObject,
  isHybridView,
  getHybridObjectPlatforms,
  type Platform,
  type Language,
} from './getPlatformSpecs.js'
import { generatePlatformFiles } from './createPlatformSpec.js'
import path from 'path'
import { prettifyDirectory } from './prettifyDirectory.js'
import {
  capitalizeName,
  deduplicateFiles,
  errorToString,
  indent,
} from './utils.js'
import { writeFile } from './writeFile.js'
import chalk from 'chalk'
import { groupByPlatform, type SourceFile } from './syntax/SourceFile.js'
import { Logger } from './Logger.js'
import { NitroConfig } from './config/NitroConfig.js'
import { createIOSAutolinking } from './autolinking/createIOSAutolinking.js'
import type { Autolinking } from './autolinking/Autolinking.js'
import { createGitAttributes } from './createGitAttributes.js'
import { NITROGEN_VERSION } from './config/nitrogenVersion.js'
import type { HybridObjectSpec } from './syntax/HybridObjectSpec.js'
import {
  createHybridClassExports,
  type HybridClassModule,
} from './createHybridClassExports.js'
import { cleanupHybridClassDirectories } from './cleanupHybridClassDirectories.js'
import { assertHybridClassModuleExports } from './assertHybridClassModuleExports.js'

interface NitrogenOptions {
  baseDirectory: string
  outputDirectory: string
}

interface NitrogenResult {
  generatedFiles: string[]
  targetSpecsCount: number
  generatedSpecsCount: number
}

export async function runNitrogen({
  baseDirectory,
  outputDirectory,
}: NitrogenOptions): Promise<NitrogenResult> {
  let targetSpecs = 0
  let generatedSpecs = 0
  let generationFailed = false

  // Create the TS project
  const project = new Project({
    compilerOptions: {
      strict: true,
      strictNullChecks: true,
      noUncheckedIndexedAccess: true,
      // Type-check authored declaration specs.
      skipLibCheck: false,
    },
  })

  const ignorePaths = NitroConfig.current.getIgnorePaths()
  const ignoredGlobs = ignorePaths.map(
    (ignorePath) => '!' + path.join(baseDirectory, ignorePath)
  )
  const legacySpecPaths = project.getFileSystem().globSync([
    path.join(baseDirectory, '**', '*.nitro.ts'),
    ...ignoredGlobs,
  ])
  if (legacySpecPaths.length > 0) {
    throw new Error(
      [
        'Nitrogen no longer accepts .nitro.ts specs. Rename them to .nitro.d.ts; Nitrogen generates an accompanying .nitro folder for runtime imports.',
        ...legacySpecPaths,
      ].join('\n')
    )
  }
  const specPaths = project.getFileSystem().globSync([
    path.join(baseDirectory, '**', '*.nitro.d.ts'),
    ...ignoredGlobs,
  ])
  specPaths.sort()
  // Add matched files individually so excluded directories aren't traversed again.
  for (const filePath of specPaths) {
    project.addSourceFileAtPath(filePath)
  }

  // Report the selected spec files before resolving their imported types.
  Logger.info(
    chalk.reset(
      `🚀  Nitrogen ${chalk.bold(NITROGEN_VERSION)} runs at ${chalk.underline(prettifyDirectory(baseDirectory))}`
    )
  )
  for (const directory of project.getDirectories()) {
    const specs = directory.getSourceFiles().length
    const relativePath = prettifyDirectory(directory.getPath())
    Logger.info(
      `    🔍  Nitrogen found ${specs} spec${specs === 1 ? '' : 's'} in ${chalk.underline(relativePath)}`
    )
  }

  // Clean up orphaned runtimes even when the last spec has been removed.
  if (project.getSourceFiles().length === 0) {
    await cleanupHybridClassDirectories({ baseDirectory, ignorePaths })
    const searchDir = prettifyDirectory(
      path.join(path.resolve(baseDirectory), '**', '*.nitro.d.ts')
    )
    throw new Error(
      `Nitrogen didn't find any spec files in ${chalk.underline(searchDir)}. ` +
        `To create a Nitro Module, create a TypeScript declaration file with the "${chalk.underline('.nitro.d.ts')}" suffix ` +
        'and export a declared class that extends HybridObject.'
    )
  }

  const program = project.getProgram()
  const diagnostics = project.getSourceFiles().flatMap((sourceFile) => [
    ...program.getSyntacticDiagnostics(sourceFile),
    ...program.getSemanticDiagnostics(sourceFile),
  ])
  if (diagnostics.length > 0) {
    throw new Error(project.formatDiagnosticsWithColorAndContext(diagnostics))
  }

  const usedPlatforms: Platform[] = []
  const specsByPlatform: Record<Platform, HybridObjectSpec[]> = {
    ios: [],
    android: [],
  }
  const filesAfter: string[] = []
  const classModules: HybridClassModule[] = []

  for (const sourceFile of project.getSourceFiles()) {
    Logger.info(`⏳  Parsing ${sourceFile.getBaseName()}...`)

    const startedWithSpecs = generatedSpecs
    const classNames: string[] = []

    for (const declaration of sourceFile.getInterfaces()) {
      if (isSomeHybridObject(declaration.getType())) {
        throw new Error(
          `${declaration.getName()}: HybridObject interfaces are no longer supported. Use export declare class in a .nitro.d.ts spec.`
        )
      }
    }
    for (const declaration of sourceFile.getTypeAliases()) {
      if (isHybridView(declaration.getType())) {
        throw new Error(
          `${declaration.getName()}: HybridView specs are not supported. Use a declared HybridObject class instead.`
        )
      }
    }
    const declarations = sourceFile.getClasses()
    for (const declaration of declarations) {
      const typeName = declaration.getName() ?? '<anonymous>'
      try {
        if (!isSomeHybridObject(declaration.getType())) {
          continue
        }
        const platformSpec = getHybridObjectPlatforms(declaration)

        const allPlatforms: Platform[] = ['ios', 'android']
        const platforms = allPlatforms.filter(
          (platform) => platformSpec[platform] != null
        )
        if (platforms.length === 0) {
          throw new Error(
            `${typeName} does not declare any platforms - nothing can be generated. ` +
              `Add \`@iOS(...)\` or \`@Android(...)\` to the declared class.`
          )
        }

        targetSpecs++

        Logger.info(
          `    ⚙️   Generating specs for HybridObject "${chalk.bold(typeName)}"...`
        )

        // Create all files and throw it into a big list
        let allFiles = platforms.flatMap((p) => {
          usedPlatforms.push(p)
          const options = platformSpec[p]
          if (options == null) {
            throw new Error(`${typeName}: Missing platform options for ${p}.`)
          }
          const { spec, files } = generatePlatformFiles(
            declaration.getType(),
            p,
            options
          )
          specsByPlatform[p].push(spec)
          return files
        })
        allFiles = deduplicateFiles(allFiles)
        // Group the files by platform ({ ios: [], android: [], shared: [] })
        const filesPerPlatform = groupByPlatform(allFiles)
        // Loop through each platform one by one so that it has some kind of order (per-platform)
        for (const [p, files] of Object.entries(filesPerPlatform)) {
          const platform = p as SourceFile['platform']
          let language: Language | undefined
          if (platform === 'shared') {
            language = 'c++'
          } else {
            language = platformSpec[platform]?.language
          }
          if (language == null) {
            // if the language was never specified in the spec, skip it
            continue
          }
          if (files.length === 0) {
            // if no files exist on this platform, skip it
            continue
          }

          Logger.info(
            `        ${chalk.dim(platform)}: Generating ${capitalizeName(language)} code...`
          )
          // Write the actual files for this specific platform.
          for (const file of files) {
            const basePath = path.join(
              outputDirectory,
              file.platform,
              file.language
            )
            const actualPath = await writeFile(basePath, file)
            filesAfter.push(actualPath)
          }
        }

        // Done!
        classNames.push(typeName)
        generatedSpecs++
      } catch (error) {
        generationFailed = true
        const message = indent(errorToString(error), '    ')
        Logger.error(
          chalk.redBright(
            `        ❌  Failed to generate spec for ${typeName}! ${message}`
          )
        )
        process.exitCode = 1
      }
    }

    classModules.push({ sourceFile: sourceFile.getFilePath(), classNames })

    if (generatedSpecs === startedWithSpecs) {
      throw new Error(
        `${sourceFile.getBaseName()}: No HybridObject specs found. Export a declared HybridObject class, or remove the .nitro suffix from this file.`
      )
    }
  }

  if (generationFailed || generatedSpecs !== targetSpecs) {
    throw new Error(
      'Nitrogen could not generate every HybridObject. Fix the spec errors before rebuilding native bindings.'
    )
  }

  for (const module of classModules) {
    const sourceFile = project.getSourceFileOrThrow(module.sourceFile)
    assertHybridClassModuleExports({ sourceFile, classNames: module.classNames })
  }
  const javascriptModules = createHybridClassExports(classModules)
  const markAsGenerated = NitroConfig.current.getGitAttributesGeneratedFlag()
  for (const module of javascriptModules) {
    const parentDirectory = path.dirname(module.directory)
    const directoryName = path.basename(module.directory)
    const existingDirectories = await readdir(parentDirectory, {
      withFileTypes: true,
    })
    const existingDirectory = existingDirectories.find(
      (entry) =>
        entry.isDirectory() &&
        entry.name !== directoryName &&
        entry.name.toLowerCase() === directoryName.toLowerCase()
    )
    if (existingDirectory != null) {
      // Adopt the requested casing before writing on case-insensitive filesystems.
      await rename(
        path.join(parentDirectory, existingDirectory.name),
        module.directory
      )
    }
    await mkdir(module.directory, { recursive: true })
    for (const file of module.files) {
      const filePath = path.join(module.directory, file.name)
      await writeTextFile(filePath, [file.content, ''].join('\n'))
      filesAfter.push(filePath)
    }
    const attributesFile = await createGitAttributes(
      markAsGenerated,
      module.directory
    )
    filesAfter.push(attributesFile)
  }

  // Autolinking
  Logger.info(`⛓️   Setting up build configs for autolinking...`)

  const autolinkingFiles: Autolinking[] = []

  if (usedPlatforms.includes('ios')) {
    autolinkingFiles.push(createIOSAutolinking(specsByPlatform.ios))
  }
  if (usedPlatforms.includes('android')) {
    throw new Error('Android is not implemented yet! Remove it from platforms')
  }

  for (const autolinking of autolinkingFiles) {
    Logger.info(
      `    Creating autolinking build setup for ${chalk.dim(autolinking.platform)}...`
    )
    for (const file of autolinking.sourceFiles) {
      const basePath = path.join(outputDirectory, file.platform)
      const actualPath = await writeFile(
        basePath,
        file as unknown as SourceFile
      )
      filesAfter.push(actualPath)
    }
  }

  try {
    // write a .gitattributes file
    await mkdir(outputDirectory, { recursive: true })
    const file = await createGitAttributes(markAsGenerated, outputDirectory)
    filesAfter.push(file)
  } catch {
    Logger.error(`❌  Failed to write ${chalk.dim(`.gitattributes`)}!`)
  }

  await cleanupHybridClassDirectories({ baseDirectory, ignorePaths })

  return {
    generatedFiles: filesAfter,
    targetSpecsCount: targetSpecs,
    generatedSpecsCount: generatedSpecs,
  }
}
