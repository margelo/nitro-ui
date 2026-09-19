import { fileURLToPath } from 'node:url';
import typescript from 'typescript/package.json';

const packageURL = import.meta.resolve('typescript/package.json');
const executableURL = new URL(typescript.bin.tsc, packageURL);
export const tscPath = fileURLToPath(executableURL);
