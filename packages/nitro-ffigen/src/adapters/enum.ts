import type { FunctionBinding } from '../binding-types';

interface EnumAdapter {
  symbol: string;
  lines: string[];
}

/**
 * Generate a C wrapper when a function takes or returns an enum.
 *
 * Hermes represents our enum values as c_i32, but a C enum's underlying integer
 * type depends on the target and compiler flags (for example, -fshort-enums).
 * The wrapper exposes int32_t to Hermes and casts to/from the declared C types.
 * Compiling it with the library's headers and flags lets the C compiler handle
 * the actual enum ABI. Type resolution rejects constants outside int32_t range.
 * Functions without enum parameters or results need no enum adapter.
 */
export function generateEnumAdapter(
  binding: FunctionBinding,
  targetName: string,
): EnumAdapter | undefined {
  const hasEnumParameter = binding.parameters.some(parameter => parameter.type.kind === 'enum');
  const needsAdapter = binding.result.kind === 'enum' || hasEnumParameter;
  if (needsAdapter === false) return undefined;

  const symbol = `ffigen_${targetName}_${binding.name}`;
  const cParameters: string[] = [];
  const cArguments: string[] = [];
  for (const { name, type } of binding.parameters) {
    const cType = type.kind === 'enum' ? 'int32_t' : type.c;
    cParameters.push(`${cType} ${name}`);
    cArguments.push(`(${type.c})${name}`);
  }

  const { result } = binding;
  const cResult = result.kind === 'enum' ? 'int32_t' : result.c;
  const cParams = cParameters.length === 0 ? 'void' : cParameters.join(', ');
  const cArgs = cArguments.join(', ');
  const cCall = `${binding.name}(${cArgs})`;
  const statement = result.kind === 'void' ? `${cCall};` : `return (${cResult})${cCall};`;
  const lines = [
    `static inline ${cResult} ${symbol}(${cParams}) {`,
    `  ${statement}`,
    '}',
    '',
  ];
  return { symbol, lines };
}
