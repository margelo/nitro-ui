import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateEnumAdapter } from './adapters/enum';
import type { FunctionBinding, Parameter, Type } from './binding-types';
import type { AstNode } from './clang-ast-types';

/**
 * The main generator that turns a c header into TypeScript bindings.
 */

export interface BindingOptions {
  /** C include spelling, for example yoga/Yoga.h. */
  header: string;
  /** Global object installed by the compiled Hermes unit. */
  name: string;
  /** Explicit public function allowlist. Unsupported selections are errors. */
  functions: string[];
  /** Include paths, defines, target and SDK flags for the actual library build. */
  clangArgs?: string[];
  clang?: string;
}

export interface BindingConfig extends BindingOptions {
  outDir: string;
}

// Map of c-scalar types to shermes ffi type names
const nativeTypes = new Map([
  ['char', 'c_char'],
  ['signed char', 'c_schar'],
  ['unsigned char', 'c_uchar'],
  ['short', 'c_short'],
  ['unsigned short', 'c_ushort'],
  ['int', 'c_int'],
  ['unsigned int', 'c_uint'],
  ['long', 'c_long'],
  ['unsigned long', 'c_ulong'],
  ['long long', 'c_longlong'],
  ['unsigned long long', 'c_ulonglong'],
  ['float', 'c_float'],
  ['double', 'c_double'],
]);

function identifier(value: string): void {
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) return;
  throw new Error(`Invalid identifier: ${value}`);
}

function constantValue(node: AstNode): string | undefined {
  if (node.kind === 'ConstantExpr' && node.value !== undefined) {
    return node.value;
  }
  for (const child of node.inner ?? []) {
    const value = constantValue(child);
    if (value !== undefined) return value;
  }
  return undefined;
}

function wrapperType(type: Type): string {
  switch (type.kind) {
    case 'pointer': return 'c_ptr';
    case 'boolean': return 'boolean';
    case 'void': return 'void';
    default: return 'number';
  }
}

/**
 * To parse a library's C header we use clang, which gives us a structured JSON representation.
 */
async function parseHeader(options: BindingOptions, cwd: string): Promise<AstNode> {
  if (/^[A-Za-z0-9_./+-]+$/.test(options.header) === false) {
    throw new Error('header must be a C include path without quotes or newlines');
  }
  const temporaryRoot = tmpdir();
  const prefix = join(temporaryRoot, 'shermes-ffigen-');
  const directory = await mkdtemp(prefix);
  try {
    // We create a temporary c file that include's the library's header
    const input = join(directory, 'input.c');
    await writeFile(input, `#include <${options.header}>\n`);
    // We use clang to get an AST dump of the library's header file
    const command = [
      options.clang ?? 'clang', '-x', 'c', '-std=c11',
      ...options.clangArgs ?? [],
      '-Xclang', '-ast-dump=json', '-fsyntax-only', input,
    ];
    const process = Bun.spawn(command, { cwd, stdout: 'pipe', stderr: 'pipe' });
    const output = new Response(process.stdout);
    const errors = new Response(process.stderr);
    const [stdout, stderr, exitCode] = await Promise.all([
      output.text(), errors.text(), process.exited,
    ]);
    if (exitCode !== 0) {
      throw new Error(`Clang could not parse ${options.header}:\n${stderr}`);
    }
    return JSON.parse(stdout) as AstNode;
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export async function generateBindings(
  options: BindingOptions,
  cwd: string,
): Promise<Record<string, string>> {
  identifier(options.name);
  if (options.functions.length === 0) {
    throw new Error('Select at least one function');
  }
  const selected = new Set(options.functions);
  if (selected.size !== options.functions.length) {
    throw new Error('The function allowlist contains duplicates');
  }
  const ast = await parseHeader(options, cwd);
  const declarations = new Map<string, AstNode>();
  const enums = new Map<string, AstNode>();
  const typedefs = new Map<string, AstNode>();
  for (const node of ast.inner ?? []) {
    if (node.name === undefined) continue;
    if (node.kind === 'FunctionDecl') declarations.set(node.name, node);
    if (node.kind === 'TypedefDecl') typedefs.set(node.name, node);
    if (node.kind === 'EnumDecl') enums.set(node.name, node);
  }

  const publicTypes = new Map<string, string>();
  const constants = new Map<string, string>();

  function namesAnonymousRecord(node: AstNode): boolean {
    if (node.kind === 'RecordType') return node.decl?.name === '';
    return node.inner?.some(namesAnonymousRecord) ?? false;
  }

  function resolveRecord(
    spelling: string,
    visiting = new Set<string>(),
  ): { name: string; constant: boolean } | undefined {
    const constant = spelling.startsWith('const ');
    const unqualified = constant ? spelling.slice(6) : spelling;
    if (/^(struct|union) [A-Za-z_][A-Za-z0-9_]*$/.test(unqualified)) {
      return { name: unqualified, constant: constant };
    }
    const typedef = typedefs.get(unqualified);
    if (typedef?.type === undefined || visiting.has(unqualified) || namesAnonymousRecord(typedef)) return undefined;
    visiting.add(unqualified);
    const record = resolveRecord(typedef.type.qualType, visiting);
    if (record === undefined) return undefined;
    return { name: record.name, constant: constant || record.constant };
  }

  function resolveType(spelling: string, visiting = new Set<string>()): Type {
    const trimmed = spelling.trim();
    // Top-level const has no effect for scalar values passed by value.
    const name = trimmed.endsWith('*') ? trimmed : trimmed.replace(/^const /, '');
    const native = nativeTypes.get(name);
    if (native !== undefined) {
      return { kind: 'scalar', native, public: 'number', c: spelling };
    }
    if (name === '_Bool' || name === 'bool') {
      return { kind: 'boolean', native: 'c_bool', public: 'boolean', c: spelling };
    }
    if (name === 'void') {
      return { kind: 'void', native: 'void', public: 'void', c: spelling };
    }
    const typedef = typedefs.get(name);
    if (typedef?.type !== undefined) {
      if (visiting.has(name)) throw new Error(`Recursive typedef: ${name}`);
      visiting.add(name);
      const resolved = resolveType(typedef.type.qualType, visiting);
      if (resolved.public !== name) publicTypes.set(name, resolved.public);
      return { ...resolved, public: name, c: spelling };
    }
    const pointee = /^(.+) \*$/.exec(name)?.[1];
    const record = pointee === undefined ? undefined : resolveRecord(pointee);
    if (record !== undefined) {
      const constant = record.constant ? 'boolean' : 'false';
      const publicType = `Pointer<"${record.name}", ${constant}>`;
      return { kind: 'pointer', native: 'c_ptr', public: publicType, c: spelling };
    }
    if (name.startsWith('enum ')) {
      const enumName = name.slice(5);
      const enumeration = enums.get(enumName);
      if (enumeration === undefined) throw new Error(`Incomplete enum: ${name}`);
      const values: string[] = [];
      let next = 0n;
      for (const member of enumeration.inner ?? []) {
        if (member.kind !== 'EnumConstantDecl' || member.name === undefined) continue;
        const explicit = constantValue(member);
        const value = explicit === undefined ? next : BigInt(explicit);
        // The enum adapter exposes int32_t to Hermes; every constant must fit.
        if (value < -2147483648n || value > 2147483647n) {
          throw new Error(`Enum ${enumName} exceeds the supported signed 32-bit range`);
        }
        const text = value.toString();
        constants.set(member.name, text);
        values.push(text);
        next = value + 1n;
      }
      if (values.length === 0) throw new Error(`Empty enum: ${enumName}`);
      const unique = new Set(values);
      const literals = [...unique];
      const publicType = literals.join(' | ');
      publicTypes.set(enumName, publicType);
      return { kind: 'enum', native: 'c_i32', public: enumName, c: spelling };
    }
    throw new Error(`Unsupported C type "${spelling}"; v1 supports scalars, enums and opaque struct/union pointers`);
  }

  const functions: FunctionBinding[] = [];
  for (const name of options.functions) {
    identifier(name);
    const declaration = declarations.get(name);
    if (declaration?.type === undefined) throw new Error(`Function not found: ${name}`);
    const signature = declaration.type.qualType;
    if (declaration.variadic || signature.includes('...')) {
      throw new Error(`${name}: variadic functions are not supported`);
    }
    if (signature.endsWith('()')) {
      throw new Error(`${name}: a full C function prototype is required`);
    }
    if (signature.includes('__attribute__')) {
      throw new Error(`${name}: attributed calling conventions are not supported`);
    }
    const opening = signature.indexOf('(');
    if (opening < 0 || signature.includes('(*')) {
      throw new Error(`${name}: unsupported function signature ${signature}`);
    }
    const resultSpelling = signature.slice(0, opening);
    try {
      const result = resolveType(resultSpelling);
      const parameters: Parameter[] = [];
      for (const parameter of declaration.inner ?? []) {
        if (parameter.kind !== 'ParmVarDecl' || parameter.type === undefined) continue;
        const parameterName = parameter.name ?? `arg${parameters.length}`;
        const type = resolveType(parameter.type.qualType);
        parameters.push({ name: `_${parameterName}`, type });
      }
      functions.push({ name, parameters, result });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`${name}: ${message}`);
    }
  }

  const source: string[] = [
    '// Generated by nitro-ffigen. Do not edit.',
    '/// <reference path="./native.d.ts" />',
    '"use strict";',
    '',
  ];
  const nativeApi: string[] = [];
  const publicApi: string[] = [];
  const adapterName = `ffigen_${options.name}_adapters.h`;
  const adapters = [
    '// Generated by nitro-ffigen. Do not edit.',
    '#pragma once',
    '#include <stdint.h>',
    `#include <${options.header}>`,
    '',
  ];
  const body = ['(function () {'];
  const exported: string[] = [];

  for (const binding of functions) {
    const adapter = generateEnumAdapter(binding, options.name);
    let symbol = binding.name;
    let include = options.header;
    if (adapter !== undefined) {
      symbol = adapter.symbol;
      include = adapterName;
      adapters.push(...adapter.lines);
    }
    const index = exported.length;
    const nativeParameters: string[] = [];
    const wrapperParameters: string[] = [];
    const publicParameters: string[] = [];
    const argumentsList: string[] = [];
    const conversions: string[] = [];
    for (const parameter of binding.parameters) {
      const { name, type } = parameter;
      nativeParameters.push(`${name}: ${type.native}`);
      const parameterType = wrapperType(type);
      wrapperParameters.push(`${name}: ${parameterType}`);
      publicParameters.push(`${name}: ${type.public}`);
      if (type.kind === 'boolean') {
        const converted = `nativeArg${argumentsList.length}`;
        conversions.push(`    const ${converted} = ${name} ? 1 : 0;`);
        argumentsList.push(converted);
      } else {
        argumentsList.push(name);
      }
    }
    const nativeParams = nativeParameters.join(', ');
    const wrapperParams = wrapperParameters.join(', ');
    const publicParams = publicParameters.join(', ');
    const argumentsText = argumentsList.join(', ');
    const { result } = binding;
    const wrapperResult = wrapperType(result);
    nativeApi.push(`    ${binding.name}: (${wrapperParams}) => ${wrapperResult};`);
    publicApi.push(`  ${binding.name}(${publicParams}): ${result.public};`);
    body.push(
      `  const native_${index} = $SHBuiltin.extern_c(`,
      `    { include: "${include}" },`,
      `    function ${symbol}(${nativeParams}): ${result.native} { throw 0; },`,
      '  );',
      `  function call_${index}(${wrapperParams}): ${wrapperResult} {`,
      ...conversions,
    );
    const call = `native_${index}(${argumentsText})`;
    if (result.kind === 'boolean') {
      body.push(`    const result = ${call};`, '    return result !== 0;');
    } else if (result.kind === 'void') {
      body.push(`    ${call};`);
    } else {
      body.push(`    return ${call};`);
    }
    body.push('  }', '');
    exported.push(`${binding.name}: call_${index}`);
  }
  for (const [name, value] of constants) {
    if (selected.has(name)) throw new Error(`Enum constant conflicts with function: ${name}`);
    nativeApi.push(`    ${name}: number;`);
    publicApi.push(`  readonly ${name}: ${value};`);
    exported.push(`${name}: ${value}`);
  }
  const exportList = exported.join(', ');
  source.push(...body);
  source.push(`  globalThis.${options.name} = { ${exportList} };`, '})();', '');
  const types = [
    '// Generated public types. Import in the app, not the native compilation.',
    'declare const pointer: unique symbol;',
    'type Pointer<Record extends string, Const extends boolean> = {',
    '  readonly [pointer]: readonly [Record, Const];',
    '};',
    '',
  ];
  for (const [name, type] of publicTypes) types.push(`export type ${name} = ${type};`);
  types.push(
    '',
    'export interface API {',
    ...publicApi,
    '}',
    '',
    'declare global {',
    `  var ${options.name}: API;`,
    '}',
    '',
  );
  const nativeDeclaration = [
    '// Generated native API types. Include only when checking native.ts.',
    'import type {} from "nitro-ffigen/hermes";',
    '',
    'declare global {',
    `  var ${options.name}: {`,
    ...nativeApi,
    '  };',
    '}',
    '',
  ];
  return {
    'native.ts': source.join('\n'),
    'api.d.ts': types.join('\n'),
    'native.d.ts': nativeDeclaration.join('\n'),
    [adapterName]: adapters.join('\n'),
  };
}
