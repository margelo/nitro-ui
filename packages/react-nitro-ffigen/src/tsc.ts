import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import typescript from 'typescript/package.json';

const packageURL = import.meta.resolve('typescript/package.json');
const executableURL = new URL(typescript.bin.tsc, packageURL);
export const tscPath = fileURLToPath(executableURL);

export async function typecheck(sources: string[]): Promise<void> {
  const files: string[] = [];
  for (const source of sources) {
    const path = resolve(source);
    files.push(path);
  }
  const baseConfig = resolve(import.meta.dir, '../../../config/tsconfig.json');
  const root = tmpdir();
  const prefix = join(root, 'ffigen-tsconfig-');
  const directory = await mkdtemp(prefix);
  try {
    const config = {
      extends: baseConfig,
      compilerOptions: { composite: false, noEmit: true },
      files,
      include: [],
    };
    const contents = JSON.stringify(config, null, 2);
    const project = join(directory, 'tsconfig.json');
    await writeFile(project, contents);
    const child = Bun.spawnSync([process.execPath, tscPath, '--project', project], {
      stdout: 'pipe',
      stderr: 'pipe',
    });
    if (child.exitCode !== 0) {
      const output = child.stdout.toString();
      const errors = child.stderr.toString();
      throw new Error(`TypeScript checking failed:\n${output}${errors}`);
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const sources = process.argv.slice(2);
  if (sources.length === 0) {
    console.error('Usage: bun packages/react-nitro-ffigen/src/tsc.ts <source.ts> [...]');
    process.exit(1);
  }
  await typecheck(sources);
}
