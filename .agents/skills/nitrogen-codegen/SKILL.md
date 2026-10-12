---
name: nitrogen-codegen
description: Change or review Nitrogen's TypeScript generator, type mappings, generated converters, imports, and autolinking output in react-nitro. Use when editing generator source or diagnosing generated bindings.
---

# Nitrogen code generation

Write the generator so a reviewer can see both its branches and the code each branch emits. The generated C++, Swift, or Kotlin is part of the review.

## Find the source of the output

- `packages/nitrogen/src/nitrogen.ts` discovers `*.nitro.ts` inputs and writes generated files.
- `packages/nitrogen/src/syntax/types/` models the shared types; `syntax/swift/types/` models their Swift representations.
- `packages/nitrogen/src/syntax/swift/` emits Swift bindings and their C++ converters. `SwiftHybridMethod.ts` emits method forwarding.
- `packages/nitrogen/src/autolinking/ios/` emits bridge headers, umbrellas, and build integration. `syntax/getImportCode.ts` separates declaration and implementation imports. `syntax/getModuleDependencies.ts` collects external module dependencies for the umbrella.
- Consumer specs and `nitro.json` live in `packages/react-nitro-core`, `packages/react-nitro-networking`, and `packages/react-nitro-renderer`. Their tracked output lives under `nitrogen/generated/`.

Edit the TypeScript source and regenerate affected consumers. Do not fix generated output by hand. Inspect the current branch before relying on an API from another PR in a stack.

## Keep emitted code visible

- Avoid nested ternaries. Use `if`/`else` or `switch` for branches that select generated bodies.
- Do not put ternaries inside generated-code templates, including conditional whitespace or newlines.
- Use multiline template literals with `.trim()` for multiple emitted statements. Do not pack them into strings with manually written `\n` escapes. Array `.join('\n')` separators are fine.
- Compute case lists, deduplicated values, comparisons, and other collections before the template. Put the final `.join(...)` at the insertion point so its purpose is visible.
- Give generated bodies names that express their direction: `swiftToCppConverterCode`, `cppToSwiftConverterCode`, `jsToSwiftConverterCode`, `swiftToJSConverterCode`, and `jsCanConvertCode`.
- Pass those variables to generator helpers. Do not bury a multiline body in a call argument or object property initializer.

For example, keep the branch outside the emitted body:

```ts
let cppForwardBody: string
if (method.returnType.kind === 'void') {
  cppForwardBody = `
${cppForwardCall};
`.trim()
} else {
  cppForwardBody = `
auto __result = ${cppForwardCall};
return ${getSwiftConverter(method.returnType)}::fromSwift(__result);
`.trim()
}
```

For enum validation, build `enumMemberValues`, deduplicate them into `enumValues`, and map `enumMemberComparisons` before the template. Insert `${enumMemberComparisons.join(' && ')}` inside it. Do not combine `new Set`, spread, `map`, and `join` inline in the generated C++ condition.

## Name helper arguments

For helpers with several related code fragments or types, use a typed options object destructured immediately in the parameter list. Follow `SwiftConverter.ts` and `SwiftJSIConverter.ts`; callers should reveal the role of every fragment:

```ts
...createSwiftConverter({
  name: type.name,
  cppType: enumType,
  swiftType: type,
  fromSwift: swiftToCppConverterCode,
  toSwift: cppToSwiftConverterCode,
  imports,
})
```

Keep the implementation interface beside the helper. Prefer domain names such as `CppElementType` and `SwiftElementType` when both representations occur together.

## Make conversion types explicit

`getSwiftConverter(type)` emits `SwiftConverter<CppType, SwiftType>`. Nitrogen knows both representations, so generated calls should pass both instead of recursively deciding whether the target is necessary.

Keep call generation separate from specialization declarations. `SwiftType.requiresExplicitSwiftTarget` controls the declaration; it does not make generated calls omit the second argument. For default mappings, container recursion, and module-specific wrappers, follow the [converter type rules](../nitro-swift-cxx/SKILL.md#choose-converter-types-explicitly).

## Review the generated result

Keep related includes together without unexplained empty lines. Preserve semantic include ordering: a declaration can use a forward-declared type, while conversion bodies may require the complete Swift-generated definition. Inspect `createSwiftUmbrellaHeader.ts` before moving converter includes.

Check both generator and output for indentation, branches, imports, duplicate declarations, and signature consistency. A cleaner template is not enough if its generated code becomes harder to read.

## Validate the result

Use the [shared verification guide](../react-nitro-contributor/references/verification.md) for commands. Build Nitrogen before running package `specs` scripts because they execute its `lib` entry point. For a refactor intended to preserve output, compare emitted files before and after. For changed signatures or interop behavior, compile a representative generated consumer.
