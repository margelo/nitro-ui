import { access, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hermesBuildDirectory as hermesBuild, shermesPath as compiler } from 'react-nitro-hermes';
import { generateBindings } from './generate';
import type { BindingConfig } from './generate';
import { tscPath as tsc } from './tsc';

/**
 * This build script takes a target's ffigen configuration and builds the corresponding native library and TypeScript bindings.
 * It's the build step for "turning a native library expsed by a C header into TypeScript bindings, using shermes ffi".
 */

export interface TargetConfig extends BindingConfig {
  native: {
    /** CMake source directory, relative to the config file. */
    sourceDir: string;
    /** CMake target that builds the native library. */
    target: string;
  };
}

export async function run(command: string[], cwd?: string): Promise<void> {
  const child = Bun.spawn(command, { cwd, stdout: 'inherit', stderr: 'inherit' });
  const code = await child.exited;
  if (code !== 0) throw new Error(`${command[0]} exited with status ${code}`);
}

export async function buildTarget(configPath: string) {
  // Prepare all paths:
  const path = resolve(configPath);
  const url = pathToFileURL(path);
  const module = await import(url.href);
  const config: TargetConfig = module.default;
  const targetDirectory = dirname(path);
  const nativeSource = resolve(targetDirectory, config.native.sourceDir);
  const cmakeFile = join(nativeSource, 'CMakeLists.txt');
  try {
    await access(cmakeFile);
  } catch {
    throw new Error(`Cannot read ${cmakeFile}. Initialize target submodules with git submodule update --init --recursive`);
  }
  try {
    await access(compiler);
  } catch {
    throw new Error(`Shermes compiler not found at ${compiler}. Run bun run --cwd packages/react-nitro-hermes build from the repository root`);
  }
  const directory = resolve(targetDirectory, '.build');
  const generated = resolve(targetDirectory, config.outDir);
  const nativeBuild = join(directory, config.name);

  // Step 1: compile the actual native library (for example yoga):
  // Configure a Release build of the target's native library using Ninja.
  await run(['cmake', '-S', nativeSource, '-B', nativeBuild, '-G', 'Ninja', '-DCMAKE_BUILD_TYPE=Release']);
  // Compile the configured native library
  await run(['cmake', '--build', nativeBuild, '--target', config.native.target, '--parallel', '8']);

  // Step 2: Generate the TypeScript bindings from the C header:
  const files = await generateBindings(config, targetDirectory);
  await mkdir(generated, { recursive: true });
  const entries = Object.entries(files);
  for (const [name, contents] of entries) {
    const path = join(generated, name);
    await writeFile(path, contents);
  }
  const nativePath = join(generated, 'native.ts');
  // Type-check the generated FFI wrappers without emitting JavaScript.
  await run([process.execPath, tsc, '--ignoreConfig', '--noEmit', '--strict', '--target', 'ES2020', nativePath]);

  // Step 3: Turn typescript bindings into shermes C code:
  const nativeC_OutputPath = join(generated, `${config.name}.c`);
  const relativeNativeC = relative(targetDirectory, nativeC_OutputPath);
  const relativeNativePath = relative(targetDirectory, nativePath);
  // Emit the optimized FFI wrappers as an exported C unit for native compilation.
  await run([
    compiler, '-typed', '-parse-flow', '-O', '-g0', '-emit-c', `-exported-unit=${config.name}`,
    '-o', relativeNativeC, relativeNativePath,
  ], targetDirectory);
  console.log(`${config.name} target built in ${directory}`);

  // The platform build pipeline will integrate the shermes c code into the final build
  return { compiler, directory, generated, hermesBuild, nativePath, tsc, nativeBuild };
}

if (import.meta.main) {
  const argument = process.argv[2];
  if (argument === undefined || process.argv.length !== 3) {
    console.error('Usage: bun packages/react-nitro-ffigen/src/build.ts path/to/ffi.config.ts');
    process.exit(1);
  }
  try {
    await buildTarget(argument);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(message);
    process.exitCode = 1;
  }
}
