/** What a nitro-ui-mf remote container reports about its build, so a host can check that it can run it. */
export interface ContainerInfo {
  readonly protocol: number
  readonly development: boolean
  /** The version of the remote that `nitro-ui-mf start` built, which development hosts watch for changes. */
  readonly hot?: number
}

/** Changes whenever the contract between nitro-ui-mf hosts and remote containers changes. */
export const containerProtocol = 1

/**
 * The path on `nitro-ui-mf start` that development hosts poll with `?after=<version>`.
 * It answers `{ "version": number }` once the remote changes, or after a while without a change.
 */
export const hotChangesPath = '/nitro-ui-mf/changes'

/**
 * The global that holds a remote's container. The runtime plugin makes it the remote's `entryGlobalName`.
 * It is not a valid identifier, so a remote named like a real global, such as `fetch`, neither replaces that global
 * nor makes Module Federation delete it when the remote is replaced.
 */
export function containerGlobal(name: string): string {
  return `nitro-ui-mf:${name}`
}
