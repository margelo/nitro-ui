import { Android, iOS, type HybridObject } from 'nitro-core'

export * from '#nitro/RemoteCache'

/**
 * Keeps each remote's latest bundle on disk, so a host can load it again without the network.
 * Files live in Application Support on iOS and in `noBackupFilesDir` on Android, excluded from backups.
 */
@iOS({ language: 'swift', implementation: { className: 'HybridRemoteCache' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridRemoteCache' } })
export declare class RemoteCache extends HybridObject {
  public constructor()

  /** Reads the bundle that remote `name` cached from `entry`, or `undefined` when it has none from that URL. */
  read(name: string, entry: string): Promise<ArrayBuffer | undefined>

  /** Caches `bundle` as remote `name`'s bundle from `entry`, replacing the one it cached from another URL. */
  write(name: string, entry: string, bundle: ArrayBuffer): Promise<void>

  /** Removes the cached bundle of remote `name`. */
  remove(name: string): Promise<void>

  /** Removes the cached bundles of all remotes. */
  clear(): Promise<void>
}
