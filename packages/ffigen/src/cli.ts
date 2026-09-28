import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { generateBindings } from './generate';
import type { BindingConfig } from './generate';

const argument = process.argv[2];
if (argument === undefined || process.argv.length !== 3) {
  console.error('Usage: bun packages/ffigen/src/cli.ts path/to/ffi.config.ts');
  process.exit(1);
}

try {
  const path = resolve(argument);
  const url = pathToFileURL(path);
  const module = await import(url.href);
  const config: BindingConfig = module.default;
  const directory = dirname(path);
  const files = await generateBindings(config, directory);
  const output = resolve(directory, config.outDir);
  await mkdir(output, { recursive: true });
  const entries = Object.entries(files);
  for (const [name, contents] of entries) {
    const destination = join(output, name);
    await writeFile(destination, contents);
  }
  console.log(`Generated ${config.functions.length} bindings in ${output}`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}
