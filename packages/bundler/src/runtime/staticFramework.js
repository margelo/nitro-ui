// Wrap each Rolldown chunk as a CommonJS module. Framework modules live for the
// lifetime of the JS runtime. A second app entry gets a fresh app module cache.
function createChunkLoader(factories, requireFramework) {
  const cache = Object.create(null)
  function require(id) {
    const cached = cache[id]
    if (cached !== undefined) return cached.exports
    const factory = factories[id]
    if (factory === undefined) {
      if (requireFramework !== undefined) return requireFramework(id)
      throw new Error('Missing native framework chunk ' + id)
    }
    const module = { exports: {} }
    cache[id] = module
    try {
      factory(require, module, module.exports)
    } catch (error) {
      delete cache[id]
      throw error
    }
    return module.exports
  }
  return require
}
