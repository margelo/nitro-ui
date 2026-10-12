---
name: react-nitro-typescript
description: Apply react-nitro's typing rules when writing or reviewing TypeScript and TSX, including Nitrogen and generated TypeScript.
---

- Never use `as` type assertions, including `as const`, or angle-bracket type assertions.
- Define APIs with explicit parameter and return types, typed objects, or generics so values have the correct types from the start. Use `satisfies` to check compatibility while preserving inference.
- Never use `any`, explicitly or implicitly. Use concrete types or generics for known values and `unknown` for data that has not been validated.
- When parsing unknown data, validate it with `zod` or an equivalent runtime schema validator and derive the type from the schema. `satisfies` does not validate runtime data.
- Never use non-null assertions (`value!`) or definite-assignment assertions (`field!: Type`). Model optional values and initialization accurately, and narrow or handle missing values explicitly.
- Use `.map`, `for (const value of values)`, or `.forEach` to work with elements directly. When an index is also needed, use `.entries()` or the callback's index parameter. Avoid index-based loops that require unchecked element lookups; when a lookup is necessary, check and handle a missing result.
