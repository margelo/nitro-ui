const { NitroModules } = require('./NitroModules')

const hybrids = {
  get HybridObject() {
    const value = NitroModules.getHybridClass('HybridObject')
    Object.defineProperty(hybrids, 'HybridObject', { value, enumerable: true })
    return value
  },
}

module.exports = hybrids
