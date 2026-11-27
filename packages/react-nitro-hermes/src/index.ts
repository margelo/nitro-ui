import { resolve } from 'node:path';

export const hermesSourceDirectory = resolve(import.meta.dir, '../hermes');
export const hermesBuildDirectory = resolve(import.meta.dir, '../.build/hermes-cmake');
const host = `${process.platform}-${process.arch}`;
export const hermesBinDirectory = resolve(import.meta.dir, '../bin', host);
export const shermesPath = resolve(hermesBinDirectory, 'shermes');
export const hermescPath = resolve(hermesBinDirectory, 'hermesc');
