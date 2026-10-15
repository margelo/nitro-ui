import { join, resolve } from 'node:path';

export const hermesSourceDirectory = resolve(import.meta.dir, '../hermes');
export const hermesBuildDirectory = resolve(import.meta.dir, '../.build/hermes-cmake');
export const shermesPath = join(hermesBuildDirectory, 'bin/shermes');
export const hermescPath = join(hermesBuildDirectory, 'bin/hermesc');
