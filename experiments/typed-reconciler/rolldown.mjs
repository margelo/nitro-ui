// Rolldown is a dependency of packages/bundler, not of this folder. Load the bundler's copy.
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const bundler = process.env.ROLLDOWN_FROM ?? fileURLToPath(new URL('../../packages/bundler/', import.meta.url))
const require = createRequire(resolve(bundler, 'package.json'))
const load = (specifier) => import(pathToFileURL(require.resolve(specifier)).href)

export const { build } = await load('rolldown')
export const { parseSync } = await load('rolldown/utils')
