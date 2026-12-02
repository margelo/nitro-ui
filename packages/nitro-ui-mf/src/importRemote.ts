import { loadRemote } from '@module-federation/runtime'

/** What the nitro-ui-mf plugin turns `import('remote/expose')` into for remotes the host's app.json lists. */
export async function importRemote(id: string): Promise<unknown> {
  const exports = await loadRemote<unknown>(id)

  if (exports === null || exports === undefined) {
    throw new Error(`Module Federation could not load ${id}.`)
  }

  return exports
}
