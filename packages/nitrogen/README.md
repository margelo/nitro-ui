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

HybridObject specs use `export declare class` exclusively. Ordinary interfaces and type aliases remain supported for data types used by a spec.
