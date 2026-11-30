import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const hermesSourceDirectory = resolve(import.meta.dir, '../hermes');
export const hermesBuildDirectory = resolve(import.meta.dir, '../.build/hermes-cmake');
const host = `${process.platform}-${process.arch}`;
const manifest = import.meta.resolve(`react-nitro-hermes-${host}/package.json`);
const manifestPath = fileURLToPath(manifest);
const directory = dirname(manifestPath);
export const hermesBinDirectory = resolve(directory, 'bin');
export const shermesPath = resolve(hermesBinDirectory, 'shermes');
export const hermescPath = resolve(hermesBinDirectory, 'hermesc');
