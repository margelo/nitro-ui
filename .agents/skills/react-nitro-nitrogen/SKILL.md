---
name: react-nitro-nitrogen
description: Apply react-nitro's review conventions when editing Nitrogen generators, type models, imports, or autolinking.
---

## Language branching

Prefer `switch (language)` over `if` chains, ternaries, or language checks inside inline returns. Language has three cases and may gain more; keep the alternatives visible and extensible. When collecting imports, append to a shared result and return it after the switch. Pass import context through nested wrappers.

## Keep emitted code visible

- Avoid nested ternaries. Use `if`/`else` or `switch` outside templates to select generated bodies.
- Do not put ternaries inside generated-code templates, including conditional whitespace or newlines.
- Write emitted statements in multiline template literals with `.trim()` instead of escaped `\n` strings. `.join('\n')` separators are fine.
- Compute cases, deduplicated values, and comparisons before templates; place their `.join(...)` inside the template. Shared renderers such as `getImportsCode()` can return complete strings.
- Name bodies by direction, e.g. `swiftToCppConverterCode`, `cppToSwiftConverterCode`, or `jsToSwiftConverterCode`. Pass those variables to helpers instead of burying multiline strings in arguments or object properties.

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

## Name helper arguments

For helpers with several code fragments or types, use a typed options object destructured immediately in the parameter list. Follow `createSwiftConverter` and `createSwiftJSIConverter`; every argument's purpose should be visible at the call:

```ts
const converterFiles = createSwiftConverter({
  name: type.name,
  cppType: enumType,
  swiftType: type,
  fromSwift: swiftToCppConverterCode,
  toSwift: cppToSwiftConverterCode,
})
```

## Imports and type policy

- Avoid `??=` when it hides initialization.
- Use `getImportCode()` / `getImportsCode()` for import rendering and deduplication. Model declaration and implementation dependencies separately; do not repair them by comparing emitted strings or overriding descriptors at the caller.
- Collect module dependencies from specs and their type graph, including nested types and inheritance. Preserve ownership through wrapping; do not infer modules from include paths.
- Put type-specific policy on the type representation rather than adding kind checks to shared emitters.
- Accept incidental blank lines from empty include blocks. Avoid arbitrary gaps between related literal includes.
