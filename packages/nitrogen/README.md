<a href="https://nitro.margelo.com/docs/concepts/nitrogen">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../../docs/static/img/banner-nitrogen-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../../docs/static/img/banner-nitrogen-light.png" />
    <img alt="Nitrogen" src="../../docs/static/img/banner-nitrogen-light.png" />
  </picture>
</a>

<br />

**Nitrogen** is a code-generator that takes TypeScript declarations and generates C++, Swift and Kotlin code and native bindings built on top of the [**react-native-nitro-modules**](../react-native-nitro-modules/) core APIs.

## Installation

Install [nitrogen](https://npmjs.org/nitrogen) as a `devDependency` in your Nitro Module:
```sh
npm i nitrogen -D
```

Then, generate your specs;

```sh
npx nitrogen
```

## Usage

Nitrogen fails if no specs are found or if a `.nitro.d.ts` file contains no HybridObjects. Files containing only helper types should use `.ts` or `.d.ts`.

See the [Nitrogen documentation](https://nitro.margelo.com/docs/concepts/nitrogen) for more information.

Author specs in `.nitro.d.ts` files. Classes use `export declare class` and contain declarations only. Nitrogen rejects legacy `.nitro.ts` files.

Run `npx nitrogen` after changing your specs and before building or publishing. Nitrogen generates an adjacent `.nitro/` runtime directory for each spec. Import from the relative `.nitro` path to get both the class and its instance type. Metro and the repository's Rolldown bundler resolve this layout without aliases, TypeScript path mappings, or custom resolvers.

Re-export runtime classes from your package entry point:

```ts
export { Response } from './specs/Response.nitro'
```

Use imported classes for `instanceof`. Public constructors and static methods are not supported.

For `Response.nitro.d.ts`, Nitrogen writes these files beside the authored spec:

```text
Response.nitro.d.ts
Response.nitro/
  index.js
  package.json
  .gitattributes
```

TypeScript resolves `./Response.nitro` to the authored `Response.nitro.d.ts`; the bundler resolves it to `Response.nitro/index.js`. The generated `package.json` declares `"type": "commonjs"` and `"main": "./index.js"`, so the runtime keeps its CommonJS format inside an ESM package. There is no second generated declaration file. A spec may contain several HybridObject classes; its runtime module exports all of them. Spec basenames may repeat in different folders, but HybridObject class names must be unique within a library.

The generated JavaScript uses getters to fetch each native class on first access and cache it. The repository's Rolldown bundler preserves this behavior. Other module transforms may read the getters while importing or re-exporting classes, which resolves those classes eagerly. This layout targets Metro and Rolldown; direct Node ESM directory imports are unsupported.

The authored spec contains declarations only. Put runtime code in a separate `.ts` file and import from `./Response.nitro`. Only HybridObject classes may be exported as runtime values from a spec. Put runtime enums, constants, and functions in ordinary `.ts` files. Interfaces and type aliases can be exported directly; use `export type` for export clauses and re-exports.

Commit the generated `.nitro/` directories and include them when publishing. Publish the authored `.nitro.d.ts` specs, their referenced types, and `nitro.json`. Preserve the relative paths between these files. Downstream Nitrogen runs read the original declarations. The `--out` option controls native output, while runtime directories always stay beside their authored specs.

Directories ending in `.nitro` inside Nitrogen's scan path are reserved for generated output. Nitrogen removes them when the adjacent `.nitro.d.ts` spec no longer exists, respecting `ignorePaths`. Do not put handwritten files in these directories.

## Platform decorators

HybridObject specs use `export declare class` exclusively. Each class declares its own platforms with `@iOS` or `@Android`:

```ts
import { iOS, type HybridObject } from 'nitro-modules'

@iOS({
  language: 'swift',
  implementation: { className: 'HybridImage' },
})
export declare class Image extends HybridObject {
  readonly width: number
  readonly height: number
}
```

Swift implementations use `{ className }` and must be defined in the same Swift module as the generated spec. C++ uses `{ include, className, namespace? }`, and Kotlin uses `{ className, package? }`. Namespace and package are optional arrays of segments within the declaring spec’s own `nitro.json` project. Omit them or use `[]` for that project’s `cxxNamespace` or `androidNamespace`. For a project configured with `['image']`, `['internal']` selects `margelo::nitro::image::internal` in C++ or `com.margelo.nitro.image.internal` in Kotlin. Imported specs use their owning project’s config. These options cannot select a namespace or package outside that project, and `null` is invalid. C++ headers include delimiters, such as `'<MyModule/HybridImage.hpp>'` or `'"HybridImage.hpp"'`.

Choose `implementation` or `allowMultipleImplementations: true` for each platform. `allowInheritance` defaults to `false`; inheritable bases must use `allowMultipleImplementations: true`. The generic `HybridObject<{ ... }>` platform argument is no longer supported. Ordinary interfaces remain supported as data types.
