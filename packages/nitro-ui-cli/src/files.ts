import { lstat, mkdir, readFile, readlink, rm, rmdir, stat, symlink, unlink, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

export function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}

export async function directoryExists(path: string): Promise<boolean> {
  try {
    const information = await stat(path)
    return information.isDirectory()
  } catch (error) {
    if (isMissingFile(error)) return false
    throw error
  }
}

export async function writeChanged(path: string, contents: string): Promise<void> {
  try {
    const previous = await readFile(path, 'utf8')
    if (previous === contents) return
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  const parent = dirname(path)
  await mkdir(parent, { recursive: true })
  await writeFile(path, contents)
}

export async function linkPath(path: string, target: string): Promise<void> {
  const absoluteTarget = resolve(target)
  try {
    const existing = await lstat(path)
    if (existing.isSymbolicLink()) {
      const previous = await readlink(path)
      // Windows reports a junction's target with a `\\?\` or `\??\` prefix, and its paths ignore case.
      const unprefixed = previous.startsWith('\\\\?\\') || previous.startsWith('\\??\\') ? previous.slice(4) : previous
      const parent = dirname(path)
      const previousTarget = resolve(parent, unprefixed)
      const windows = process.platform === 'win32'
      const same = windows ? previousTarget.toLowerCase() === absoluteTarget.toLowerCase() : previousTarget === absoluteTarget
      if (same) return
      await removeLink(path)
    } else {
      await rm(path, { recursive: true, force: true })
    }
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  const parent = dirname(path)
  await mkdir(parent, { recursive: true })
  if (process.platform !== 'win32') {
    await symlink(absoluteTarget, path)
    return
  }
  // Directory symbolic links need administrator rights or Developer Mode on Windows, and junctions don't.
  const information = await stat(absoluteTarget)
  await symlink(absoluteTarget, path, information.isDirectory() ? 'junction' : 'file')
}

/** Removes a link without following it. Windows removes directory links and junctions with rmdir. */
async function removeLink(path: string): Promise<void> {
  try {
    await unlink(path)
  } catch (error) {
    const code = error instanceof Error && 'code' in error ? error.code : undefined
    if (process.platform !== 'win32' || (code !== 'EPERM' && code !== 'EISDIR' && code !== 'EACCES')) throw error
    await rmdir(path)
  }
}
