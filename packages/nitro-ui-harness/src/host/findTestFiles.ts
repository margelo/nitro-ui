import { readdir } from 'node:fs/promises'
import { isAbsolute, join, relative, sep } from 'node:path'
import type { BundlePlatform } from 'nitro-ui-bundler/internal'

/** A test file, named by its path relative to the project. */
export type TestFile = { id: string; path: string }

const testFile = /\.harness\.[cm]?[jt]sx?$/
const platformFile = /\.(ios|android)\.harness\.[cm]?[jt]sx?$/
// Folders that never hold the app's tests, which also keeps the walk out of large native build trees.
const skippedFolders = new Set(['node_modules', 'build', 'Pods', 'DerivedData'])

async function walk(directory: string, ignored: Set<string>, files: string[]) {
  const entries = await readdir(directory, { withFileTypes: true })
  for (const entry of entries) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || skippedFolders.has(entry.name) || ignored.has(path)) continue
      await walk(path, ignored, files)
    } else if (entry.isFile() && testFile.test(entry.name)) {
      files.push(path)
    }
  }
}

// Ids have no `./` and are relative to the root, so a pattern written as a path, such as `./__tests__/a.harness.ts` or
// an absolute path under the root, would match nothing.
function idPattern(root: string, pattern: string) {
  if (pattern.startsWith('./')) return pattern.slice(2)
  if (isAbsolute(pattern) === false) return pattern
  const path = relative(root, pattern)
  if (path.startsWith('..') || isAbsolute(path)) return pattern
  return path.split(sep).join('/')
}

/**
 * Finds `*.harness.ts(x)` files under `root` for one platform, sorted by path.
 * `name.ios.harness.ts` and `name.android.harness.ts` only run on that platform.
 * @param patterns Keeps files whose relative path matches any of these regular expressions, which may also be written as
 * paths starting with `./` or as absolute paths under `root`. Empty keeps every file.
 * @param ignored Absolute folders to skip, such as the native projects.
 */
export async function findTestFiles(root: string, platform: BundlePlatform, patterns: string[], ignored: string[]): Promise<TestFile[]> {
  const paths: string[] = []
  await walk(root, new Set(ignored), paths)
  const filters = patterns.map((pattern) => new RegExp(idPattern(root, pattern)))
  return paths
    .map((path) => ({ id: relative(root, path).split(sep).join('/'), path: path }))
    .filter((file) => {
      const platformMatch = platformFile.exec(file.id)
      return platformMatch === null || platformMatch[1] === platform
    })
    .filter((file) => filters.length === 0 || filters.some((filter) => filter.test(file.id)))
    .sort((a, b) => a.id.localeCompare(b.id))
}
