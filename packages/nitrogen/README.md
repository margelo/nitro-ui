<a href="https://nitro.margelo.com/docs/concepts/nitrogen">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../../docs/static/img/banner-nitrogen-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../../docs/static/img/banner-nitrogen-light.png" />
    <img alt="Nitrogen" src="../../docs/static/img/banner-nitrogen-light.png" />
  </picture>
</a>

<br />

Nitrogen generates C++ and Swift bindings from TypeScript class declarations using the [nitro-modules](../nitro-modules/) APIs.

## Installation

Install [nitrogen](https://npmjs.org/nitrogen) as a `devDependency` in your Nitro Module:

```sh
npm i nitrogen -D
```

Run it from the directory containing your `nitro.json`:

```sh
npx nitrogen
```

## Usage

Nitrogen fails if no specs are found or if a `.nitro.d.ts` file contains no HybridObjects. Files containing only helper types should use `.ts` or `.d.ts`.

Declare and export a class in an `*.nitro.d.ts` file:

```ts
// Image.nitro.d.ts
import { iOS, type HybridObject } from 'nitro-modules'

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridImage',
  },
})
export declare class Image extends HybridObject {
  public constructor(width: number, height: number)
  static square(size: number): Image
  readonly width: number
  readonly height: number
}
```

Run `npx nitrogen` after changing your specs and before building or publishing. Nitrogen generates an adjacent `Image.nitro/` directory containing the runtime class exports. Import from `./Image.nitro` to get both the class and its instance type. Metro and the repository's Rolldown bundler resolve this layout without aliases, TypeScript path mappings, or custom resolvers. The authored declaration file never reaches the bundler, so no decorator transform is needed.

Implement `HybridImage` in the same Swift module as the generated spec. C++ calls the generated `_cxx` Swift helper, which invokes `HybridImage(width:height:)` for the constructor and `HybridImage.square(size:)` for the static method. Missing native types or signatures produce compiler errors in the generated bridge.

The `implementation` object identifies the native type and, for C++ or Kotlin, its namespace or package:

| Language | Implementation |
| --- | --- |
| Swift | `{ className: 'HybridImage' }` |
| C++ | `{ include: '<MyImages/HybridImage.hpp>', className: 'HybridImage' }` |
| Kotlin | `{ className: 'HybridImage' }` |

C++ `namespace` and Kotlin `package` are optional arrays of segments within the declaring spec's own `nitro.json` project. Omit them or use `[]` for that project's `cxxNamespace` or `androidNamespace`. For a project configured with `['image']`, `['internal']` selects `margelo::nitro::image::internal` or `com.margelo.nitro.image.internal`. Imported specs use their owning project's config. These options cannot select a namespace or package outside that project, and `null` is invalid. The C++ `include` must contain angle brackets or double quotes, for example `'<MyImages/HybridImage.hpp>'` or `'"HybridImage.hpp"'`. Nitrogen uses that header and the fully qualified C++ class name; the header filename can differ from the class name. Kotlin metadata is typed and validated, but Android generation is not implemented yet.

Use `@iOS({ ... })` and `@Android({ ... })` to declare platform options. Decorators require TypeScript 5 or newer; standard decorators work without `experimentalDecorators`. Nitrogen reads literal objects, arrays, strings, and booleans from the source. Variables, spreads and computed values are unsupported. The imported helpers provide argument checking. Decorators in the authored declarations are metadata for Nitrogen and never execute at runtime.

Public constructors and static methods require `implementation` on every declared platform. A spec can declare at most one constructor. Declare a single public constructor to enable `new`; Nitrogen rejects constructor overloads during generation.

The `HybridObject` base constructor is protected. Omit the constructor, or declare it protected or private, for objects created by native APIs. `implementation` alone does not enable JavaScript construction: Nitrogen only generates and registers a native constructor adapter for an explicitly declared public constructor. Otherwise, native code must create instances and return them through another HybridObject API, such as a method or a property. The class and prototype are still registered, so imports, `instanceof`, and declared static methods work. TypeScript rejects `new` for these classes, and calling their constructor from JavaScript throws that the class has no public constructor.

Every platform decorator must choose `implementation` or `allowMultipleImplementations: true`. `implementation` selects the concrete Swift type stored by the bridge. Every Swift instance of that spec must be an instance of the selected class. Use `allowMultipleImplementations: true` for a spec with several native implementations, such as an image backed by either UIImage or CGImage; the Swift bridge stores the spec protocol existential.

`allowInheritance` defaults to `false`. Set it to `true` to let another Nitrogen spec extend this spec on that platform. Specs with a concrete `implementation` cannot enable inheritance; an inheritable base spec must use `allowMultipleImplementations: true`. Swift specs with inheritance disabled get a final generated C++ wrapper. The abstract C++ spec remains inheritable by native implementations; mark native implementation classes final in their own language when appropriate.

## Importing classes

Import classes using the spec path without `.d.ts`. Each import provides both the instance type and the native constructor:

```ts
import { HybridObject } from 'nitro-modules'
import { Image } from './Image.nitro'

const image: Image = new Image(640, 480)
const square = Image.square(128)
console.log(image instanceof Image) // true
console.log(image instanceof HybridObject) // true
```

Re-export the class from your package entry point. Consumers import it from your package name:

```ts
export { Image } from './Image.nitro'
```

The exported `HybridObject` is the abstract native base class. Its prototype is the root of every generated class's prototype chain, so `instanceof` uses ordinary JavaScript behavior without a custom `Symbol.hasInstance`. TypeScript rejects construction of the abstract base, and its native constructor also throws if called from JavaScript. Its declaration is paired with a JavaScript module that retrieves and caches the native base class on first access.

For `Image.nitro.d.ts`, Nitrogen writes these files beside the authored spec:

```text
Image.nitro.d.ts
Image.nitro/
  index.js
  package.json
  .gitattributes
```

TypeScript resolves `./Image.nitro` to the authored `Image.nitro.d.ts`; the bundler resolves it to `Image.nitro/index.js`. The generated `package.json` declares `"type": "commonjs"` and `"main": "./index.js"`, so the runtime keeps its CommonJS format inside an ESM package. There is no second generated declaration file. A spec may contain several HybridObject classes; its runtime module exports all of them. Spec basenames may repeat in different folders, but HybridObject class names must be unique within a library.

The generated JavaScript uses getters to fetch each native class on first access and cache it. The repository's Rolldown bundler preserves this behavior. Other module transforms may read the getters while importing or re-exporting classes, which resolves those classes eagerly. This layout targets Metro and Rolldown; direct Node ESM directory imports are unsupported.

The authored spec contains declarations only. Put runtime code, such as `new Image(...)` or `Image.square(...)`, in a separate `.ts` file and import from `./Image.nitro`. Only HybridObject classes may be exported as runtime values from a spec. Put runtime enums, constants, and functions in ordinary `.ts` files. Interfaces and type aliases can be exported directly; use `export type` for export clauses and re-exports.

Commit the generated `.nitro/` directories and include them when publishing. Publish the authored `.nitro.d.ts` specs with their decorators intact, their referenced types, and `nitro.json`. Preserve the relative paths between these files. Downstream Nitrogen runs read the original decorated declarations; ordinary declaration bundling can strip that metadata. The `--out` option controls native output, while runtime directories always stay beside their authored specs.

Directories ending in `.nitro` inside Nitrogen's scan path are reserved for generated output. Nitrogen removes them when the adjacent `.nitro.d.ts` spec no longer exists, respecting `ignorePaths`. Do not put handwritten files in these directories.

## Inheritance

Extend one declared HybridObject class whose decorator enables `allowInheritance`. Each class declares its own platforms and implementation mode:

```ts
// Resources.nitro.d.ts
import { iOS, type HybridObject } from 'nitro-modules'

@iOS({
  language: 'swift',
  allowMultipleImplementations: true,
  allowInheritance: true,
})
export declare class Resource extends HybridObject {}

@iOS({
  language: 'swift',
  implementation: {
    className: 'HybridFile',
  },
})
export declare class File extends Resource {
  public constructor(path: string)
}
```

Platform options are not inherited. A child may select a subset of its parent's platforms, but must declare its own decorator and implementation mode for each selected platform. If the parent has a public constructor, the derived spec must explicitly declare a public constructor of its own or a protected constructor. Swift's generated protocol and base class each inherit their counterpart from the parent spec.

## Migration and current limits

Move constructor registration from `nitro.json.autolinking` into each spec's decorator `implementation` object and public constructor, then remove the `autolinking` field. Keep the namespace and build-module settings in `nitro.json`. Replace interface specs and `HybridObject<{ ... }>` platform arguments with decorated class declarations extending plain `HybridObject`. Use `allowInheritance: true` for inheritable specs, and `allowMultipleImplementations: true` for those bases. Rename `.nitro.ts` specs to `.nitro.d.ts`, use `export declare class`, and run Nitrogen. Import or re-export classes from their relative `.nitro` paths. Nitrogen rejects `.nitro.ts` files and only selects `.nitro.d.ts` files as generation targets; ordinary `.ts` and `.d.ts` dependencies can still supply referenced types.

Android/Kotlin generation is not implemented. Constructor and method overloads, rest parameters, static properties, generic specs and declaration merging are unsupported.

Cross-package Swift class inheritance supports the class bindings described above. Reusing the same callback/promise helper types in multiple Swift modules still hits an existing helper-conformance generation limitation.

Use `new` for construction. JSI host functions currently also permit direct calls to native constructors.

JavaScript-authored subclasses are unsupported. Public constructors remain public, so TypeScript can accept `class Child extends Image`. This is not enforced by a private constructor. JSI host functions do not receive `new.target`; the native constructor returns an object with `Image.prototype`, so `new Child(...) instanceof Child` is false and methods declared on `Child.prototype` are unavailable. Declare inheritance in the native specs instead.
