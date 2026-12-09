// Repro helper for #1231. Counts how often the native side asks JavaScript to
// mount a root (the `registerRoot` callback). A cold launch with one scene
// should record exactly one mount.
let mounts = 0

/** Call from the `registerRoot` callback. Returns the 1-based index of this mount. */
export function recordRootMount(): number {
  mounts += 1
  return mounts
}

export function getRootMountCount(): number {
  return mounts
}

/** True when the root was mounted more than once for `expectedScenes` scenes. */
export function hasDuplicateMounts(expectedScenes = 1): boolean {
  return mounts > expectedScenes
}

export function resetRootMounts(): void {
  mounts = 0
}
