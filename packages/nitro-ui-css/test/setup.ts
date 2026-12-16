// The bundler sets __DEV__ in app builds, and tests run without it.
Object.defineProperty(globalThis, '__DEV__', { value: true })
