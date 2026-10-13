const { NitroModules } = require('./NitroModules')

module.exports = {
  get HybridObject() {
    const value = NitroModules.getHybridClass('HybridObject')
    Object.defineProperty(module.exports, 'HybridObject', { value: value, enumerable: true })
    return value
  },
}
