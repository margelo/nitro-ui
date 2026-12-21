import { DevRuntime } from 'rolldown/experimental/runtime'

const runtime = new DevRuntime('probe')
runtime.hooks = {
  createModuleHotContext() { return {} },
  onModuleCacheRemoval() {},
}
globalThis.__rolldown_runtime__ = runtime
globalThis.fetch = function installedFetch() {}
