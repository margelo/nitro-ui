import { cp, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import {
  hermesBinDirectory,
  hermesSourceDirectory as source,
  hermesBuildDirectory as directory,
} from '../src';

/**
 * We have hermes included as git submodule.
 * We need to build the static Hermes (shermes) compiler from source before using it.
 */

const versionPath = join(source, 'npm/hermes-compiler/package.json');
const versionFile = Bun.file(versionPath);
const { version }: { version: string } = await versionFile.json();

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: 'inherit', stderr: 'inherit' });
  const code = await child.exited;
  if (code !== 0) throw new Error(`${command[0]} exited with status ${code}`);
}

const hostFlags = process.platform === 'linux'
  ? ['-DHERMES_STATIC_LINK=ON', '-DHERMES_ENABLE_INTL=OFF']
  : ['-DHERMES_APPLE_TARGET_PLATFORM=macosx', '-DHERMES_ENABLE_INTL=ON'];

// Configure an optimized host compiler build from the pinned Hermes sources.
await run([
  'cmake', '-S', source, '-B', directory, '-G', 'Ninja',
  '-DCMAKE_BUILD_TYPE=Release', ...hostFlags,
  '-DHERMES_ENABLE_TEST_SUITE=OFF',
  '-DHERMES_ALLOW_BOOST_CONTEXT=0', '-DHERMES_ENABLE_DEBUGGER=OFF',
  '-DHERMES_SLOW_DEBUG=OFF', `-DHERMES_RELEASE_VERSION=${version}`,
]);
// Build shermes for generated FFI bindings and hermesc for release bytecode.
await run(['cmake', '--build', directory, '--target', 'shermes', 'hermesc', '--parallel', process.env.CMAKE_BUILD_PARALLEL_LEVEL ?? '8']);
console.log(`Built Static Hermes ${version} in ${directory}`);

await mkdir(hermesBinDirectory, { recursive: true });
for (const name of ['shermes', 'hermesc']) {
  const sourcePath = join(directory, 'bin', name);
  const destination = join(hermesBinDirectory, name);
  await cp(sourcePath, destination);
}
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: source, encoding: 'utf8' });
const revisionPath = join(hermesBinDirectory, 'revision');
await writeFile(revisionPath, revision);
