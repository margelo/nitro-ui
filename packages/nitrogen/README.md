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
