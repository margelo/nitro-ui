import { cp, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { packageDirectory } from './packageDirectory'

export async function prepareNitroCore(directory: string): Promise<void> {
  const source = packageDirectory('nitro-core')
  const nativeSource = join(source, 'native')
  const destination = join(directory, 'native')
  await mkdir(directory, { recursive: true })
  await rm(destination, { recursive: true, force: true })
  await cp(nativeSource, destination, { recursive: true, dereference: true })
}
