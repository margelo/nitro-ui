import { afterAll, beforeAll, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { generateBindings } from '../src/generate';
import type { BindingOptions } from '../src/generate';
import { typecheck } from '../src/tsc';

const fixture = resolve(import.meta.dir, 'fixtures');
const options: BindingOptions = {
  name: 'testLibrary',
  header: 'library.h',
  clangArgs: ['-I', '.', '-DTEST_FEATURE', '-fshort-enums'],
  functions: [
    'test_new', 'test_new_via_typedef', 'test_free', 'test_set_width', 'test_get_width',
    'test_set_enabled', 'test_get_enabled', 'test_set_direction',
    'test_get_direction', 'test_count', 'test_scalar', 'test_config', 'test_feature',
  ],
};
let directory: string;

function run(command: string[]): string {
  const result = Bun.spawnSync(command, { stdout: 'pipe', stderr: 'pipe' });
  const output = result.stdout.toString();
  const errors = result.stderr.toString();
  if (result.exitCode !== 0) throw new Error(`${command[0]} failed:\n${output}${errors}`);
  return output;
}

beforeAll(async () => {
  const root = tmpdir();
  const prefix = join(root, 'ffigen-test-');
  directory = await mkdtemp(prefix);
  // Install the workspace package into this isolated consumer's node_modules.
  const nodeModules = join(directory, 'node_modules');
  await mkdir(nodeModules, { recursive: true });
  const packageDirectory = resolve(import.meta.dir, '..');
  const packageLink = join(nodeModules, 'nitro-ffigen');
  await symlink(packageDirectory, packageLink, 'dir');
});

afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

test('generated native code and public handle types pass TypeScript checking', async () => {
  const files = await generateBindings(options, fixture);
  const entries = Object.entries(files);
  for (const [name, contents] of entries) {
    const path = join(directory, name);
    await writeFile(path, contents);
  }
  const consumer = join(directory, 'consumer.ts');
  await writeFile(consumer, `
import type { API, TestDirection, TestNodeRef, TestNodeConstRef } from './api';
const api: API = globalThis.testLibrary;
const node: TestNodeRef = api.test_new();
const nodeFromTypedef = api.test_new_via_typedef();
api.test_free(nodeFromTypedef);
testLibrary.test_set_width(node, 12);
testLibrary.test_get_width(node);
testLibrary.test_set_enabled(node, true);
const direction: TestDirection = testLibrary.TestForward;
testLibrary.test_set_direction(node, direction);
export const enabled: boolean = testLibrary.test_get_enabled(node);
export const count: number = testLibrary.test_count(node);
const config = testLibrary.test_config();
// @ts-expect-error Configuration pointers are not node pointers.
testLibrary.test_free(config);
declare const immutable: TestNodeConstRef;
testLibrary.test_get_width(immutable);
// @ts-expect-error An immutable pointer cannot be passed to a mutating API.
testLibrary.test_set_width(immutable, 12);
// @ts-expect-error Undeclared enum values are rejected.
testLibrary.test_set_direction(node, 1234);
// @ts-expect-error C booleans have a boolean public API.
testLibrary.test_set_enabled(node, 1);
// @ts-expect-error Public types must be imported, not accessed through a global namespace.
export type LegacyNode = testLibraryTypes.TestNodeRef;
// @ts-expect-error C type names must not leak into the global scope.
export declare const leaked: TestConfigRef;
`);
  const native = join(directory, 'native.ts');
  await typecheck([native]);
  await typecheck([consumer]);
});

test('enum adapters execute correctly with short enums and macro-generated values', async () => {
  const files = await generateBindings(options, fixture);
  const adapter = join(directory, 'ffigen_testLibrary_adapters.h');
  await writeFile(adapter, files['ffigen_testLibrary_adapters.h']!);
  const input = join(directory, 'adapter.c');
  await writeFile(input, `
#include <assert.h>
#include "ffigen_testLibrary_adapters.h"
struct TestNode { TestDirection direction; };
void test_set_direction(TestNodeRef node, TestDirection value) { node->direction = value; }
TestDirection test_get_direction(TestNodeConstRef node) { return node->direction; }
int main(void) {
  struct TestNode node = { TestNegative };
  assert(sizeof(TestDirection) == 1);
  assert(ffigen_testLibrary_test_get_direction(&node) == -2);
  ffigen_testLibrary_test_set_direction(&node, TestNext);
  assert(ffigen_testLibrary_test_get_direction(&node) == -1);
  ffigen_testLibrary_test_set_direction(&node, TestForward);
  assert(ffigen_testLibrary_test_get_direction(&node) == 8);
}
`);
  const executable = join(directory, 'adapter');
  run(['clang', '-std=c11', '-fshort-enums', '-Wall', '-Wextra', '-Werror', '-I', fixture, input, '-o', executable]);
  run([executable]);
});

test('multiple targets isolate public handles and share the package Hermes types', async () => {
  const sources: string[] = [];
  for (const name of ['firstLibrary', 'secondLibrary']) {
    const output = join(directory, name);
    await mkdir(output);
    const files = await generateBindings({ ...options, name }, fixture);
    const entries = Object.entries(files);
    for (const [filename, contents] of entries) {
      const path = join(output, filename);
      await writeFile(path, contents);
    }
    const native = join(output, 'native.ts');
    sources.push(native);
  }
  await typecheck(sources);
  const consumer = join(directory, 'multiple-targets.ts');
  await writeFile(consumer, `
import type { TestNodeRef as FirstNodeRef } from './firstLibrary/api';
import type { TestNodeRef as SecondNodeRef } from './secondLibrary/api';
const first: FirstNodeRef = firstLibrary.test_new();
const second: SecondNodeRef = secondLibrary.test_new();
firstLibrary.test_free(first);
secondLibrary.test_free(second);
// @ts-expect-error Independently generated libraries have distinct pointer brands.
secondLibrary.test_free(first);
`);
  await typecheck([consumer]);
});

test('standalone type checks inherit the shared compiler settings', async () => {
  const source = join(directory, 'shared-config.ts');
  await writeFile(source, `
export const groups = Object.groupBy([1, 2], value => value % 2);
// @ts-expect-error Indexed array access can return undefined.
export const first: number = [1, 2][0];
// @ts-expect-error Browser globals are not part of the shared libraries.
window.alert('test');
// @ts-expect-error Bun globals are not part of the generated bindings.
process.exit(0);
`);
  await typecheck([source]);

  await writeFile(source, `
export {};
const unused = 1;
`);
  const operation = typecheck([source]);
  const assertion = expect(operation);
  await assertion.rejects.toThrow("'unused' is declared but its value is never read");
});

test.each([
  ['test_struct', 'Unsupported C type'],
  ['test_anonymous_pointer', 'Unsupported C type "AnonymousValue *"'],
  ['test_callback', 'Unsupported C type'],
  ['test_buffer', 'Unsupported C type'],
  ['test_variadic', 'variadic'],
  ['test_unprototyped', 'full C function prototype'],
  ['test_wide', '32-bit range'],
  ['test_long_double', 'Unsupported C type'],
  ['missing_function', 'Function not found'],
])('rejects unsupported selection %s', async (name, message) => {
  const operation = generateBindings({ ...options, functions: [name] }, fixture);
  const assertion = expect(operation);
  await assertion.rejects.toThrow(message);
});

test('honors preprocessor flags and propagates Clang errors', async () => {
  const missingFeature = generateBindings({
    ...options, clangArgs: ['-I', '.'], functions: ['test_feature'],
  }, fixture);
  const featureAssertion = expect(missingFeature);
  await featureAssertion.rejects.toThrow('Function not found');
  const missingHeader = generateBindings({ ...options, header: 'missing.h' }, fixture);
  const headerAssertion = expect(missingHeader);
  await headerAssertion.rejects.toThrow('Clang could not parse');
});

test('generation is deterministic', async () => {
  const first = await generateBindings(options, fixture);
  const second = await generateBindings(options, fixture);
  const assertion = expect(second);
  assertion.toEqual(first);
});
