// The nitro-ui-mf plugin initializes Module Federation in the host's entry, with a runtime plugin that loads NitroUI remotes.
export { getInstance, loadRemote, registerPlugins, registerRemotes } from '@module-federation/runtime'
export type { ModuleFederationRuntimePlugin } from '@module-federation/runtime'
export { importRemote } from './importRemote'
export { preloadRemote, type PreloadRemoteOptions } from './preloadRemote'
export { clearRemoteCache } from './remoteBundle'
