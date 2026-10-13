import { lstat, readdir, rm } from 'fs/promises'
import path from 'path'
import { Logger } from './Logger.js'
import { prettifyDirectory } from './prettifyDirectory.js'

interface CleanupHybridClassDirectoriesOptions {
  baseDirectory: string
  ignorePaths: string[]
}

/** Removes generated .nitro directories whose sibling declaration was deleted. */
export async function cleanupHybridClassDirectories({
  baseDirectory,
  ignorePaths,
}: CleanupHybridClassDirectoriesOptions): Promise<string[]> {
  const basePath = path.resolve(baseDirectory)
  const ignoredGlobs = ignorePaths.map((ignorePath) =>
    path.join(basePath, ignorePath)
  )
  const removedDirectories: string[] = []

  function isIgnored(directory: string): boolean {
    return ignoredGlobs.some(
      (pattern) =>
        path.matchesGlob(directory, pattern) ||
        path.matchesGlob(directory + path.sep, pattern)
    )
  }

  async function visit(directory: string): Promise<void> {
    if (isIgnored(directory)) return

    const entries = await readdir(directory, { withFileTypes: true })
    for (const entry of entries) {
      // Dirent does not follow symbolic links, even when they target directories.
      if (!entry.isDirectory()) continue
      const childDirectory = path.join(directory, entry.name)
      if (isIgnored(childDirectory)) continue
      if (!entry.name.endsWith('.nitro')) {
        await visit(childDirectory)
        continue
      }

      try {
        const spec = await lstat(`${childDirectory}.d.ts`)
        // Preserve linked specs without following their targets.
        if (spec.isFile() || spec.isSymbolicLink()) continue
      } catch (error) {
        if (
          typeof error !== 'object' ||
          error == null ||
          !('code' in error) ||
          error.code !== 'ENOENT'
        ) {
          throw error
        }
      }
      await rm(childDirectory, { recursive: true })
      removedDirectories.push(childDirectory)
      Logger.info(
        `🧹  Removed orphaned HybridObject directory ${prettifyDirectory(childDirectory)}.`
      )
    }
  }

  const base = await lstat(basePath)
  if (base.isDirectory()) await visit(basePath)
  return removedDirectories
}
