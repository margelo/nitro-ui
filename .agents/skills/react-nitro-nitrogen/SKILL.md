---
name: react-nitro-nitrogen
description: Apply react-nitro's review conventions when editing Nitrogen generators, type models, imports, or autolinking.
---

- Avoid nested ternaries and ternaries inside generated-code templates, including conditional newlines.
- Write emitted statements in multiline templates instead of escaped `\n` strings. `.join('\n')` separators are fine.
- Name generated bodies by direction, e.g. `swiftToCppConverterCode`, before passing them to helpers. Use typed options objects destructured in the parameter list for helpers with multiple code fragments.
- Compute cases, deduplicated values, and comparisons before templates; place their `.join(...)` inside the template. Shared renderers such as `getImportsCode()` can return complete strings.
- Use language `switch` statements and pass import context through nested wrappers. Avoid `??=` when it hides initialization.
- Use `getImportCode()` / `getImportsCode()` for import rendering and deduplication. Model declaration and implementation dependencies separately; do not repair them by comparing emitted strings or overriding descriptors at the caller.
- Collect module dependencies from specs and their type graph, including nested types and inheritance. Preserve ownership through wrapping; do not infer modules from include paths.
- Put type-specific policy on the type representation rather than adding kind checks to shared emitters.
- Accept incidental blank lines from empty include blocks. Avoid arbitrary gaps between related literal includes.
