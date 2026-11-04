import { lstat, mkdir, readFile, readlink, rm, stat, symlink, writeFile } from 'node:fs/promises'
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

export async function linkDirectory(path: string, target: string): Promise<void> {
  const absoluteTarget = resolve(target)
  try {
    const existing = await lstat(path)
    if (existing.isSymbolicLink()) {
      const previous = await readlink(path)
      const parent = dirname(path)
      const previousTarget = resolve(parent, previous)
      if (previousTarget === absoluteTarget) return
    }
    await rm(path, { recursive: true, force: true })
  } catch (error) {
    if (isMissingFile(error) === false) throw error
  }
  const parent = dirname(path)
  await mkdir(parent, { recursive: true })
  await symlink(absoluteTarget, path, 'dir')
}
