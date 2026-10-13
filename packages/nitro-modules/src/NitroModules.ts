import type { NitroModulesProxy } from './NitroModulesProxy'

const proxy = globalThis.NitroModulesProxy
if (proxy == null) {
  throw new Error('Nitro Modules must be installed before importing nitro-modules.')
}

export const NitroModules: NitroModulesProxy = proxy
