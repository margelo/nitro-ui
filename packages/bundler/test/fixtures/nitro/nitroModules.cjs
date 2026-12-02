// Records each lookup, so tests can see when one runs.
const lookups = []

module.exports = {
  lookups,
  NitroModules: {
    getHybridClass(name) {
      lookups.push(name)
      return { name }
    },
  },
  getHostComponent(name) {
    lookups.push(`component:${name}`)
    return { name }
  },
}
