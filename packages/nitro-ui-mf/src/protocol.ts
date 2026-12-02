/** What a nitro-ui-mf remote container reports about its build, so a host can check that it can run it. */
export interface ContainerInfo {
  readonly protocol: number
  readonly development: boolean
}

/** Changes whenever the contract between nitro-ui-mf hosts and remote containers changes. */
export const containerProtocol = 1

/**
 * The global that holds a remote's container. The runtime plugin makes it the remote's `entryGlobalName`.
 * It is not a valid identifier, so a remote named like a real global, such as `fetch`, neither replaces that global
 * nor makes Module Federation delete it when the remote is replaced.
 */
export function containerGlobal(name: string): string {
  return `nitro-ui-mf:${name}`
}
