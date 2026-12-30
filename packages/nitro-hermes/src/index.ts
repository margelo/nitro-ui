import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

export const hermesSourceDirectory = resolve(import.meta.dir, '../hermes');
export const hermesBuildDirectory = resolve(import.meta.dir, '../.build/hermes-cmake');
const host = `${process.platform}-${process.arch}`;
// Windows on ARM64 runs the x64 compilers under emulation.
const packageName = host === 'win32-x64' || host === 'win32-arm64' ? 'nitro-hermes-windows64' : `nitro-hermes-${host}`;
const supportedHosts = new Map([
  ['darwin-arm64', 'Apple Silicon Mac'],
  ['darwin-x64', 'Intel Mac'],
  ['linux-x64', 'x86-64 Linux'],
  ['win32-x64', 'x86-64 Windows'],
  ['win32-arm64', 'ARM64 Windows'],
]);
let manifest: string;
try {
  manifest = import.meta.resolve(`${packageName}/package.json`);
} catch (error) {
  if (supportedHosts.has(host) === false) {
    const hostNames = Array.from(supportedHosts.values()).join(', ');
    throw new Error(`NitroUI has no Hermes compilers for ${host}. Build on one of these hosts: ${hostNames}.`, { cause: error });
  }
  throw new Error(`${packageName} is not installed. Reinstall dependencies with optional dependencies enabled.`, { cause: error });
}
const manifestPath = fileURLToPath(manifest);
const directory = dirname(manifestPath);
export const hermesBinDirectory = resolve(directory, 'bin');
/** The file extension of the host compilers: `.exe` on Windows. */
export const executableSuffix = process.platform === 'win32' ? '.exe' : '';
export const shermesPath = resolve(hermesBinDirectory, `shermes${executableSuffix}`);
export const hermescPath = resolve(hermesBinDirectory, `hermesc${executableSuffix}`);
